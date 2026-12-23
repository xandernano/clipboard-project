// Resolve bundled icon strips and keep them decorative. The text and accessible labels carry the meaning.

export type IconName = 'facility' | 'tray' | 'radar' | 'stamp' | 'bars' | 'spark' | 'plug' | 'signpost' | 'lens' | 'twins' | 'newplace' | 'pin' | 'tag' | 'seal' | 'chain' | 'shield' | 'gauge' | 'hourglass';

const files = import.meta.glob<string>('../assets/icons3d/*.webp', { eager: true, query: '?url', import: 'default' });

/** One stylesheet holds every strip, so repeated icons do not repeat their image data. */
export function installIconStyles() {
  if (typeof document === 'undefined' || document.getElementById('i3-strips')) return;
  const names = new Map<string, Record<string, string>>();
  for (const [path, url] of Object.entries(files)) {
    const m = /([a-z]+)-(dark|light)\.webp$/.exec(path); if (!m) continue;
    names.set(m[1]!, { ...names.get(m[1]!), [m[2]!]: url });
  }
  const el = document.createElement('style'); el.id = 'i3-strips';
  el.textContent = [...names].map(([n, u]) => `.i3-${n}{--i-dark:url("${u.dark}");--i-light:url("${u.light}")}`).join('\n');
  document.head.append(el);
}

/** Decorative: the text beside it always says the same thing. `loop` keeps it moving; otherwise it moves while an `.h3d` ancestor is hovered or focused. */
export function Icon3D({ name, size = 48, loop = false }: { name: IconName; size?: number; loop?: boolean }) {
  return <span aria-hidden="true" className={`i3 i3-${name}${loop ? ' loop' : ''}`} style={{ '--s': `${size}px` } as React.CSSProperties} />;
}
/** An icon inside the patina ring. Use once per view, for the view's subject. */
export function IconWell({ name, size = 104, loop = true }: { name: IconName; size?: number; loop?: boolean }) {
  return <span className="ring well" style={{ width: size, height: size }}><Icon3D name={name} size={Math.round(size * .82)} loop={loop} /></span>;
}
