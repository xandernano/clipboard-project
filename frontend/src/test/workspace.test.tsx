// Render real views with an injected fake client. Tests focus on what a reviewer can see and do, not internal component state.

import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { routes } from '../app/routes';
import { RevisionConflict, type SimulationSettings } from '../data/client';
import { ClientProvider } from '../data/hooks';
import { MockReconciliationClient } from '../data/mock/mockClient';

function open(path: string, settings: Partial<SimulationSettings> = {}) {
  const client = new MockReconciliationClient({ stepMs: 15, ...settings }, 0), router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<ClientProvider client={client}><RouterProvider router={router} /></ClientProvider>);
  return { client, router, user: userEvent.setup() };
}
const approve = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(await screen.findByRole('button', { name: `Approve this change` }));
  const dialog = await screen.findByRole('dialog'); await user.click(within(dialog).getByRole('button', { name: `Approve this change` }));
};

describe('navigation', () => {
  it.each([['/', /proposals need a decision/], ['/queue', 'Review queue'], ['/facilities', 'Facilities'], ['/history', 'Ownership history'], ['/runs', 'Runs'], ['/audit', 'Audit log'], ['/analytics', 'Analytics'], ['/learning', 'Advice and rules'], ['/operator', 'Fernmoor Senior Living'], ['/proposals/prp_4108', 'Fernmoor at Winnow Park'], ['/facilities/fac_006', 'Larkmoor Commons'], ['/runs/run_1216', /^Run of /]])('%s renders its heading', async (path, name) => {
    open(path); expect(await screen.findByRole('heading', { level: 1, name })).toBeInTheDocument();
  });
  it('shows a not-found state for an unknown proposal', async () => { open('/proposals/nope'); expect(await screen.findByText('Nothing found at this address')).toBeInTheDocument(); });
});

describe('review queue', () => {
  it('filters by type, and keeps the filters after opening a proposal and going back', async () => {
    const { user, router } = open('/queue');
    await user.click(await screen.findByRole('button', { name: /^Duplicates/ }));
    expect(screen.getByText('Juniper Terrace')).toBeInTheDocument(); expect(screen.queryByText('Quillwater House')).not.toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: /Juniper Terrace/ }));
    await user.click(await screen.findByRole('link', { name: 'Back to the review queue' }));
    await waitFor(() => expect(router.state.location.search).toContain('type=duplicate'));
    expect(await screen.findByRole('button', { name: /^Duplicates/ })).toHaveAttribute('aria-pressed', 'true');
  });
  it('sorts by signal score', async () => {
    const { user } = open('/queue'); await user.selectOptions(await screen.findByLabelText('Sort'), 'score');
    const scores = [...document.querySelectorAll('.qrow .score .faint')].map((n) => Number(n.textContent)); expect(scores).toEqual([...scores].sort((a, b) => b - a)); expect(scores.length).toBe(9);
  });
  it('keeps every letter when typing faster than the address updates', async () => {
    const { user, router } = open('/queue'); const box = await screen.findByRole('searchbox'); await user.type(box, 'graystone');
    expect(box).toHaveValue('graystone'); await waitFor(() => expect(router.state.location.search).toBe('?q=graystone'));
    await user.click(screen.getByRole('button', { name: 'Clear filters' })); await waitFor(() => expect(box).toHaveValue(''));
  });
  it('searches by account ID and offers a way out of an empty result', async () => {
    const { user } = open('/queue'); const box = await screen.findByRole('searchbox');
    await user.type(box, 'acct_00204'); expect(document.querySelectorAll('.qrow')).toHaveLength(1);
    await user.clear(box); await user.type(box, 'zzz'); expect(screen.getByText('No proposals match these filters')).toBeInTheDocument();
  });
});

// Exercise approval confirmation, stale revisions, partial writes and rejection separately. All writes in this suite are fictional.
describe('decisions and execution', () => {
  it('previews every write for an exact revision before recording anything', async () => {
    const { user, client } = open('/proposals/prp_4106'); const spy = vi.spyOn(client, 'decide');
    await user.click(await screen.findByRole('button', { name: 'Approve this change' }));
    const d = within(await screen.findByRole('dialog')); expect(d.getByText(/Create a current account/)).toBeInTheDocument(); expect(d.getByText(/Link acct_00087/)).toBeInTheDocument(); expect(d.getByText('No successor account exists yet')).toBeInTheDocument();
    expect(spy).not.toHaveBeenCalled(); await user.click(d.getByRole('button', { name: 'Cancel' })); expect(spy).not.toHaveBeenCalled();
  });
  it('does not call an approved change verified until readback', async () => {
    const { user } = open('/proposals/prp_4102', { stepMs: 250 }); await approve(user);
    expect(await screen.findByText('Waiting to send to the CRM', { selector: 'h2' })).toBeInTheDocument(); expect(screen.queryByText('Confirmed in the CRM')).not.toBeInTheDocument();
    expect(await screen.findByText('Confirmed in the CRM', {}, { timeout: 4000 })).toBeInTheDocument(); expect(within(document.querySelector('.proof') as HTMLElement).getByText('acct_00204')).toBeInTheDocument();
  });
  it('requires a new decision after a revision goes stale', async () => {
    const { user } = open('/proposals/prp_4102', { nextOutcome: 'stale' }); await approve(user);
    await user.click(await screen.findByRole('button', { name: 'Review revision 2' }));
    expect(await screen.findByRole('button', { name: 'Approve this change' })).toBeEnabled(); expect(screen.getAllByText('Needs a decision').length).toBeGreaterThan(0);
  });
  it('shows a partial write as recovery needed, with no way to send it again', async () => {
    const { user } = open('/proposals/prp_4106', { nextOutcome: 'partial' }); await approve(user);
    expect(await screen.findByText('Partly saved and needs attention')).toBeInTheDocument(); expect(screen.getByText('Unknown')).toBeInTheDocument(); expect(screen.queryByRole('button', { name: /retry|again|resend/i })).not.toBeInTheDocument();
  });
  it('says nothing was written when execution fails before the first write', async () => {
    const { user } = open('/proposals/prp_4102', { nextOutcome: 'failed' }); await approve(user); expect(await screen.findByText('Stopped before anything was sent')).toBeInTheDocument();
  });
  it('records a rejection and sends nothing', async () => {
    const { user, client } = open('/proposals/prp_4104'); await user.click(await screen.findByRole('button', { name: 'Reject this change' }));
    const d = within(await screen.findByRole('dialog')); await user.type(d.getByRole('textbox'), 'Different building'); await user.click(d.getByRole('button', { name: 'Reject this change' }));
    expect(await screen.findByText(/Nothing was sent to the CRM/)).toBeInTheDocument(); expect((await client.proposal('prp_4104')).data.execution.state).toBe('not_started');
  });
  it('ignores a second click while a decision is being recorded', async () => {
    const client = new MockReconciliationClient({ stepMs: 15 }, 80), spy = vi.spyOn(client, 'decide'), user = userEvent.setup();
    render(<ClientProvider client={client}><RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/proposals/prp_4102'] })} /></ClientProvider>);
    await user.click(await screen.findByRole('button', { name: 'Approve this change' })); const b = within(await screen.findByRole('dialog')).getByRole('button', { name: 'Approve this change' }); await user.dblClick(b);
    await screen.findByText('Approved', { selector: 'h2' }); expect(spy).toHaveBeenCalledTimes(1);
  });
  it('compares a suspected duplicate with the listing, and can switch to the account that is kept', async () => {
    const { user } = open('/proposals/prp_4104'); expect(await screen.findByText('2 of 6 fields differ')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Juniper Terrace' })); expect(screen.getByText('The listing matches this account')).toBeInTheDocument();
  });
  it('does not offer approval when policy blocks the proposal', async () => { open('/proposals/prp_4111'); expect(await screen.findByRole('button', { name: 'Approve this change' })).toBeDisabled(); });
  it('refuses a decision on a superseded revision', async () => { const c = new MockReconciliationClient({}, 0); await c.openRefreshedRevision('prp_4107'); await expect(c.decide({ proposalId: 'prp_4107', revision: 2, decision: 'approved' })).rejects.toBeInstanceOf(RevisionConflict); });
});

// Check loading, error, partial and empty results; an unavailable dependency must not create false data.
describe('read states', () => {
  it('shows loading', async () => { open('/queue', { readMode: 'loading' }); expect(await screen.findByText('Loading')).toBeInTheDocument(); });
  it('shows an error with a safe retry', async () => { const { user, client } = open('/queue', { readMode: 'error' }); const b = await screen.findByRole('button', { name: 'Try loading again' }); client.configure({ readMode: 'normal' }); if (b.isConnected) await user.click(b); expect(await screen.findByRole('heading', { level: 1, name: 'Review queue' })).toBeInTheDocument(); });
  it('labels partial data', async () => { open('/', { readMode: 'degraded' }); expect(await screen.findByText('Showing partial data')).toBeInTheDocument(); });
  it('shows an empty queue', async () => { open('/queue', { readMode: 'empty' }); expect(await screen.findByText('No proposals')).toBeInTheDocument(); });
  it('keeps review working when the AI summary is unavailable', async () => { open('/proposals/prp_4102', { advisoryAvailable: false }); expect(await screen.findByText('Summary unavailable')).toBeInTheDocument(); expect(screen.getByRole('button', { name: 'Approve this change' })).toBeEnabled(); });
  it('shows no invented zero for a failed run', async () => { open('/runs/run_1216'); expect((await screen.findAllByText('Not available')).length).toBeGreaterThanOrEqual(4); });
  it('explains an empty ownership history', async () => { open('/facilities/fac_003'); expect(await screen.findByText('No changes observed yet')).toBeInTheDocument(); });
});

describe('fixtures', () => {
  it('has signal points that add up to the signal score', async () => { for (const p of (await new MockReconciliationClient({}, 0).proposals()).data) expect(p.signals.reduce((a, s) => a + s.contribution, 0), p.id).toBe(p.score); });
  it('uses only reserved example.test addresses and makes no network request', async () => {
    const f = vi.spyOn(globalThis, 'fetch'); const c = new MockReconciliationClient({}, 0); for (const x of (await c.facilities()).data) if (x.website) expect(x.website.url).toMatch(/^https:\/\/fernmoor\.example\.test\//); expect(f).not.toHaveBeenCalled();
  });
});
