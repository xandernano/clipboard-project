"""Bounded, same-origin, read-only operator website adapter."""
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from html.parser import HTMLParser
import re
from urllib.parse import urljoin, urlsplit
import httpx


class SourceError(RuntimeError):
    pass


@dataclass(frozen=True)
# This is the minimum facility record used by matching. The source URL is kept as evidence, not used as the CRM ID.
class Location:
    source_ref: str
    name: str
    address: str
    city: str
    state: str
    postal_code: str
    care_offerings: tuple[str, ...]
    phone: str | None = None


@dataclass(frozen=True)
# Completeness is a separate result from the list of locations; some readable pages do not prove the rest are absent.
class SourceCensus:
    locations: tuple[Location, ...]
    pages: int
    expected_count: int | None
    errors: tuple[str, ...]
    @property
    def complete(self) -> bool:
        return not self.errors and bool(self.locations)


class Page(HTMLParser):
    """Only collect the headings, detail-list values, links and visible text needed."""
    def __init__(self, html: str):
        super().__init__(convert_charrefs=True)
        self.links = []
        self.headings = []
        self.details = {}
        self.visible = []
        self.capture = None
        self.parts = []
        self.label = None
        self.hidden = False
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        # Only visible content and selected structural tags belong in the source observation.
        if tag in ('style', 'script'):
            self.hidden = True
        if self.hidden:
            return
        if tag == 'a':
            href = dict(attrs).get('href')
            if href:
                self.links.append(href)
        if tag in ('h1', 'dt', 'dd'):
            self.capture, self.parts = tag, []
        elif self.capture and tag in ('br', 'span'):
            self.parts.append('\n')

    def handle_endtag(self, tag):
        if tag in ('style', 'script'):
            self.hidden = False
        if tag != self.capture:
            return
        value = ''.join(self.parts).strip()
        if tag == 'h1':
            self.headings.append(value)
        elif tag == 'dt':
            self.label = value.casefold()
        elif tag == 'dd' and self.label:
            self.details[self.label] = value
        self.capture, self.parts = None, []

    def handle_data(self, data):
        if not self.hidden:
            self.visible.append(data)
            if self.capture:
                self.parts.append(data)


def parse_detail(url: str, page: Page) -> Location:
    # The operator layout uses a detail list. If the layout changes, start here rather than changing the matcher.
    address = page.details.get('address', '')
    parts = [p.strip() for p in address.splitlines() if p.strip()]
    place = re.fullmatch(r'(.+),\s*([A-Z]{2})\s+(\d{5}(?:-\d{4})?)', parts[-1] if parts else '')
    care = tuple(dict.fromkeys(p.strip() for p in page.details.get('care offerings', '').splitlines() if p.strip()))
    # Fail closed when required fields are missing. Otherwise a broken HTML layout could look like facilities disappearing.
    if len(page.headings) != 1 or len(parts) < 2 or not place or not care:
        raise SourceError('Required detail fields missing or malformed.')
    return Location(url, page.headings[0], ', '.join(parts[:-1]), *place.groups(), care, page.details.get('phone'))


def scrape(base_url: str, *, transport=None, listing_path='/communities', max_pages=40, max_locations=500, workers=4) -> SourceCensus:
    """Explore homepage and all advertised directory pages; partial reads never imply absence."""
    # Stay within the configured website and bound how many requests can be made.
    origin = urlsplit(base_url)
    if origin.scheme != 'https' or not origin.hostname or origin.username or origin.password or origin.query or origin.fragment:
        raise SourceError('Set an HTTPS operator origin without credentials.')
    base = f'{origin.scheme}://{origin.netloc}/'
    listing_path = '/' + listing_path.strip('/')
    errors, visited, locations = [], set(), []
    details, directory_details, advertised = set(), set(), set()
    expected = None
    # Follow directory pagination and recognized community detail URLs only, not unrelated links on the page.
    def safe(href):
        u = urlsplit(urljoin(base, href))
        if (u.scheme, u.netloc) != (origin.scheme, origin.netloc) or u.fragment:
            return None
        if u.path == listing_path and (not u.query or re.fullmatch(r'page=[1-9]\d*',u.query)):
            return u.geturl()
        if not u.query and re.fullmatch(re.escape(listing_path)+r'/[a-z0-9-]+',u.path):
            return u.geturl()
        return None
    with httpx.Client(timeout=15, follow_redirects=False, transport=transport, headers={'User-Agent':'OwnershipReconciliation/1.0'}) as client:
        def fetch(url):
            try:
                with client.stream('GET',url) as resp:
                    if resp.status_code != 200:
                        raise SourceError('Source HTTP response was not successful.')
                    # Stream with a size limit so an unexpected response cannot consume unbounded memory.
                    data = bytearray()
                    for chunk in resp.iter_bytes():
                        data.extend(chunk)
                        if len(data)>2_000_000:
                            raise SourceError('Source response exceeds size bound.')
                    return Page(data.decode(resp.encoding or 'utf-8',errors='replace'))
            except httpx.HTTPError:
                raise SourceError('Source request failed.') from None
        # Start with both the homepage and directory. A community may be linked from only one of them.
        queue = [base, urljoin(base,listing_path)]
        while queue:
            url=queue.pop(0)
            if url in visited: continue
            if len(visited)>=max_pages:
                errors.append('Directory page limit reached.'); break
            visited.add(url)
            try: page=fetch(url)
            except SourceError as e:
                errors.append(str(e)); continue
            is_listing=urlsplit(url).path==listing_path
            if is_listing:
                m=re.search(r'Page\s+(\d+)\s+of\s+(\d+)\s*·\s*(\d+)\s+communities listed', ' '.join(page.visible), re.I)
                if not m:
                    errors.append('Directory count or pagination marker missing.')
                else:
                    number,total,count=map(int,m.groups())
                    query=urlsplit(url).query
                    if number != (int(query.split('=')[1]) if query else 1) or total>max_pages or number>total:
                        errors.append('Directory pagination inconsistent.')
                    # Use the advertised page count to discover every page, even if a navigation link is missing.
                    advertised.add((total,count))
                    if total<=max_pages:
                        queue.extend(urljoin(base,listing_path)+f'?page={i}' for i in range(2,total+1))
            else:
                m=re.search(r'serve\s+(\d+)\s+communities', ' '.join(page.visible), re.I)
                if m: expected=int(m.group(1))
            for href in page.links:
                link=safe(href)
                if not link: continue
                if urlsplit(link).path==listing_path:
                    if link not in visited: queue.append(link)
                else:
                    details.add(link)
                    if is_listing: directory_details.add(link)
        # Reconcile the directory count and the homepage count separately; they can describe different coverage.
        if len(advertised)!=1 or (advertised and len(directory_details)!=next(iter(advertised))[1]):
            errors.append('Directory coverage does not match advertised count.')
        if expected is not None and len(details)!=expected:
            errors.append('Homepage count does not match discovered locations.')
        if not details or len(details)>max_locations:
            return SourceCensus((), len(visited), expected, tuple(errors+['Location count outside allowed bounds.']))
        def read_detail(url):
            try: return parse_detail(url,fetch(url)),None
            except SourceError as e: return None,str(e)
        # Fetch details in a small pool to reduce run time without hammering the website. Sorting makes processing repeatable.
        with ThreadPoolExecutor(max_workers=min(max(workers,1),4)) as pool:
            for location,error in pool.map(read_detail, sorted(details)):
                if error: errors.append(error)
                else: locations.append(location)
    # Do not silently collapse two detail pages that appear to describe the same physical address. Flag them for review.
    identities={(x.address.casefold(),x.city.casefold(),x.state,x.postal_code) for x in locations}
    if len(identities)!=len(locations): errors.append('Duplicate physical addresses need review.')
    return SourceCensus(tuple(locations),len(visited)+len(details),expected,tuple(errors))
