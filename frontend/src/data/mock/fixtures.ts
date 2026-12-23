// Invented test data for browser and unit QA only. Do not add real CRM exports or keys to these fixtures.

/* FICTIONAL FIXTURES. Every facility, parent, person-free role, ID and URL here is invented.
   URLs use the reserved example.test domain. Counts shown in the UI are computed from these records, never typed in. */
import type {
  AuditEvent, Candidate, Change, Classification, CrmAccount, Execution, ExecutionStep, Facility, FieldComparison, HistoryEvent,
  Learning, Operation, Operator, Proposal, Run, Signal, WebsiteRecord,
} from '../../domain/types';

export const NOW = Date.parse('2026-12-22T14:20:00Z');
const DAY = 86_400_000;
export const LATEST_RUN = 'run_1222';
const at = (daysAgo: number, hh = 6, mm = 4) => new Date(Date.parse('2026-12-22T00:00:00Z') - daysAgo * DAY + hh * 3_600_000 + mm * 60_000).toISOString();
const OP = 'op_fernmoor';
const FERN = 'Fernmoor Senior Living', HALD = 'Halden Grove Care', BRIG = 'Brightwater Communities';
const POLICY = 'policy-2.3';
const AL = 'Assisted living', MC = 'Memory care', SN = 'Skilled nursing', RC = 'Respite care', IL = 'Independent living';

type Loc = [address: string, city: string, state: string];
const site = (slug: string, name: string, [address, city, state]: Loc, phone: string | null, care: string[]): WebsiteRecord => ({
  name, address, city, state, phone, care, url: `https://fernmoor.example.test/communities/${slug}`, snapshotId: `snap_1222_${slug}`, observedAt: at(0, 6, 1),
});
const acct = (n: number, facilityId: string | null, name: string, parent: string, [address, city, state]: Loc, phone: string | null, care: string[], role: CrmAccount['role'] = 'current', protectedHistory = false): CrmAccount => ({
  id: `acct_${String(n).padStart(5, '0')}`, facilityId, name, parent, address, city, state, phone, care, role, protectedHistory, observedAt: at(0, 6, 2),
});

// Construct field comparisons for fixture scenarios. The live adapter obtains evidence from the Python API.
export function compare(a: CrmAccount | undefined, w: WebsiteRecord | null): FieldComparison[] {
  const row = (field: string, crm: string | null, website: string | null, note?: string): FieldComparison => ({ field, crm, website, agrees: crm !== null && crm === website, note });
  return [
    row('Name', a?.name ?? null, w?.name ?? null),
    row('Parent', a?.parent ?? null, w ? FERN : null, w ? 'The operator whose website lists this location.' : undefined),
    row('Street', a?.address ?? null, w?.address ?? null),
    row('City', a ? `${a.city}, ${a.state}` : null, w ? `${w.city}, ${w.state}` : null),
    row('Phone', a?.phone ?? null, w?.phone ?? null),
    row('Care offered', a?.care.join(', ') ?? null, w?.care.join(', ') ?? null),
  ];
}

const sig = (label: string, detail: string, contribution: number, reference: string): Signal => ({ id: label.toLowerCase().replace(/\W+/g, '-'), label, detail, contribution, reference });
const op = (verb: Operation['verb'], target: string, summary: string, changes: Change[]): Operation => ({ id: `${verb}-${target}`.toLowerCase(), verb, target, summary, changes });
const ch = (field: string, before: string | null, after: string): Change => ({ field, before, after });

// Represent the intended execution steps in a test-friendly format.
export function stepsFor(ops: Operation[]): ExecutionStep[] {
  return [
    { id: 'check', kind: 'check', label: 'Read the live record and check preconditions', state: 'waiting' },
    ...ops.map((o, i): ExecutionStep => ({ id: `write-${i}`, kind: 'write', label: o.summary, state: 'waiting' })),
    { id: 'readback', kind: 'readback', label: 'Read the record back and compare', state: 'waiting' },
  ];
}
const idle = (ops: Operation[]): Execution => ({ state: 'not_started', steps: stepsFor(ops) });
const progressed = (ops: Operation[], state: Execution['state'], states: ExecutionStep['state'][], extra: Partial<Execution> = {}, notes: Record<number, Partial<ExecutionStep>> = {}): Execution => ({
  state, ...extra, steps: stepsFor(ops).map((s, i) => ({ ...s, state: states[i] ?? 'waiting', ...notes[i] })),
});

interface Seed {
  n: number; cls: Proposal['classification']; name: string; loc: Loc; severity: Proposal['severity']; score: number; age: number; revision?: number;
  reason: string; explanation: string; website: WebsiteRecord | null; accounts: CrmAccount[]; headline: Proposal['headlineChange'];
  signals: Signal[]; conflicts?: string[]; candidates?: Candidate[]; policy: [string, Proposal['policy']['outcome'], string]; ops: Operation[];
  pre: string[]; consequence: string; decision?: Partial<Proposal['decision']>; execution?: Execution; advisory?: Proposal['advisory']; refreshed?: Proposal['refreshed'];
}
const P = (s: Seed): Proposal => {
  const revision = s.revision ?? 1;
  const primary = s.accounts.find((a) => a.role !== 'candidate');
  return {
    id: `prp_${4100 + s.n}`, revision, facilityId: `fac_${String(s.n).padStart(3, '0')}`, facilityName: s.name, place: `${s.loc[1]}, ${s.loc[2]}`, operatorId: OP,
    runId: s.age === 0 ? LATEST_RUN : `run_${1222 - s.age}`, classification: s.cls, severity: s.severity, score: s.score, reason: s.reason, explanation: s.explanation, observedAt: at(s.age, 6, 4),
    headlineChange: s.headline, website: s.website, accounts: s.accounts, comparison: compare(primary, s.website), candidateComparisons: Object.fromEntries(s.accounts.filter((a) => a.role === 'candidate' || s.cls === 'duplicate').map((a) => [a.id, compare(a, s.website)])), signals: s.signals, conflicts: s.conflicts ?? [], candidates: s.candidates ?? [],
    policy: { ruleId: s.policy[0], version: POLICY, outcome: s.policy[1], explanation: s.policy[2] }, operations: s.ops, preconditions: s.pre, consequence: s.consequence,
    decision: { state: 'pending', revision, ...s.decision }, execution: s.execution ?? idle(s.ops),
    advisory: s.advisory ?? { state: 'ready', ...ADVICE[s.cls], evidence: [{ label: 'Website listing', reference: s.website?.snapshotId ?? 'none' }] },
    refreshed: s.refreshed,
  };
};
const ADVICE: Partial<Record<Proposal['classification'], { summary: string; suggestion: string }>> = {
  correction: { summary: 'The strongest signals agree that this is the same facility. The difference is limited to the fields shown.', suggestion: 'Supports approval' },
  create: { summary: 'The listing is complete, and no account shares its street or phone.', suggestion: 'Supports approval' },
  duplicate: { summary: 'The two accounts overlap. Compare street number and phone before deciding, because neighbors can share a name.', suggestion: 'Suggests checking both accounts' },
  protected_transition: { summary: 'Street, phone and name all point to one building with a new operator. The plan keeps the old account and links it.', suggestion: 'Supports approval' },
};
const LIVE = 'The live CRM record still matches the values shown here';
const OWN = 'No other approved proposal is changing the same account';

// Each invented proposal exercises a different category or review outcome. Add a scenario here when testing a new UI state.
function buildProposals(): Proposal[] {
  const out: Proposal[] = [];
  { const loc: Loc = ['412 Fenwick Road', 'Larkspur Falls', 'OR']; const w = site('alder-creek', 'Fernmoor at Alder Creek', loc, '555-0112', [AL, MC]); const a = acct(118, 'fac_001', 'Alder Creek Residence', FERN, loc, '555-0112', [AL, MC]);
    const ops = [op('Update', a.id, 'Rename the account to Fernmoor at Alder Creek', [ch('Name', a.name, w.name)])];
    out.push(P({ n: 1, cls: 'correction', name: w.name, loc, severity: 'low', score: 94, age: 0, website: w, accounts: [a], ops, headline: { label: 'Name', before: a.name, after: w.name },
      reason: 'Same building and phone, new name on the website.', explanation: 'The website now uses a different name for a facility the CRM already knows. The street, phone and care offered are the same, so this looks like a rebrand and not a new location.',
      signals: [sig('Street address', 'Identical after normalizing', 42, 'snap_1222_alder-creek'), sig('Phone', 'Identical', 27, 'snap_1222_alder-creek'), sig('Care offered', 'Identical', 13, 'snap_1222_alder-creek'), sig('Name', 'Shares “Alder Creek”', 12, a.id)],
      policy: ['name-change', 'allowed', 'A name can change on the existing account. No billing history is affected.'], pre: [LIVE, OWN], consequence: 'The account keeps its ID and history. Only the name changes.' })); }
  { const loc: Loc = ['88 Quill Street', 'Port Merrow', 'WA']; const w = site('quillwater', 'Quillwater House', loc, '555-0187', [AL, RC]); const a = acct(204, 'fac_002', 'Quillwater House', HALD, loc, '555-0187', [AL, RC]);
    const ops = [op('Update', a.id, `Move the account under ${FERN}`, [ch('Parent', HALD, FERN)])];
    out.push(P({ n: 2, cls: 'correction', name: w.name, loc, severity: 'high', score: 91, age: 0, website: w, accounts: [a], ops, headline: { label: 'Parent', before: HALD, after: FERN },
      reason: 'Listed by this operator, filed under another parent.', explanation: 'The operator lists this facility on its own website, but the CRM files the account under a different parent. Every other field agrees.',
      signals: [sig('Street address', 'Identical after normalizing', 42, 'snap_1222_quillwater'), sig('Phone', 'Identical', 27, 'snap_1222_quillwater'), sig('Name', 'Identical', 22, a.id)],
      policy: ['parent-correction', 'allowed', 'The policy service reports no protected history on this account, so the parent can be corrected in place.'], pre: [LIVE, 'The account still has no protected history', OWN], consequence: 'The account moves to a new parent. Reports grouped by parent will change.' })); }
  { const loc: Loc = ['1900 Tamarack Bend', 'Osprey Mills', 'ID']; const w = site('tamarack-bend', 'Fernmoor at Tamarack Bend', loc, '555-0133', [IL, AL]);
    const ops = [op('Create', 'New account', `Create an account for ${w.name}`, [ch('Name', null, w.name), ch('Parent', null, FERN), ch('Street', null, loc[0]), ch('Phone', null, '555-0133')])];
    out.push(P({ n: 3, cls: 'create', name: w.name, loc, severity: 'medium', score: 88, age: 0, website: w, accounts: [], ops, headline: { label: 'Account', before: null, after: 'New account' },
      reason: 'On the website, with no account in the CRM.', explanation: 'The website lists a location that does not match any CRM account by address, phone or name. The closest account scored 21, well below the level needed to call it the same place.',
      signals: [sig('Listing is complete', 'Name, street, phone and care offered are present', 40, 'snap_1222_tamarack-bend'), sig('No address match', 'Nothing within the same street and city', 30, 'crm_1222'), sig('No phone match', 'Number not used by any account', 18, 'crm_1222')],
      candidates: [{ accountId: 'acct_00377', name: 'Tamarack Pointe', address: '12 Lakeview Drive, Osprey Mills, ID', score: 21, why: 'Same city and one shared word in the name' }],
      policy: ['create-missing', 'allowed', 'A new account can be created when no existing account is a plausible match.'], pre: ['Still no account at this address', OWN], consequence: 'One new account is added to the CRM.' })); }
  { const loc: Loc = ['27 Juniper Terrace', 'Bellhaven', 'OR']; const w = site('juniper-terrace', 'Juniper Terrace', loc, '555-0164', [AL]); const a = acct(131, 'fac_004', 'Juniper Terrace', FERN, loc, '555-0164', [AL]); const b = acct(402, 'fac_004', 'Juniper Terr. Assisted Living', FERN, ['27 Juniper Ter', 'Bellhaven', 'OR'], '555-0164', [AL], 'duplicate');
    const ops = [op('Link', b.id, `Mark ${b.id} as a duplicate of ${a.id}`, [ch('Duplicate of', null, a.id), ch('Status', 'Active', 'Duplicate')])];
    out.push(P({ n: 4, cls: 'duplicate', name: w.name, loc, severity: 'medium', score: 90, age: 1, website: w, accounts: [a, b], ops, headline: { label: 'Accounts', before: '2 active', after: '1 active' },
      reason: 'Two active accounts for one building.', explanation: `Both accounts share an address and phone. ${a.id} is older and has the complete record, so it is the one to keep.`,
      signals: [sig('Street address', '“Ter” and “Terrace” normalize to the same street', 40, b.id), sig('Phone', 'Identical', 27, b.id), sig('Parent', 'Identical', 13, b.id), sig('Name', 'One is an abbreviation of the other', 10, b.id)],
      policy: ['duplicate-link', 'allowed', 'Neither account has protected history. The newer one can be marked as a duplicate. Nothing is deleted.'], pre: [LIVE, 'Neither account has gained protected history', OWN], consequence: `${b.id} stays in the CRM but stops counting as active.` })); }
  { const loc: Loc = ['5 Marrow Hill Lane', 'Duskfield', 'MT']; const a = acct(159, 'fac_005', 'Marrow Hill Lodge', FERN, loc, '555-0141', [AL, MC]);
    const ops = [op('Flag', a.id, 'Record that the listing was not observed', [ch('Listing status', 'Listed', 'Not observed')])];
    out.push(P({ n: 5, cls: 'absent', name: a.name, loc, severity: 'medium', score: 47, age: 0, website: null, accounts: [a], ops, headline: { label: 'Listing status', before: 'Listed', after: 'Not observed' },
      reason: 'In the CRM, missing from the website for 3 complete runs.', explanation: 'The website stopped listing this facility on 20 December. That can mean a sale, a closure, a page being rebuilt or a listing mistake. The evidence does not say which, so the proposal only records what was observed.',
      signals: [sig('Missing in 3 complete runs', 'Runs with partial coverage are not counted', 30, 'run_1220 to run_1222'), sig('Page address returns “not found”', 'Previously loaded normally', 17, 'snap_1220_marrow-hill')],
      conflicts: ['The operator’s contact page still shows this facility’s phone number.'],
      policy: ['absent-listing', 'allowed', 'Absence is not proof of closure. Only the listing status may change. The parent and account status stay as they are.'], pre: ['The latest run read every listed page', 'The facility is still missing from the website'], consequence: 'The account gains a note. It is not closed, moved or deactivated.',
      advisory: { state: 'ready', summary: 'The listing disappeared on a complete run, but one page still refers to the facility. The cause is not established.', suggestion: 'Suggests a manual check first', evidence: [{ label: 'Contact page mention', reference: 'snap_1222_contact' }, { label: 'Last complete listing', reference: 'snap_1219_marrow-hill' }] } })); }
  { const loc: Loc = ['640 Larkmoor Avenue', 'Graystone', 'WA']; const w = site('larkmoor-commons', 'Larkmoor Commons', loc, '555-0129', [AL, MC, SN]); const a = acct(87, 'fac_006', 'Larkmoor Commons', BRIG, loc, '555-0129', [AL, SN], 'current', true);
    const ops = [op('Create', 'New account', `Create a current account under ${FERN}`, [ch('Name', null, w.name), ch('Parent', null, FERN), ch('Care offered', null, w.care.join(', '))]), op('Link', a.id, `Link ${a.id} to the new account as its predecessor`, [ch('Role', 'Current', 'Historical'), ch('Successor', null, 'New account')])];
    out.push(P({ n: 6, cls: 'protected_transition', name: w.name, loc, severity: 'high', score: 86, age: 0, website: w, accounts: [a], ops, headline: { label: 'Parent', before: BRIG, after: FERN },
      reason: 'New operator, and the old account must be kept.', explanation: 'The facility now appears under a new operator. The existing account carries history that has to stay with the previous parent, so it is not moved. A new current account is created and the old one is linked to it.',
      signals: [sig('Street address', 'Identical after normalizing', 42, 'snap_1222_larkmoor-commons'), sig('Phone', 'Identical', 27, 'snap_1222_larkmoor-commons'), sig('Name', 'Identical', 17, a.id)],
      conflicts: ['Skilled nursing and assisted living agree, but memory care is only on the website.'],
      policy: ['protected-transition', 'protected', `The policy service reports protected history on ${a.id}. Changing its parent is not permitted.`], pre: [LIVE, `${a.id} still has protected history`, 'No successor account exists yet', OWN], consequence: 'One new account is added. The old account keeps its ID, parent and history, and becomes historical.' })); }
  { const loc: Loc = ['310 Saltgrass Way', 'Cinder Bay', 'OR']; const w = site('saltgrass-manor', 'Saltgrass Manor', loc, '555-0178', [AL, MC]); const a = acct(142, 'fac_007', 'Saltgrass Manor', FERN, loc, '555-0150', [AL]);
    const ops = [op('Update', a.id, 'Update the phone and care offered', [ch('Phone', '555-0150', '555-0178'), ch('Care offered', AL, `${AL}, ${MC}`)])];
    out.push(P({ n: 7, cls: 'correction', name: w.name, loc, severity: 'medium', score: 84, age: 1, revision: 2, website: w, accounts: [a], ops, headline: { label: 'Phone', before: '555-0150', after: '555-0178' },
      reason: 'New phone and care offering on the website.', explanation: 'The website shows a new phone number and an added care offering for a facility the CRM already knows.',
      signals: [sig('Street address', 'Identical after normalizing', 42, 'snap_1221_saltgrass-manor'), sig('Name', 'Identical', 22, a.id), sig('Parent', 'Identical', 20, a.id)],
      policy: ['contact-update', 'allowed', 'Contact details can be updated on the existing account.'], pre: [LIVE, OWN], consequence: 'Two fields change on one account.',
      decision: { state: 'approved', byRole: 'Reviewer', at: at(0, 9, 12) }, execution: progressed(ops, 'stale', ['failed', 'skipped', 'skipped'], { message: 'The live record no longer matches revision 2. Nothing was written.', correlationId: 'cor_71af' }, { 0: { at: at(0, 9, 13), note: 'Phone was 555-0150 when reviewed. It is now 555-0155.' } }),
      refreshed: { revision: 3, observedAt: at(0, 9, 13), whatChanged: [ch('Phone in the CRM', '555-0150', '555-0155')] } })); }
  { const loc: Loc = ['73 Winnow Park Drive', 'Harrowgate', 'ID']; const w = site('winnow-park', 'Fernmoor at Winnow Park', loc, '555-0195', [SN, AL]); const a = acct(64, 'fac_008', 'Winnow Park Care Center', BRIG, loc, '555-0195', [SN], 'historical', true); const b = acct(431, 'fac_008', w.name, FERN, loc, '555-0195', [SN, AL], 'current');
    const ops = [op('Create', b.id, `Create a current account under ${FERN}`, [ch('Name', null, w.name), ch('Parent', null, FERN)]), op('Link', a.id, `Link ${a.id} to the new account as its predecessor`, [ch('Role', 'Current', 'Historical'), ch('Successor', null, b.id)])];
    const p = P({ n: 8, cls: 'protected_transition', name: w.name, loc, severity: 'high', score: 89, age: 1, website: w, accounts: [a, b], ops, headline: { label: 'Parent', before: BRIG, after: FERN },
      reason: 'New operator, and the old account must be kept.', explanation: 'The facility changed operator and the old account carries history that must be kept. The plan creates a new current account and links the old one to it.',
      signals: [sig('Street address', 'Identical after normalizing', 42, 'snap_1221_winnow-park'), sig('Phone', 'Identical', 27, 'snap_1221_winnow-park'), sig('Name', 'Shares “Winnow Park”', 20, a.id)],
      policy: ['protected-transition', 'protected', `The policy service reports protected history on ${a.id}. Changing its parent is not permitted.`], pre: [LIVE, `${a.id} still has protected history`, 'No successor account exists yet'], consequence: 'One new account is added. The old account keeps its ID, parent and history.',
      decision: { state: 'approved', byRole: 'Reviewer', at: at(0, 7, 40) }, execution: progressed(ops, 'recovery_needed', ['done', 'done', 'unknown', 'skipped'], { message: 'One write is confirmed and one is unknown. The remote record has to be inspected before anything else is sent.', correlationId: 'cor_5c02' },
        { 0: { at: at(0, 7, 41) }, 1: { at: at(0, 7, 41), recordId: b.id, note: 'Confirmed by the CRM' }, 2: { at: at(0, 7, 42), note: 'The request timed out. It may or may not have been applied.' } }) }); out.push(p); }
  { const loc: Loc = ['9 Cobble Street', 'Larkspur Falls', 'OR']; const w = site('cobble-street', 'Cobble Street House', loc, '555-0106', [AL]); const a = acct(120, 'fac_009', 'Cobble Street House', FERN, loc, '555-0106', [AL]); const b = acct(266, 'fac_009', 'Cobble Street Day Center', FERN, ['11 Cobble Street', 'Larkspur Falls', 'OR'], '555-0107', [RC], 'candidate');
    const ops = [op('Link', b.id, `Mark ${b.id} as a duplicate of ${a.id}`, [ch('Duplicate of', null, a.id)])];
    out.push(P({ n: 9, cls: 'duplicate', name: w.name, loc, severity: 'low', score: 58, age: 3, website: w, accounts: [a, b], ops, headline: { label: 'Accounts', before: '2 active', after: '1 active' },
      reason: 'Similar names on neighboring addresses.', explanation: 'Two accounts sit next door to each other with similar names. The street numbers, phones and care offered are different.',
      signals: [sig('Name', 'Shares “Cobble Street”', 28, b.id), sig('Street address', 'Two doors apart', 18, b.id), sig('Parent', 'Identical', 12, b.id)], conflicts: ['Street numbers differ.', 'Phone numbers differ.'],
      policy: ['duplicate-link', 'allowed', 'Neither account has protected history.'], pre: [LIVE, OWN], consequence: `${b.id} would stop counting as active.`,
      decision: { state: 'rejected', byRole: 'Reviewer', at: at(2, 15, 22), rationale: 'Separate day center next door. Not the same facility.' } })); }
  { const loc: Loc = ['1207 Hazelmere Court', 'Bellhaven', 'OR']; const w = site('hazelmere', 'Hazelmere Court', loc, '555-0119', [IL, AL]); const a = acct(109, 'fac_010', 'Hazelmere Court', FERN, loc, '555-0119', [IL, AL]);
    const ops = [op('Update', a.id, `Move the account under ${FERN}`, [ch('Parent', HALD, FERN)])];
    const p = P({ n: 10, cls: 'correction', name: w.name, loc, severity: 'medium', score: 93, age: 2, website: w, accounts: [a], ops, headline: { label: 'Parent', before: HALD, after: FERN },
      reason: 'Listed by this operator, filed under another parent.', explanation: 'The operator lists this facility on its own website, but the CRM filed the account under a different parent.',
      signals: [sig('Street address', 'Identical after normalizing', 42, 'snap_1220_hazelmere'), sig('Phone', 'Identical', 27, 'snap_1220_hazelmere'), sig('Name', 'Identical', 24, a.id)],
      policy: ['parent-correction', 'allowed', 'The policy service reports no protected history on this account.'], pre: [LIVE, OWN], consequence: 'The account moves to a new parent.',
      decision: { state: 'approved', byRole: 'Reviewer', at: at(1, 10, 5) }, execution: progressed(ops, 'verified', ['done', 'done', 'done'], { verifiedAt: at(1, 10, 6), verifiedRecordId: a.id, message: 'The change was read back from the CRM and matches revision 1.', correlationId: 'cor_4b90' }, { 0: { at: at(1, 10, 5) }, 1: { at: at(1, 10, 6), recordId: a.id }, 2: { at: at(1, 10, 6) } }) });
    p.comparison = p.comparison.map((c) => c.field === 'Parent' ? { ...c, crm: HALD, agrees: false } : c); out.push(p); }
  { const loc: Loc = ['2210 Pine Hollow Road', 'Osprey Mills', 'ID']; const w = site('orchard-pine-hollow', 'The Orchard at Pine Hollow', loc, '555-0158', [AL, IL]);
    const c1 = acct(288, null, 'Pine Hollow Gardens', HALD, ['2200 Pine Hollow Road', 'Osprey Mills', 'ID'], null, [IL], 'candidate'), c2 = acct(291, null, 'Orchard House', FERN, ['14 Mill Street', 'Osprey Mills', 'ID'], '555-0151', [AL], 'candidate');
    out.push(P({ n: 11, cls: 'uncertain', name: w.name, loc, severity: 'medium', score: 52, age: 0, website: w, accounts: [c1, c2], ops: [], headline: null,
      reason: 'Two accounts could be this facility. Neither is clear.', explanation: 'The website listing partly matches two different accounts. One is on the same road under another parent. The other has a similar name across town. The evidence does not settle which one it is, or whether it is a new facility.',
      signals: [sig('Street', 'Same road, different number', 24, c1.id), sig('Name', 'Shares “Pine Hollow”', 16, c1.id), sig('City', 'Identical', 12, c1.id)], conflicts: ['The two candidates score within 5 points of each other.', 'The closer candidate has no phone on record.'],
      candidates: [{ accountId: c1.id, name: c1.name, address: '2200 Pine Hollow Road, Osprey Mills, ID', score: 52, why: 'Same road and one shared name' }, { accountId: c2.id, name: c2.name, address: '14 Mill Street, Osprey Mills, ID', score: 47, why: 'Similar name and same parent' }],
      policy: ['identity-unresolved', 'blocked', 'No change is permitted until the facility’s identity is settled. This proposal contains no operation to approve.'], pre: [], consequence: 'Nothing would be written.',
      advisory: { state: 'unavailable' } })); }
  { const loc: Loc = ['55 Foxglove Landing', 'Port Merrow', 'WA']; const w = site('foxglove', 'Foxglove Landing', loc, '555-0171', [AL, RC]); const a = acct(211, 'fac_012', 'Foxglove Landing', FERN, loc, '555-0171', [AL]);
    const ops = [op('Update', a.id, 'Add respite care to the care offered', [ch('Care offered', AL, `${AL}, ${RC}`)])];
    out.push(P({ n: 12, cls: 'correction', name: w.name, loc, severity: 'low', score: 96, age: 0, website: w, accounts: [a], ops, headline: { label: 'Care offered', before: AL, after: `${AL}, ${RC}` },
      reason: 'A care offering was added on the website.', explanation: 'The website lists one more care offering than the CRM. Everything else agrees.', signals: [sig('Street address', 'Identical after normalizing', 42, 'snap_1222_foxglove'), sig('Phone', 'Identical', 27, 'snap_1222_foxglove'), sig('Name', 'Identical', 27, a.id)],
      policy: ['contact-update', 'allowed', 'Care offered can be updated on the existing account.'], pre: [LIVE, OWN], consequence: 'One field changes on one account.', decision: { state: 'approved', byRole: 'Reviewer', at: at(0, 14, 2) },
      execution: { ...idle(ops), state: 'awaiting', message: 'Approved and waiting for execution to begin. Nothing has been written.', correlationId: 'cor_80d1' } })); }
  { const loc: Loc = ['18 Dunmere Gardens', 'Graystone', 'WA']; const w = site('dunmere', 'Dunmere Gardens', loc, '555-0184', [MC]); const a = acct(217, 'fac_013', 'Dunmere Memory Care', FERN, loc, '555-0184', [MC]);
    const ops = [op('Update', a.id, 'Rename the account to Dunmere Gardens', [ch('Name', a.name, w.name)])];
    out.push(P({ n: 13, cls: 'correction', name: w.name, loc, severity: 'low', score: 90, age: 0, website: w, accounts: [a], ops, headline: { label: 'Name', before: a.name, after: w.name },
      reason: 'Same building and phone, new name on the website.', explanation: 'The website uses a new name for a facility the CRM already knows.', signals: [sig('Street address', 'Identical after normalizing', 42, 'snap_1222_dunmere'), sig('Phone', 'Identical', 27, 'snap_1222_dunmere'), sig('Name', 'Shares “Dunmere”', 21, a.id)],
      policy: ['name-change', 'allowed', 'A name can change on the existing account.'], pre: [LIVE, OWN], consequence: 'Only the name changes.', decision: { state: 'approved', byRole: 'Reviewer', at: at(0, 14, 17) },
      execution: progressed(ops, 'verifying', ['done', 'done', 'running'], { message: 'The write was sent. It does not count as applied until it is read back.', correlationId: 'cor_80f7' }, { 0: { at: at(0, 14, 18) }, 1: { at: at(0, 14, 18), recordId: a.id } }) })); }
  { const loc: Loc = ['401 Tolliver Place', 'Duskfield', 'MT']; const w = site('tolliver', 'Tolliver Place', loc, '555-0127', [AL, SN]); const a = acct(163, 'fac_014', 'Tolliver Place', HALD, loc, '555-0127', [AL, SN]);
    const ops = [op('Update', a.id, `Move the account under ${FERN}`, [ch('Parent', HALD, FERN)])];
    out.push(P({ n: 14, cls: 'correction', name: w.name, loc, severity: 'high', score: 92, age: 1, website: w, accounts: [a], ops, headline: { label: 'Parent', before: HALD, after: FERN },
      reason: 'Listed by this operator, filed under another parent.', explanation: 'The operator lists this facility on its own website, but the CRM files the account under a different parent.', signals: [sig('Street address', 'Identical after normalizing', 42, 'snap_1221_tolliver'), sig('Phone', 'Identical', 27, 'snap_1221_tolliver'), sig('Name', 'Identical', 23, a.id)],
      policy: ['parent-correction', 'allowed', 'The policy service reports no protected history on this account.'], pre: [LIVE, OWN], consequence: 'The account moves to a new parent.', decision: { state: 'approved', byRole: 'Reviewer', at: at(0, 8, 30) },
      execution: progressed(ops, 'failed', ['failed', 'skipped', 'skipped'], { message: 'Execution stopped before the first write. The CRM is unchanged.', correlationId: 'cor_66e8' }, { 0: { at: at(0, 8, 31), note: 'The CRM did not answer after 3 read attempts.' } }) })); }
  { const loc: Loc = ['36 Pellbrook Lane', 'Harrowgate', 'ID']; const w = site('pellbrook', 'Pellbrook House', loc, '555-0148', [AL, MC]); const a = acct(173, 'fac_015', 'Pellbrook House', FERN, ['63 Pellbrook Lane', 'Harrowgate', 'ID'], '555-0148', [AL, MC]);
    const ops = [op('Update', a.id, 'Correct the street number', [ch('Street', '63 Pellbrook Lane', '36 Pellbrook Lane')])];
    out.push(P({ n: 15, cls: 'correction', name: w.name, loc, severity: 'low', score: 79, age: 2, website: w, accounts: [a], ops, headline: { label: 'Street', before: '63 Pellbrook Lane', after: '36 Pellbrook Lane' },
      reason: 'Street number looks transposed.', explanation: 'The phone, name and care offered agree. The street numbers use the same two digits in a different order.', signals: [sig('Phone', 'Identical', 27, 'snap_1220_pellbrook'), sig('Name', 'Identical', 27, a.id), sig('Street address', 'Same road, digits swapped', 25, 'snap_1220_pellbrook')],
      policy: ['address-correction', 'allowed', 'A street number can be corrected on the existing account.'], pre: [LIVE, OWN], consequence: 'One field changes on one account.' })); }
  { const loc: Loc = ['700 Briarwick Road', 'Cinder Bay', 'OR']; const w = site('briarwick', 'Fernmoor at Briarwick', loc, '555-0162', [SN]);
    const ops = [op('Create', 'New account', `Create an account for ${w.name}`, [ch('Name', null, w.name), ch('Parent', null, FERN), ch('Street', null, loc[0]), ch('Phone', null, '555-0162')])];
    out.push(P({ n: 16, cls: 'create', name: w.name, loc, severity: 'medium', score: 83, age: 1, website: w, accounts: [], ops, headline: { label: 'Account', before: null, after: 'New account' },
      reason: 'On the website, with no account in the CRM.', explanation: 'The website lists a location that does not match any CRM account by address, phone or name.', signals: [sig('Listing is complete', 'Name, street, phone and care offered are present', 40, 'snap_1221_briarwick'), sig('No address match', 'Nothing within the same street and city', 30, 'crm_1221'), sig('No phone match', 'Number not used by any account', 13, 'crm_1221')],
      policy: ['create-missing', 'allowed', 'A new account can be created when no existing account is a plausible match.'], pre: ['Still no account at this address', OWN], consequence: 'One new account is added to the CRM.' })); }
  return out;
}

const PLAIN: [string, string][] = [['Ashgrove Court', 'Larkspur Falls'], ['Birchmere', 'Bellhaven'], ['Calloway Place', 'Port Merrow'], ['Copperfield Green', 'Graystone'], ['Drayton Heights', 'Duskfield'], ['Eastwick Manor', 'Harrowgate'], ['Elm Harbor', 'Cinder Bay'], ['Fallow Ridge', 'Osprey Mills'], ['Glenhaven', 'Bellhaven'], ['Harbor Larch', 'Port Merrow'], ['Ivybridge House', 'Larkspur Falls'], ['Kestrel Point', 'Cinder Bay'], ['Linden Row', 'Graystone'], ['Maplecrest', 'Harrowgate'], ['Millstone Commons', 'Duskfield'], ['Northgate Lodge', 'Osprey Mills'], ['Oakhollow', 'Bellhaven'], ['Pebble Court', 'Cinder Bay'], ['Redfern House', 'Graystone'], ['Rosemere', 'Port Merrow'], ['Sable Hill', 'Duskfield'], ['Stonewater', 'Larkspur Falls'], ['Thornbury Place', 'Harrowgate'], ['Upland Terrace', 'Osprey Mills'], ['Vesper Grove', 'Bellhaven'], ['Willowmere', 'Port Merrow'], ['Wrenfield', 'Graystone'], ['Yarrow House', 'Cinder Bay']];
const STATE_OF: Record<string, string> = { 'Larkspur Falls': 'OR', Bellhaven: 'OR', 'Port Merrow': 'WA', Graystone: 'WA', Duskfield: 'MT', Harrowgate: 'ID', 'Cinder Bay': 'OR', 'Osprey Mills': 'ID' };
const ROADS = ['Marsh Lane', 'Station Road', 'Orchard Street', 'Bridge Road', 'Chapel Lane', 'Ferry Street'];
const CARE = [[AL], [AL, MC], [IL, AL], [SN], [AL, RC]];

function historyFor(p: Proposal): HistoryEvent[] {
  const h: HistoryEvent[] = []; let k = 0;
  const add = (kind: HistoryEvent['kind'], when: string, title: string, detail: string, reference?: string, proposalId?: string) => h.push({ id: `${p.facilityId}_h${k++}`, facilityId: p.facilityId, at: when, kind, title, detail, reference, proposalId });
  if (p.classification === 'create' && p.id === 'prp_4103') return h;
  if (p.classification === 'protected_transition') { add('affiliation', at(64), `Listed by ${BRIG}`, 'First time this workspace observed the facility.', 'snap_1019'); add('snapshot', at(12), `No longer listed by ${BRIG}`, 'The previous operator’s website stopped listing the facility. The legal transfer date is not known.', 'snap_1210'); add('affiliation', at(p.classification && p.id === 'prp_4106' ? 0 : 1, 6, 1), `Listed by ${FERN}`, 'First seen on the new operator’s website. This is an observation date, not a transfer date.', `snap_${p.runId.slice(4)}`); }
  else if (p.website) add('snapshot', at(41), 'First observed', `Seen on the ${FERN} website.`, 'snap_1111');
  if (p.classification === 'absent') { add('snapshot', at(41), 'First observed', `Seen on the ${FERN} website.`, 'snap_1111'); add('snapshot', at(3), 'Last observed on the website', 'Listing was complete.', 'snap_1219_marrow-hill'); add('snapshot', at(2), 'Not observed', 'The run read every listed page and this facility was missing.', 'run_1220'); }
  add('proposal', p.observedAt, `Change proposed: ${p.reason.replace(/\.$/, '').toLowerCase()}`, `Revision 1 of ${p.id}.`, p.id, p.id);
  if (p.decision.state !== 'pending' && p.decision.at) add('decision', p.decision.at, p.decision.state === 'approved' ? `Revision ${p.decision.revision} approved` : `Revision ${p.decision.revision} rejected`, p.decision.rationale ?? 'An approval is permission to try. It is not a completed change.', p.id, p.id);
  if (p.execution.state === 'verified' && p.execution.verifiedAt) add('execution', p.execution.verifiedAt, 'Change verified in the CRM', p.execution.message ?? '', p.execution.correlationId, p.id);
  if (p.execution.state === 'recovery_needed') add('execution', at(0, 7, 42), 'Change partly applied', 'The new account exists. The link is not confirmed.', p.execution.correlationId, p.id);
  return h.sort((a, b) => a.at.localeCompare(b.at));
}

// Include unchanged facilities so the dashboard can be tested with more than the review queue.
function buildFacilities(proposals: Proposal[]): Facility[] {
  const flagged = proposals.map((p): Facility => {
    const base = p.website ?? p.accounts[0]!;
    return { id: p.facilityId, name: p.facilityName, address: base.address, city: base.city, state: base.state, operatorId: OP, classification: p.classification, quality: p.conflicts.length ? 'partial' : 'complete', lastObservedAt: p.website ? at(0, 6, 1) : at(3, 6, 1), website: p.website, accounts: p.accounts, proposalIds: [p.id], history: historyFor(p) };
  });
  const plain = PLAIN.map(([name, city], i): Facility => {
    const n = i + 17, id = `fac_${String(n).padStart(3, '0')}`, st = STATE_OF[city]!, loc: Loc = [`${11 + ((i * 37) % 480)} ${ROADS[i % ROADS.length]}`, city, st], care = CARE[i % CARE.length]!, phone = `555-0${200 + i}`;
    const slug = name.toLowerCase().replace(/\W+/g, '-'); const accounts = [acct(500 + i, id, name, FERN, loc, phone, care)];
    if (i === 3) accounts.push(acct(41, id, 'Copperfield Green Care', BRIG, loc, phone, care, 'historical', true));
    return { id, name, address: loc[0], city, state: st, operatorId: OP, classification: 'unchanged' as Classification, quality: i % 11 === 6 ? 'partial' : 'complete', lastObservedAt: at(0, 6, 1), website: site(slug, name, loc, phone, care), accounts, proposalIds: [],
      history: [{ id: `${id}_h0`, facilityId: id, at: at(41 - (i % 5)), kind: 'snapshot', title: 'First observed', detail: `Seen on the ${FERN} website.`, reference: 'snap_1111' }] };
  });
  return [...flagged, ...plain].sort((a, b) => a.name.localeCompare(b.name));
}

/* Accounts under this operator that match nothing on the website and nothing in the proposals. None in this fixture set,
   so the account census is the sum of the accounts on the facilities. */
// Include complete and partial run history so missing metrics and coverage warnings can be exercised.
function buildRuns(proposals: Proposal[], facilities: Facility[]): Run[] {
  const count = (c: Classification) => proposals.filter((p) => p.classification === c).length;
  const web = facilities.filter((f) => f.website).length, crm = new Set(facilities.flatMap((f) => f.accounts.map((a) => a.id))).size;
  const matched = facilities.filter((f) => f.website && f.accounts.some((a) => a.role !== 'candidate')).length;
  const pendingNow = proposals.filter((p) => p.decision.state === 'pending').length;
  const good = (listed: number) => [{ label: 'Every listed page was read', ok: true, detail: `${listed} of ${listed} pages` }, { label: 'Facility count is within the expected range', ok: true, detail: 'Within 5% of the previous complete run' }, { label: 'CRM read reached the last page', ok: true, detail: 'All pages returned' }, { label: 'Required fields are present', ok: true, detail: 'Name and street on every listing' }];
  const pend = [pendingNow, 8, 7, 7, 6, 5, null, 6, 5, 4, 5, 3, 4, 2], appr = [5, 1, 2, 0, 2, 1, 0, 2, 1, 3, 0, 2, 1, 2], rej = [0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], ver = [0, 1, 2, 0, 2, 1, 0, 2, 1, 3, 0, 2, 1, 2];
  const matchBack = [0, -1, -1, 0, -2, -2, null, -2, -3, -3, -4, -4, -5, -5];
  return pend.map((pending, i): Run => {
    const id = `run_${1222 - i}`, failed = i === 6, degraded = i === 3;
    const f = web - Math.floor(i / 4);
    return { id, operatorId: OP, trigger: i === 5 ? 'manual' : 'schedule', startedAt: at(i, 6, 0), endedAt: at(i, 6, failed ? 1 : 4 + (i % 3)), state: failed ? 'failed' : degraded ? 'degraded' : 'completed',
      listedPages: f, readPages: failed ? 5 : degraded ? f - 6 : f, facilitiesFound: failed ? null : degraded ? f - 6 : f, crmAccounts: failed ? null : crm - Math.floor(i / 3), matched: failed ? null : degraded ? matched - 6 : matched + (matchBack[i] ?? 0),
      proposals: failed ? null : i === 0 ? { correction: count('correction'), create: count('create'), duplicate: count('duplicate'), absent: count('absent'), uncertain: count('uncertain'), protected_transition: count('protected_transition') } : { correction: Math.max(1, 8 - Math.ceil(i / 2)), create: i < 2 ? 2 : i % 3, duplicate: i % 4 === 2 ? 2 : 1, absent: 0, uncertain: i % 5 === 1 ? 1 : 0, protected_transition: i < 3 ? 1 : 0 },
      pendingAfter: pending ?? null, approved: appr[i] ?? 0, rejected: rej[i] ?? 0, verified: ver[i] ?? 0, unresolved: i === 0 ? 3 : 0,
      checks: failed ? [{ label: 'Every listed page was read', ok: false, detail: `5 of ${f} pages` }, { label: 'Facility count is within the expected range', ok: false, detail: 'Not evaluated' }, { label: 'CRM read reached the last page', ok: true, detail: 'All pages returned' }, { label: 'Required fields are present', ok: false, detail: 'Not evaluated' }]
        : degraded ? good(f).map((c, k) => k === 0 ? { ...c, ok: false, detail: `${f - 6} of ${f} pages` } : k === 1 ? { ...c, ok: false, detail: '14% below the previous complete run' } : c) : good(f),
      errors: failed ? [{ code: 'SOURCE_BLOCKED', message: 'The website stopped answering after 5 pages.', reference: 'log_1216_a' }] : degraded ? [{ code: 'PAGE_TIMEOUT', message: '6 location pages did not load after 3 attempts each.', reference: 'log_1219_c' }] : [] };
  });
}

function buildAudit(proposals: Proposal[], runs: Run[]): AuditEvent[] {
  const e: AuditEvent[] = []; let k = 0; const push = (x: Omit<AuditEvent, 'id'>) => e.push({ id: `evt_${9000 + k++}`, ...x });
  for (const r of runs.slice(0, 8)) push({ at: r.endedAt ?? r.startedAt, kind: r.state === 'failed' ? 'error' : 'run', title: r.state === 'failed' ? 'Run failed' : r.state === 'degraded' ? 'Run finished with partial coverage' : 'Run completed', detail: r.state === 'failed' ? 'Source coverage was too low. No facility was treated as missing.' : r.state === 'degraded' ? 'Absent listings were not evaluated.' : `${r.facilitiesFound} facilities read.`, actor: r.trigger === 'manual' ? 'Operator role' : 'Scheduler', correlationId: `cor_${r.id.slice(4)}`, policyVersion: null, runId: r.id });
  for (const p of proposals) {
    const base = { proposalId: p.id, policyVersion: p.policy.version, runId: p.runId }, cor = p.execution.correlationId ?? `cor_${p.id.slice(4)}`;
    push({ ...base, at: p.observedAt, kind: 'proposal', title: 'Change proposed', detail: `${p.facilityName}: ${p.reason}`, actor: 'Reconciliation service', correlationId: cor, revision: 1 });
    if (p.revision > 1) push({ ...base, at: at(0, 6, 5), kind: 'revision', title: `Revision ${p.revision} created`, detail: `${p.facilityName}: the evidence was read again.`, actor: 'Reconciliation service', correlationId: cor, revision: p.revision });
    if (p.decision.at) push({ ...base, at: p.decision.at, kind: 'decision', title: p.decision.state === 'approved' ? 'Revision approved' : 'Revision rejected', detail: p.decision.rationale ? `${p.facilityName}: ${p.decision.rationale}` : `${p.facilityName}: permission to execute revision ${p.decision.revision}.`, actor: 'Reviewer role', correlationId: cor, revision: p.decision.revision });
    for (const s of p.execution.steps) if (s.at) push({ ...base, at: s.at, kind: s.state === 'failed' || s.state === 'unknown' ? 'error' : s.kind === 'readback' && s.state === 'done' ? 'verified' : 'checkpoint', title: s.state === 'failed' ? 'Step failed' : s.state === 'unknown' ? 'Outcome unknown' : s.kind === 'readback' ? 'Change verified by readback' : s.kind === 'check' ? 'Preconditions held' : 'Write confirmed by the CRM', detail: `${p.facilityName}: ${s.note ?? s.label}`, actor: 'Execution service', correlationId: cor, revision: p.decision.revision, before: s.kind === 'readback' ? p.headlineChange?.before : undefined, after: s.kind === 'readback' ? p.headlineChange?.after : undefined });
  }
  return e.sort((a, b) => b.at.localeCompare(a.at));
}

const learning: Learning = {
  rules: [
    { version: 'rules-1.5.0-rc.1', status: 'candidate', summary: 'Gives less weight to shared words in a name when the street number differs.', createdAt: at(4, 11, 0), benchmark: { labelledCases: 240, precision: 97.1, recall: 93.8, reviewRate: 11.3 }, changes: ['Name signal lowered from 28 to 20 when street numbers differ', 'Phone signal unchanged', 'New conflict flag for neighboring addresses'] },
    { version: 'rules-1.4.2', status: 'active', summary: 'In use for every run since 2 December.', createdAt: at(20, 11, 0), benchmark: { labelledCases: 240, precision: 95.0, recall: 94.2, reviewRate: 13.8 }, changes: ['Street abbreviations normalize to full words'] },
    { version: 'rules-1.4.1', status: 'retired', summary: 'Replaced on 2 December.', createdAt: at(48, 11, 0), benchmark: { labelledCases: 240, precision: 92.9, recall: 93.3, reviewRate: 16.7 }, changes: ['First benchmarked version'] },
  ],
  outcomes: [
    { id: 'lab_1', proposalId: 'prp_4109', facilityName: 'Cobble Street House', predicted: 'Duplicate', decided: 'Not a duplicate', agrees: false, at: at(2, 15, 22) },
    { id: 'lab_2', proposalId: 'prp_4110', facilityName: 'Hazelmere Court', predicted: 'Correction', decided: 'Correction', agrees: true, at: at(1, 10, 5) },
    { id: 'lab_3', proposalId: 'prp_4108', facilityName: 'Fernmoor at Winnow Park', predicted: 'Protected transition', decided: 'Protected transition', agrees: true, at: at(0, 7, 40) },
    { id: 'lab_4', proposalId: 'prp_4114', facilityName: 'Tolliver Place', predicted: 'Correction', decided: 'Correction', agrees: true, at: at(0, 8, 30) },
    { id: 'lab_5', proposalId: 'prp_4107', facilityName: 'Saltgrass Manor', predicted: 'Correction', decided: 'Correction', agrees: true, at: at(0, 9, 12) },
  ],
  regressions: [{ label: 'Rebrands', active: 58, candidate: 58, of: 60 }, { label: 'Duplicates', active: 49, candidate: 55, of: 60 }, { label: 'New facilities', active: 57, candidate: 56, of: 60 }, { label: 'Ownership transitions', active: 57, candidate: 58, of: 60 }],
};
const operator: Operator = { id: OP, name: FERN, adapter: 'location-directory', adapterVersion: '0.9.3', adapterState: 'healthy', sourceUrl: 'https://fernmoor.example.test/communities', listing: 'One directory page linking to a page per facility', schedule: 'Every day at 06:00 UTC', lastSuccessfulRunId: LATEST_RUN, registeredAt: at(41), crmState: 'connected' };

export function buildFixtures() {
  const proposals = buildProposals(), facilities = buildFacilities(proposals), runs = buildRuns(proposals, facilities);
  return { proposals, facilities, runs, audit: buildAudit(proposals, runs), learning: structuredClone(learning), operator: { ...operator } };
}
export type Fixtures = ReturnType<typeof buildFixtures>;
