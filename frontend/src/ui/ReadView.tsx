// Shared boundary for rendering a local read result. Keep loading/error/incomplete states explicit instead of filling missing data.

import type { ReactNode } from 'react';
import type { ReadState } from '../data/hooks';
import type { ReadMeta } from '../domain/types';
import { Blank, Notice } from './kit';

/** Every view passes its read through here, so loading, error, partial and ready look and behave the same everywhere. */
export function ReadView<T>({ read, children, back }: { read: ReadState<T>; children: (data: T, meta: ReadMeta) => ReactNode; back?: ReactNode }) {
  if (read.status === 'loading') return <div className="skel" role="status"><span className="sr">Loading</span><i style={{ height: 92, width: '58%' }} /><i style={{ height: 220 }} /><div><i style={{ height: 180 }} /><i style={{ height: 180 }} /></div></div>;
  if (read.status === 'error') return <>{back}<div className="glass card"><Blank icon="plug" title={read.error.name === 'NotFound' ? 'Nothing found at this address' : 'This view could not be loaded'} action={read.error.name === 'NotFound' ? undefined : <button className="btn ring primary" onClick={read.retry}>Try loading again</button>}>{read.error.message} {read.error.name !== 'NotFound' && 'Loading again only reads data. It does not repeat any change.'}</Blank></div></>;
  return <>{read.meta.completeness === 'partial' && <Notice tone="warn" title="Showing partial data">{read.meta.notice}</Notice>}{children(read.data, read.meta)}</>;
}
