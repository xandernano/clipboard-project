// Shared wording, display colors and formatting. Change presentation here; matching thresholds live in the backend rule model.

import type { Classification, DecisionState, ExecutionState, Proposal, RunState } from './types';
import type { IconName } from '../ui/Icon3D';

export type Tone = 'good' | 'warn' | 'bad' | 'busy' | 'quiet';

// Every classification has consistent human-readable wording across the dashboard, queue and facility views.
export const CLASS: Record<Classification, { label: string; plural: string; icon: IconName; color: string; meaning: string }> = {
  unchanged: { label: 'Match', plural: 'Matches', icon: 'facility', color: 'var(--mint-core)', meaning: 'The website and the CRM agree. Nothing to change.' },
  correction: { label: 'Correction', plural: 'Corrections', icon: 'tag', color: 'var(--c-correction)', meaning: 'The account is the right one, but a field is out of date.' },
  duplicate: { label: 'Duplicate', plural: 'Duplicates', icon: 'twins', color: 'var(--c-duplicate)', meaning: 'Two active accounts appear to be the same facility.' },
  create: { label: 'New account', plural: 'New accounts', icon: 'newplace', color: 'var(--c-create)', meaning: 'The website lists a facility the CRM does not have.' },
  uncertain: { label: 'Uncertain match', plural: 'Uncertain matches', icon: 'lens', color: 'var(--c-uncertain)', meaning: 'More than one account could be this facility.' },
  absent: { label: 'Not listed', plural: 'Not listed', icon: 'pin', color: 'var(--c-absent)', meaning: 'The CRM has the facility, but the website no longer lists it. The cause is unknown.' },
  protected_transition: { label: 'Protected transition', plural: 'Protected transitions', icon: 'shield', color: 'var(--c-transition)', meaning: 'A new operator, where the old account must be kept.' },
};
export const CLASS_ORDER = ['correction', 'duplicate', 'create', 'uncertain', 'absent', 'protected_transition'] as const;

export const DECISION: Record<DecisionState, string> = { pending: 'Needs a decision', approved: 'Approved', rejected: 'Rejected' };

// Use execution-specific labels so approval is never confused with a successful remote update.
export const EXECUTION: Record<ExecutionState, { label: string; tone: Tone; meaning: string }> = {
  not_started: { label: 'Not sent yet', tone: 'quiet', meaning: 'Nothing has been sent to the CRM.' },
  awaiting: { label: 'Waiting to send', tone: 'busy', meaning: 'Approved. Nothing has been sent yet.' },
  revalidating: { label: 'Checking the account', tone: 'busy', meaning: 'Making sure the CRM account still matches what was reviewed.' },
  executing: { label: 'Sending', tone: 'busy', meaning: 'The change is being sent. It is not confirmed yet.' },
  verifying: { label: 'Confirming', tone: 'busy', meaning: 'Sent to the CRM and waiting for confirmation.' },
  verified: { label: 'Confirmed', tone: 'good', meaning: 'The CRM shows the approved change.' },
  stale: { label: 'Out of date', tone: 'warn', meaning: 'The account changed after review. Nothing was sent.' },
  failed: { label: 'Failed', tone: 'bad', meaning: 'Stopped before anything was sent.' },
  recovery_needed: { label: 'Needs attention', tone: 'bad', meaning: 'Only part of this change may have been saved.' },
};
export const RUN: Record<RunState, { label: string; tone: Tone }> = { running: { label: 'Running', tone: 'busy' }, completed: { label: 'Completed', tone: 'good' }, degraded: { label: 'Partial coverage', tone: 'warn' }, failed: { label: 'Failed', tone: 'bad' } };

// These are display bands for ranking signals, not the matcher's acceptance threshold.
export const band = (score: number) => (score >= 85 ? 'Strong' : score >= 65 ? 'Moderate' : 'Weak');
export const isMoving = (s: ExecutionState) => s === 'awaiting' || s === 'revalidating' || s === 'executing' || s === 'verifying';
export const needsAttention = (p: Proposal) => p.execution.state === 'stale' || p.execution.state === 'failed' || p.execution.state === 'recovery_needed';

const local = (iso: string) => {
  const value = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(iso.trim()) ? iso : iso.replace(' ', 'T') + 'Z';
  return new Date(value);
};
// Display observed timestamps in the device's local time.
const D = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const T = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
const S = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
export const day = (iso: string) => D.format(local(iso));
const SHORT = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' });
export const shortDay = (iso: string) => SHORT.format(local(iso));
export const localDayKey = (iso: string) => {
  const d = local(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const time = (iso: string) => T.format(local(iso));
export const clock = (iso: string) => S.format(local(iso));
export const stamp = (iso: string) => `${day(iso)}, ${time(iso)}`;
export const plural = (n: number, one: string, many = `${one}s`) => `${formatNumber(n)} ${n === 1 ? one : many}`;
export const runLabel = (id: string) => `Run ID: ${id}`;

/** Display a number with at most two decimal places. */
export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return 'Not available';
  const rounded = Math.round((value + Math.sign(value) * Number.EPSILON) * 100) / 100;
  return (Object.is(rounded, -0) ? 0 : rounded).toLocaleString('en-US', { maximumFractionDigits: 2 });
}

function capDecimals(text: string) {
  return text.replace(/(?<![\w.])(-?\d+)\.(\d{3,})(?![\w.])/g, (_, whole: string, frac: string) => formatNumber(Number(`${whole}.${frac}`)));
}

const PLAIN: [RegExp, string][] = [
  [/Ownership\/change indicators describe directly observed evidence, not statistical probabilities[;.]?\s*absence alone is uncertain\.?/gi, 'This is based on what the website and the CRM show today.'],
  [/Revenue and outstanding receivables are positive[;.]?\s*preserve the existing account except successor link\.?/gi, 'This account has billing history and unpaid bills, so it stays with its current parent. A new account will be opened under the correct parent.'],
  [/Same physical facility[;.]?\s*preserve survivor and mark losing copy inactive\.?/gi, 'Two CRM accounts describe the same facility. Keep one and mark the extra copy inactive.'],
  [/Billing history is unknown[;.]?\s*ownership change blocked\.?/gi, 'We cannot tell whether this account has billing history, so its parent will not be changed yet.'],
  [/Possible duplicate carries protected or unknown billing history or an existing link\.?/gi, 'This may be a duplicate, but billing history or an existing link means it needs a closer look before anything changes.'],
  [/More than one plausible identity or conflicting evidence\.?/gi, 'More than one CRM account could be this facility, so someone needs to choose the right one.'],
  [/No plausible current CRM account\.?/gi, 'This facility is on the website, but it does not have a CRM account yet.'],
  [/Website and CRM fields differ\.?/gi, 'This is the right facility, but some of its CRM details are out of date.'],
  [/Website absence alone is not proof of closure or transfer\.?/gi, 'This CRM account is no longer on the website. That alone does not mean the facility closed, so it will be marked for review.'],
  [/Reviewer supplied an explicit correction[;.]?\s*policy re-evaluated\.?/gi, 'A reviewer corrected this proposal, and it was checked again.'],
  [/Duplicate facility account[;.]?\s*retained for audit\.?/gi, 'This is a duplicate facility account. It is kept so the history stays on record.'],
  [/Not observed on complete operator website census[;.]?\s*ownership or closure not independently confirmed\.?/gi, 'This facility was not found on the operator website. We have not confirmed whether it closed or changed owners.'],
  [/Latest ingestion is incomplete[;.]?\s*approval is blocked\.?/gi, 'The latest run did not finish reading every page, so approvals are paused.'],
  [/Proposal is no longer current[;.]?\s*refresh the review queue\.?/gi, 'This proposal is out of date. Refresh the review queue and try again.'],
  [/Target not observed[;.]?\s*no absence change generated\.?/gi, 'This facility was not seen, so no missing-listing change was proposed.'],
  [/Ingestion or validation failed[;.]?\s*no proposals activated\.?/gi, 'The run could not finish, so no new proposals were added.'],
  [/CRM mutation outcome uncertain[;.]?\s*do not retry automatically\.?/gi, 'We could not confirm whether the CRM was updated. Do not send this again until someone checks it.'],
  [/CRM mutation did not return success[;.]?\s*verify remotely before recovery\.?/gi, 'The CRM did not confirm the update. Check the CRM before trying again.'],
  [/New account identity is not uniquely verified[;.]?\s*investigate manually\.?/gi, 'The new account could not be confirmed. Someone needs to check it in the CRM.'],
  [/Previous execution exists[;.]?\s*manual recovery required\.?/gi, 'This change was already sent. Someone needs to check the CRM before anything else happens.'],
  [/Account changed since proposal[;.]?\s*fresh review required\.?/gi, 'The CRM account changed after this proposal was made, so it needs another review.'],
  [/Remote change may be incomplete[;.]?\s*investigate before any retry\.?/gi, 'The CRM update may be incomplete. Check the CRM before trying again.'],
  [/Freshness or policy check failed[;.]?\s*no mutation attempted\.?/gi, 'The account no longer matches what was reviewed, so nothing was sent to the CRM.'],
  [/Operator settings changed[;.]?\s*reload\.?/gi, 'The operator settings changed. Reload the page and try again.'],
];

export function proposalReason(classification: string, reason: string) {
  if (classification === 'reparent' && /^Website and CRM fields differ\.?$/i.test(reason.trim())) {
    return 'This facility is listed by this operator, but the CRM account belongs to a different parent company.';
  }
  return humanize(reason);
}

/** Turn stored review wording into plain sentences and drop semicolons from displayed text. */
export function humanize(value: string | null | undefined): string {
  if (!value) return value ?? '';
  let text = value;
  for (const [from, to] of PLAIN) text = text.replace(from, to);
  text = text.replace(/\bCandidate-2 through Candidate-\d+\b/gi, 'The other possible accounts');
  text = text.replace(/\bCandidate-(\d+)\b/gi, (_, n: string) => n === '1' ? 'the closest account' : 'another possible account');
  text = text.replace(/\bthe closest account is the closest match\b/gi, 'The closest account is the best match');
  text = capDecimals(text);
  text = text.replace(/\s*;\s*/g, '. ');
  text = text.replace(/\.\s*\./g, '.');
  text = text.replace(/(^|[.!?]\s+)([a-z])/g, (_, lead: string, ch: string) => lead + ch.toUpperCase());
  return text.replace(/\s{2,}/g, ' ').trim();
}

const FIELD_NAMES: Record<string, string> = {
  name: 'Name', address: 'Address', city: 'City', state: 'State', postal_code: 'ZIP code', 'postal code': 'ZIP code',
  care_offerings: 'Care offered', 'care offerings': 'Care offered', parent_id: 'Parent company', 'parent id': 'Parent company',
  status: 'Status', note: 'Note', phone: 'Phone',
  successor_id: 'New account', 'successor id': 'New account', chow_current_account: 'New account', 'chow current account': 'New account',
  duplicate_id: 'Duplicate of', 'duplicate id': 'Duplicate of', duplicate_of_account: 'Duplicate of', 'duplicate of account': 'Duplicate of',
};
export const fieldName = (field: string) => FIELD_NAMES[field] ?? field.replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase());

const SIGNAL_NAMES: Record<string, string> = {
  name_similarity: 'Name', 'name similarity': 'Name', street_exact: 'Street address', 'street exact': 'Street address',
  city_exact: 'City', 'city exact': 'City', state_exact: 'State', 'state exact': 'State', postal_exact: 'ZIP code', 'postal exact': 'ZIP code',
};
const SIGNAL_STATE: Record<string, string> = { agree: 'Matches', partial: 'Partly matches', conflict: 'Does not match', unknown: 'Not known' };
export function signalLabel(field: string) { return SIGNAL_NAMES[field] ?? fieldName(field); }
export function signalDetail(reason: string) {
  const m = /^(.+?)\s*\((agree|partial|conflict|unknown)\)$/i.exec(reason.trim());
  if (m) return SIGNAL_STATE[m[2]!.toLowerCase()] ?? humanize(reason);
  return humanize(reason);
}
const CONFLICTS: Record<string, string> = {
  'State differs': 'The state is different', 'City differs': 'The city is different', 'Street differs': 'The street is different', 'Postal code differs': 'The ZIP code is different',
};
export const conflictText = (value: string) => CONFLICTS[value] ?? humanize(value);

export const ADVICE: Record<string, string> = {
  approve: 'The evidence supports approving this',
  reject: 'The evidence suggests rejecting this',
  investigate: 'Look more closely before deciding',
  consider_alternative: 'Consider a different account',
};
