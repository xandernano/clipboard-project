"""Read-only CRM adapter. Private upstream field mappings are supplied locally."""
from dataclasses import dataclass, field
from decimal import Decimal, InvalidOperation
from typing import Any, Mapping
import httpx
from .settings import Settings, ConfigurationError


class CrmReadError(RuntimeError):
    """A safe, non-secret transport or response error."""


@dataclass(frozen=True)
class AccountMapping:
    # Keys in a normalized internal account -> keys in the upstream JSON.
    fields: Mapping[str, str] = field(default_factory=lambda: {
        "id": "id", "name": "name", "parent_id": "parent_id",
        "parent_name": "parent_name", "address": "address", "city": "city",
        "state": "state", "postal_code": "postal_code", "care_offerings": "care_offerings",
        "status": "status", "lifetime_revenue": "lifetime_revenue",
        "outstanding_ar": "outstanding_ar", "successor_id": "successor_id",
        "duplicate_id": "duplicate_id", "note": "note", "updated_at": "updated_at",
    })


@dataclass(frozen=True)
class AccountObservation:
    id: str
    name: str
    parent_id: str | None
    parent_name: str | None
    address: str | None
    city: str | None
    state: str | None
    postal_code: str | None
    care_offerings: tuple[str, ...]
    status: str | None
    lifetime_revenue: Decimal | None
    outstanding_ar: Decimal | None
    successor_id: str | None
    duplicate_id: str | None
    note: str | None
    updated_at: str | None
    raw: Mapping[str, Any] = field(repr=False)


def text_or_none(value: Any) -> str | None:
    return value.strip() or None if isinstance(value, str) else None


def money_or_unknown(value: Any) -> Decimal | None:
    if isinstance(value, bool) or not isinstance(value, (int, float, str, Decimal)):
        return None
    try:
        amount = Decimal(str(value))
        return amount if amount.is_finite() and amount >= 0 else None
    except (InvalidOperation, ValueError):
        return None


def parse_account(raw: Any, mapping: AccountMapping) -> AccountObservation:
    if not isinstance(raw, dict):
        raise CrmReadError("Account must be an object.")
    def value(name: str) -> Any:
        return raw.get(mapping.fields.get(name, name))
    def txt(name: str) -> str | None:
        return text_or_none(value(name))
    account_id, name = txt("id"), txt("name")
    if not account_id or not name:
        raise CrmReadError("Account identity or name is missing/invalid.")
    care = value("care_offerings")
    if isinstance(care, str):
        offerings = tuple(x.strip() for x in care.split(",") if x.strip())
    elif isinstance(care, list) and all(isinstance(x, str) for x in care):
        offerings = tuple(x.strip() for x in care if x.strip())
    else:
        offerings = ()
    return AccountObservation(
        id=account_id, name=name, parent_id=txt("parent_id"), parent_name=txt("parent_name"),
        address=txt("address"), city=txt("city"), state=txt("state"),
        postal_code=txt("postal_code"), care_offerings=offerings, status=txt("status"),
        lifetime_revenue=money_or_unknown(value("lifetime_revenue")),
        outstanding_ar=money_or_unknown(value("outstanding_ar")),
        successor_id=txt("successor_id"), duplicate_id=txt("duplicate_id"),
        note=txt("note"), updated_at=txt("updated_at"), raw=dict(raw),
    )


class CrmReader:
    """No write methods; explicit endpoints only, no redirects."""
    def __init__(self, settings: Settings, mapping: AccountMapping | None = None,
                 transport: httpx.BaseTransport | None = None):
        if not settings.crm_configured:
            raise ConfigurationError("Configure CRM base URL and token before reading.")
        self.mapping = mapping or AccountMapping()
        self.client = httpx.Client(base_url=settings.crm_base_url.rstrip("/") + "/",
                                   headers={"Authorization": f"Bearer {settings.crm_token}",
                                            "Accept": "application/json"},
                                   timeout=15.0, follow_redirects=False, transport=transport)

    def __enter__(self):
        return self

    def __exit__(self, *args):
        self.client.close()

    def _get(self, route: str, params: dict | None = None) -> Any:
        try:
            response = self.client.get(route, params=params)
            if response.status_code != 200:
                raise CrmReadError(f"CRM read returned HTTP {response.status_code}.")
            return response.json()
        except (httpx.HTTPError, ValueError) as exc:
            raise CrmReadError("CRM read failed or returned invalid JSON.") from None

    def ping(self) -> bool:
        return isinstance(self._get("me"), dict)

    def account(self, account_id: str) -> AccountObservation:
        from urllib.parse import quote
        if not account_id or account_id in {".", ".."} or "/" in account_id or "\\" in account_id:
            raise CrmReadError("Account ID is required.")
        return parse_account(self._get("accounts/" + quote(account_id, safe="")), self.mapping)

    def all_accounts(self, page_size: int = 50) -> list[AccountObservation]:
        if type(page_size) is not int or not 1 <= page_size <= 100:
            raise ValueError("page_size must be 1–100.")
        results: list[AccountObservation] = []
        seen: set[str] = set()
        expected_total = None
        for page in range(1, 10001):
            payload = self._get("accounts", {"page": page, "page_size": page_size})
            if not isinstance(payload, dict) or not isinstance(payload.get("data"), list):
                raise CrmReadError("Invalid account page envelope.")
            total, actual_page, size = (payload.get("total"), payload.get("page"), payload.get("page_size"))
            if (type(total) is not int or total < 0 or actual_page != page
                    or size != page_size or (expected_total is not None and total != expected_total)):
                raise CrmReadError("CRM pagination changed or was invalid.")
            expected_total = total
            items = payload["data"]
            if len(items) != min(page_size, max(0, total - len(results))):
                raise CrmReadError("Incomplete account page.")
            for raw in items:
                record = parse_account(raw, self.mapping)
                if record.id in seen:
                    raise CrmReadError("Duplicate account ID across pages.")
                seen.add(record.id)
                results.append(record)
            if len(results) == total:
                return results
        raise CrmReadError("CRM pagination exceeded configured safety bound.")


# Field aliases for the initial CRM adapter; values are source schema keys, not records.
ASSESSMENT_MAPPING = AccountMapping({
    **AccountMapping().fields,
    'id':'account_id','address':'billing_street','city':'billing_city',
    'state':'billing_state','postal_code':'billing_zip','care_offerings':'care_type',
    'successor_id':'chow_current_account','duplicate_id':'duplicate_of_account',
})
