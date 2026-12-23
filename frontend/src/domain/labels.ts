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
  not_started: { label: 'No execution', tone: 'quiet', meaning: 'Nothing has been sent to the CRM.' },
  awaiting: { label: 'Waiting to execute', tone: 'busy', meaning: 'Approved. Nothing has been written.' },
  revalidating: { label: 'Checking record', tone: 'busy', meaning: 'Comparing the live record with the reviewed revision.' },
  executing: { label: 'Writing', tone: 'busy', meaning: 'Changes are being sent. Not confirmed.' },
  verifying: { label: 'Reading back', tone: 'busy', meaning: 'Sent, and not yet confirmed.' },
  verified: { label: 'Verified', tone: 'good', meaning: 'Read back from the CRM and confirmed.' },
  stale: { label: 'Out of date', tone: 'warn', meaning: 'The record changed after review. Nothing was written.' },
  failed: { label: 'Failed', tone: 'bad', meaning: 'Stopped before any write.' },
  recovery_needed: { label: 'Recovery needed', tone: 'bad', meaning: 'Part of the change is confirmed or unknown.' },
};
export const RUN: Record<RunState, { label: string; tone: Tone }> = { running: { label: 'Running', tone: 'busy' }, completed: { label: 'Completed', tone: 'good' }, degraded: { label: 'Partial coverage', tone: 'warn' }, failed: { label: 'Failed', tone: 'bad' } };

// These are display bands for ranking signals, not the matcher's acceptance threshold.
export const band = (score: number) => (score >= 85 ? 'Strong' : score >= 65 ? 'Moderate' : 'Weak');
export const isMoving = (s: ExecutionState) => s === 'awaiting' || s === 'revalidating' || s === 'executing' || s === 'verifying';
export const needsAttention = (p: Proposal) => p.execution.state === 'stale' || p.execution.state === 'failed' || p.execution.state === 'recovery_needed';

// Use UTC consistently for observed timestamps and audit comparisons.
const D = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const T = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });
const S = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'UTC' });
export const day = (iso: string) => D.format(new Date(iso));
export const time = (iso: string) => `${T.format(new Date(iso))} UTC`;
export const clock = (iso: string) => S.format(new Date(iso));
export const stamp = (iso: string) => `${day(iso)}, ${time(iso)}`;
export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
