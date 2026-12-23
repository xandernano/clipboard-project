"""Explicit revision decisions and reviewer edits; this module makes no remote requests."""
from dataclasses import replace
from .queries import active_revisions, REVISION_SELECT, get_proposal
from .reconciliation import now,uid,js,loads,digest,audit
from .crm_reader import parse_account,AccountMapping
from .scraper import Location
from .policy import facility_plan, protected, crm_care
from .matching import street, norm


MANUAL_FIELDS = ('name', 'address', 'city', 'state', 'postal_code', 'care_offerings', 'parent_id', 'status', 'note', 'successor_id', 'duplicate_id')
MANUAL_STATUSES = ('Active', 'Inactive', 'Needs Review')


def _text(value):
    if isinstance(value, (list, tuple)):
        return ', '.join(str(x).strip() for x in value if str(x).strip())
    return '' if value is None else str(value)


def _care(value):
    if isinstance(value, (list, tuple)):
        parts = [str(x).strip() for x in value if str(x).strip()]
    elif isinstance(value, str):
        parts = [x.strip() for x in value.split(',') if x.strip()]
    else:
        parts = []
    return parts[:1]


def _run_accounts(conn, run_id):
    return [loads(x[0]) for x in conn.execute('SELECT canonical_json FROM crm_snapshots WHERE run_id=?', (run_id,))]


def _operator_parent(conn, row, existing, accounts):
    parent = next((x['fields'].get('parent_id') for x in existing if x['fields'].get('parent_id')), None)
    if parent:
        return parent
    op = conn.execute('SELECT name FROM operators WHERE id=?', (row['operator_id'],)).fetchone()[0]
    candidates = [a['id'] for a in accounts if norm(a.get('name')).removesuffix(' parent account') == norm(op) and any(x.get('parent_id') == a['id'] for x in accounts)]
    return candidates[0] if len(candidates) == 1 else None


def manual_draft(conn, row):
    """The raw CRM values a reviewer can edit for this revision."""
    ev = loads(row['evidence_json'])
    ops = loads(row['operation_json'])
    prior = loads(row['preconditions_json'])
    source = ev.get('source_record') or {}
    accounts = _run_accounts(conn, row['run_id'])
    by_id = {a['id']: a for a in accounts}
    for a in ev.get('accounts') or []:
        by_id.setdefault(a['id'], a)
    accounts = list(by_id.values())
    parents = {a.get('parent_id') for a in accounts if a.get('parent_id')}
    action = 'update'
    account_id = None
    fields = {}
    if ops and ops[0]['kind'] == 'create':
        action = 'transition' if row['classification'] == 'protected_transition' else 'create'
        if action == 'transition' and len(ops) > 1:
            account_id = ops[1].get('account_id')
        base = dict(ops[0]['fields'])
    elif ops and ops[0]['kind'] == 'patch':
        account_id = ops[0].get('account_id')
        current_account = by_id.get(account_id) or prior.get(account_id) or {}
        base = {k: current_account.get(k) for k in MANUAL_FIELDS}
        base.update(ops[0]['fields'])
    else:
        account_id = next(iter(prior), None) or (ev.get('accounts') or [{}])[0].get('id')
        current_account = by_id.get(account_id) or {}
        if source and (row['classification'] == 'create' or not account_id):
            action = 'create'
            base = {
                'name': source.get('name'), 'address': source.get('address'), 'city': source.get('city'), 'state': source.get('state'),
                'postal_code': source.get('postal_code'), 'care_offerings': [crm_care(x) for x in (source.get('care_offerings') or [])[:1]],
                'parent_id': _operator_parent(conn, row, ops, accounts), 'status': 'Active',
            }
            account_id = None if action == 'create' else account_id
        else:
            base = {k: current_account.get(k) for k in MANUAL_FIELDS}
            if source and row['classification'] == 'ambiguous':
                for k in ('name', 'address', 'city', 'state', 'postal_code'):
                    if source.get(k):
                        base[k] = source[k]
                if source.get('care_offerings'):
                    base['care_offerings'] = [crm_care(source['care_offerings'][0])]
                parent = _operator_parent(conn, row, ops, accounts)
                if parent:
                    base['parent_id'] = parent
    for k in MANUAL_FIELDS:
        fields[k] = _text(base.get(k))
    if action == 'transition':
        fields['successor_id'] = ''
    statuses = list(MANUAL_STATUSES)
    for a in accounts:
        status = a.get('status')
        if status and status not in statuses:
            statuses.append(status)
    catalog = []
    for a in sorted(accounts, key=lambda x: (0 if x['id'] in parents else 1, (x.get('name') or '').casefold())):
        parsed = None
        try:
            parsed = parse_account(a, AccountMapping())
        except Exception:
            parsed = None
        catalog.append({
            'id': a['id'], 'name': a.get('name') or a['id'], 'parent_id': a.get('parent_id') or '',
            'parent_name': a.get('parent_name') or '', 'is_parent': a['id'] in parents,
            'protected': bool(parsed and protected(parsed) is True),
            'fields': {k: _text(a.get(k)) for k in MANUAL_FIELDS},
        })
    return {'action': action, 'account_id': account_id or '', 'fields': fields, 'accounts': catalog, 'statuses': statuses}


def _manual_value(field, value):
    if field == 'care_offerings':
        parts = _care(value)
        if not parts:
            raise ReviewError('Enter the care offered.')
        return parts
    if value is None:
        value = ''
    if not isinstance(value, str):
        raise ReviewError('Each field must be text.')
    value = value.strip()
    if field in ('name', 'address', 'city', 'state', 'postal_code', 'status') and not value:
        label = {'name': 'name', 'address': 'address', 'city': 'city', 'state': 'state', 'postal_code': 'ZIP code', 'status': 'status'}[field]
        raise ReviewError(f'Enter a {label}.')
    if field == 'postal_code' and value and not (len(value) == 5 and value.isdigit()):
        raise ReviewError('Use a five-digit ZIP code.')
    if field == 'state' and value and (len(value) != 2 or not value.isalpha()):
        raise ReviewError('Use a two-letter state.')
    if field == 'state':
        value = value.upper()
    if field in ('parent_id', 'successor_id', 'duplicate_id', 'note') and not value:
        return ''
    return value


def _same(field, left, right):
    if field == 'care_offerings':
        return _care(left) == _care(right)
    return _text(left).strip() == _text(right).strip()


def manual_operations(conn, row, manual):
    if not isinstance(manual, dict):
        raise ReviewError('The edited fields could not be read.')
    action = manual.get('action')
    if action not in ('update', 'create', 'transition'):
        raise ReviewError('Choose what this change should do.')
    incoming = manual.get('fields') or {}
    if not isinstance(incoming, dict) or set(incoming) - set(MANUAL_FIELDS):
        raise ReviewError('One of those fields cannot be edited.')
    ev = loads(row['evidence_json'])
    accounts = _run_accounts(conn, row['run_id'])
    by_id = {a['id']: a for a in accounts}
    for a in ev.get('accounts') or []:
        by_id.setdefault(a['id'], a)
    parsed = {}
    for aid, raw in by_id.items():
        try:
            parsed[aid] = parse_account(raw, AccountMapping())
        except Exception:
            continue
    account_id = (manual.get('account_id') or '').strip() or None
    values = {}
    for field in MANUAL_FIELDS:
        raw = incoming.get(field, '')
        if field == 'postal_code' and isinstance(raw, str) and account_id and account_id in by_id and raw.strip() == _text(by_id[account_id].get('postal_code')).strip():
            values[field] = raw.strip()
            continue
        if field in ('name', 'address', 'city', 'state', 'postal_code', 'status') and isinstance(raw, str) and not raw.strip() and action == 'update' and account_id in by_id and not _text(by_id[account_id].get(field)).strip():
            values[field] = ''
            continue
        values[field] = _manual_value(field, raw)
    statuses = set(MANUAL_STATUSES) | {a.get('status') for a in by_id.values() if a.get('status')}
    if values['status'] and values['status'] not in statuses:
        raise ReviewError('Choose Active, Inactive, or Needs Review for the status.')
    parent = values['parent_id']
    if parent and parent not in by_id:
        raise ReviewError('Choose a parent company that exists in the CRM.')

    def linked(field):
        target = values[field]
        if not target:
            return ''
        if target not in by_id:
            raise ReviewError('Choose an account that exists in the CRM for the linked account.')
        if account_id and target == account_id:
            raise ReviewError('An account cannot be linked to itself.')
        return target

    def write_fields(include_links=True):
        out = {}
        for field in MANUAL_FIELDS:
            if not include_links and field in ('successor_id', 'duplicate_id'):
                continue
            value = values[field]
            if field in ('parent_id', 'successor_id', 'duplicate_id') and not value:
                if action == 'create' and field == 'parent_id':
                    raise ReviewError('Choose a parent company for the new account.')
                out[field] = None
            else:
                out[field] = value
        if out.get('parent_id') and account_id and out['parent_id'] == account_id:
            raise ReviewError('An account cannot be its own parent.')
        return out

    def collision(fields, ignore=None):
        for a in parsed.values():
            if a.id == ignore:
                continue
            if not a.successor_id and not a.duplicate_id and (a.status or '').lower() != 'inactive' and street(a.address) == street(fields.get('address')) and norm(a.city) == norm(fields.get('city')) and norm(a.state) == norm(fields.get('state')):
                return a
        return None

    expected = {}
    if action == 'create':
        fields = write_fields(include_links=False)
        if not fields.get('parent_id'):
            raise ReviewError('Choose a parent company for the new account.')
        if collision(fields):
            raise ReviewError('An existing current account already matches this address. Update that account instead.')
        fields = {k: v for k, v in fields.items() if v not in ('', None)}
        return 'create', 'eligible', [{'kind': 'create', 'fields': fields}], {fields['parent_id']: _stable(parsed[fields['parent_id']])} if fields['parent_id'] in parsed else {}
    if not account_id or account_id not in parsed:
        raise ReviewError('Choose the CRM account this change should update.')
    account = parsed[account_id]
    if action == 'transition':
        if protected(account) is not True:
            raise ReviewError('This account has no protected billing history. Update the existing account instead.')
        fields = write_fields(include_links=False)
        if not fields.get('parent_id'):
            raise ReviewError('Choose a parent company for the new account.')
        if collision(fields, ignore=account.id):
            raise ReviewError('An existing current account already matches this address. Update that account instead.')
        fields = {k: v for k, v in fields.items() if v not in ('', None)}
        expected[account.id] = _stable(account)
        if fields['parent_id'] in parsed:
            expected[fields['parent_id']] = _stable(parsed[fields['parent_id']])
        return 'protected_transition', 'eligible', [
            {'kind': 'create', 'fields': fields},
            {'kind': 'patch', 'account_id': account.id, 'fields': {'successor_id': '$created_account_id'}},
        ], expected
    linked('successor_id')
    linked('duplicate_id')
    desired = write_fields()
    changes = {}
    current_fields = _stable(account)
    for field, value in desired.items():
        before = current_fields.get(field)
        if field in ('parent_id', 'successor_id', 'duplicate_id', 'note') and value in ('', None) and not before:
            continue
        if not _same(field, before, value):
            changes[field] = value if value != '' or field != 'note' else ''
            if field in ('parent_id', 'successor_id', 'duplicate_id') and value == '':
                changes[field] = None
    if not changes:
        raise ReviewError('No change remains. Reject the original proposal instead.')
    if 'parent_id' in changes and not changes['parent_id']:
        raise ReviewError('Choose a parent company.')
    if 'parent_id' in changes and changes['parent_id'] and protected(account) is not False:
        raise ReviewError('This account has billing history, so its parent cannot be changed directly. Keep the old account and open a new one instead.')
    if 'duplicate_id' in changes and changes['duplicate_id'] and protected(account) is not False:
        raise ReviewError('This account has billing history, so it cannot be marked as a duplicate.')
    expected[account.id] = current_fields
    for field in ('parent_id', 'successor_id', 'duplicate_id'):
        target = changes.get(field)
        if target and target in parsed:
            expected[target] = _stable(parsed[target])
    if 'duplicate_id' in changes and changes.get('duplicate_id'):
        classification = 'duplicate'
    elif 'parent_id' in changes:
        classification = 'reparent'
    elif row['classification'] == 'absence':
        classification = 'absence'
    else:
        classification = 'correction'
    return classification, 'eligible', [{'kind': 'patch', 'account_id': account.id, 'fields': changes}], expected


def _stable(account):
    from .reconciliation import stable_account
    return stable_account(account)


def revise_manual(conn, pid, expected_revision_id, manual, rationale):
    rationale = (rationale or '').strip() or 'Entered manually during review.'
    conn.execute('BEGIN IMMEDIATE')
    try:
        row = current(conn, expected_revision_id)
        if row['proposal_id'] != pid:
            raise ReviewError('Revision does not belong to proposal.')
        classification, eligibility, operations, expected = manual_operations(conn, row, manual)
        ev = loads(row['evidence_json'])
        fingerprint = digest([pid, eligibility, operations, expected, ev.get('source_record'), 'manual'])
        if conn.execute('SELECT 1 FROM proposal_revisions WHERE fingerprint=?', (fingerprint,)).fetchone():
            raise ReviewError('This exact revision already exists.')
        rid = uid(); ts = now()
        ev.setdefault('evidence', []).append({'id': 'review-' + rid, 'source_kind': 'reviewer', 'observed_at': ts, 'label': 'Reviewer correction', 'reference': None, 'details': {'manual': manual, 'rationale': rationale}})
        confidence = loads(row['confidence_json'])
        confidence['explanation'] = 'A reviewer entered these fields manually.'
        reason = 'A reviewer entered these fields manually.'
        conn.execute('INSERT INTO proposal_revisions VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', (rid, pid, row['id'], row['run_id'], row['rule_version_id'], row['revision_number'] + 1, fingerprint, classification, eligibility, js(confidence), js(ev), js(operations), js(expected), reason, ts))
        for run in conn.execute("SELECT id,metrics_json FROM runs WHERE operator_id=? AND status='completed'", (row['operator_id'],)).fetchall():
            m = loads(run['metrics_json'])
            if expected_revision_id in m.get('active_revision_ids', []):
                m['active_revision_ids'] = [rid if x == expected_revision_id else x for x in m['active_revision_ids']]
                conn.execute('UPDATE runs SET metrics_json=? WHERE id=?', (js(m), run['id']))
        audit(conn, 'proposal_revised', row['operator_id'], row['run_id'], {'rationale': rationale}, rid)
        conn.commit()
        return get_proposal(conn, pid, rid)
    except Exception:
        conn.rollback()
        raise



REVERT_NOTE = 'Created in error. This approval was reverted.'


def revert_approval(conn, pid, expected_revision_id, writer=None, rationale=None):
    """Undo an approval or a rejection and reopen the proposal so it can be edited again."""
    conn.execute('BEGIN IMMEDIATE')
    try:
        row = conn.execute(REVISION_SELECT + ' WHERE v.id=?', (expected_revision_id,)).fetchone()
        if not row or row['proposal_id'] != pid:
            raise ReviewError('Revision does not belong to proposal.')
        latest = conn.execute('SELECT id FROM proposal_revisions WHERE proposal_id=? ORDER BY revision_number DESC LIMIT 1', (pid,)).fetchone()
        if expected_revision_id not in active_revisions(conn, row['operator_id']) and (not latest or latest['id'] != expected_revision_id):
            raise ReviewError('This proposal is out of date. Refresh the review queue and try again.')
        decision = conn.execute('SELECT * FROM decisions WHERE revision_id=?', (expected_revision_id,)).fetchone()
        if not decision or decision['decision'] not in ('approve', 'reject'):
            raise ReviewError('Only an approved or rejected proposal can be reverted.')
        rejected = decision['decision'] == 'reject'
        rationale = (rationale or '').strip() or ('Rejection reverted.' if rejected else 'Approval reverted.')
        if conn.execute('SELECT 1 FROM execution_locks WHERE decision_id=?', (decision['id'],)).fetchone():
            raise ReviewError('This approval is still being sent. Wait until it finishes before reverting it.')
        attempt = conn.execute('SELECT * FROM execution_attempts WHERE decision_id=? ORDER BY attempt_number DESC LIMIT 1', (decision['id'],)).fetchone()
        steps = conn.execute('SELECT * FROM execution_steps WHERE decision_id=? ORDER BY ordinal', (decision['id'],)).fetchall()
        written = [s for s in steps if s['status'] in ('verified', 'remote_recorded', 'unknown', 'intent_recorded')]
        if written and writer is None:
            raise ReviewError('CRM changes are disabled, so this approval cannot be reverted in the CRM.')
        ops = loads(row['operation_json'])
        restored = []
        if written:
            from .execution import verify_fields
            fresh = {a.id: a for a in writer.all_accounts()}
            created = next((s['remote_account_id'] for s in written if s['operation_kind'] == 'create' and s['remote_account_id']), None)
            for step in reversed(written):
                intended = loads(step['intended_json'])
                before = loads(step['before_json']) if step['before_json'] else {}
                if step['operation_kind'] == 'create':
                    account_id = step['remote_account_id']
                    if not account_id or account_id not in fresh:
                        raise ReviewError('The created CRM account could not be found, so this approval was not reverted.')
                    current_account = fresh[account_id]
                    note = current_account.note or ''
                    restore = {'status': 'Inactive', 'note': (note + '\n' if note else '') + REVERT_NOTE}
                    writer.patch(account_id, restore)
                    proof = writer.account(account_id)
                    if (proof.status or '') != 'Inactive':
                        raise ReviewError('The created CRM account could not be marked inactive.')
                    restored.append({'account_id': account_id, 'fields': restore})
                    fresh[account_id] = proof
                else:
                    account_id = step['remote_account_id']
                    if not account_id or account_id not in fresh:
                        raise ReviewError('The CRM account could not be found, so this approval was not reverted.')
                    current_account = fresh[account_id]
                    intended_now = {k: created if v == '$created_account_id' else v for k, v in intended.items()}
                    if not verify_fields(current_account, intended_now):
                        raise ReviewError('The CRM account changed after this approval, so it was not reverted.')
                    restore = {}
                    for field in intended_now:
                        restore[field] = before.get(field) if before else None
                    writer.patch(account_id, restore)
                    proof = writer.account(account_id)
                    if not verify_fields(proof, restore):
                        raise ReviewError('The previous CRM values could not be restored.')
                    restored.append({'account_id': account_id, 'fields': restore})
                    fresh[account_id] = proof
            expected = {}
            for account_id in loads(row['preconditions_json']):
                if account_id in fresh:
                    expected[account_id] = _stable(fresh[account_id])
            for op in ops:
                if op.get('account_id') and op['account_id'] in fresh:
                    expected[op['account_id']] = _stable(fresh[op['account_id']])
        else:
            expected = loads(row['preconditions_json'])
        ev = loads(row['evidence_json'])
        rid = uid(); ts = now()
        label = 'Rejection reverted' if rejected else 'Approval reverted'
        ev.setdefault('evidence', []).append({'id': 'revert-' + rid, 'source_kind': 'reviewer', 'observed_at': ts, 'label': label, 'reference': None, 'details': {'reverted_revision_id': expected_revision_id, 'decision_id': decision['id'], 'decision': decision['decision'], 'restored': restored, 'rationale': rationale}})
        confidence = loads(row['confidence_json'])
        reason = 'This rejection was cancelled. Edit the fields and decide again.' if rejected else 'This approval was reverted. Edit the fields and decide again.'
        confidence['explanation'] = reason
        fingerprint = digest([pid, row['eligibility'], ops, expected, 'reopened', rid])
        latest_number = conn.execute('SELECT MAX(revision_number) FROM proposal_revisions WHERE proposal_id=?', (pid,)).fetchone()[0]
        conn.execute('INSERT INTO proposal_revisions VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', (rid, pid, row['id'], row['run_id'], row['rule_version_id'], latest_number + 1, fingerprint, row['classification'], row['eligibility'], js(confidence), js(ev), js(ops), js(expected), reason, ts))
        placed = False
        completed = conn.execute("SELECT id,metrics_json FROM runs WHERE operator_id=? AND status='completed' ORDER BY created_at,id", (row['operator_id'],)).fetchall()
        for run in completed:
            m = loads(run['metrics_json'])
            if expected_revision_id in m.get('active_revision_ids', []):
                m['active_revision_ids'] = [rid if x == expected_revision_id else x for x in m['active_revision_ids']]
                conn.execute('UPDATE runs SET metrics_json=? WHERE id=?', (js(m), run['id']))
                placed = True
        if not placed and completed:
            latest_run = completed[-1]
            m = loads(latest_run['metrics_json'])
            m['active_revision_ids'] = [*m.get('active_revision_ids', []), rid]
            conn.execute('UPDATE runs SET metrics_json=? WHERE id=?', (js(m), latest_run['id']))
        audit(conn, 'proposal_reverted', row['operator_id'], row['run_id'], {'rationale': rationale, 'reverted_decision_id': decision['id'], 'decision': decision['decision'], 'restored': restored}, rid, decision['id'])
        conn.commit()
        return get_proposal(conn, pid, rid)
    except Exception:
        conn.rollback()
        raise


class ReviewError(ValueError): pass


def current(conn,revision_id):
    # Approval refers to the exact visible revision, not simply the facility ID. Old evidence cannot authorize a new change.
    row=conn.execute(REVISION_SELECT+' WHERE v.id=?',(revision_id,)).fetchone()
    if not row or revision_id not in active_revisions(conn,row['operator_id']):
        raise ReviewError('This proposal is out of date. Refresh the review queue and try again.')
    # Even a previously complete proposal is blocked if the latest run could not establish reliable coverage.
    latest=conn.execute('SELECT status,coverage_state FROM runs WHERE operator_id=? ORDER BY created_at DESC LIMIT 1',(row['operator_id'],)).fetchone()
    if not latest or latest['status']!='completed' or latest['coverage_state']!='complete':
        raise ReviewError('Latest ingestion is not complete. Run reconciliation again.')
    if conn.execute('SELECT 1 FROM decisions WHERE revision_id=?',(revision_id,)).fetchone():
        raise ReviewError('This revision has already been decided.')
    return row


def decide(conn,revision_id,decision,rationale=None,*,write_available=False):
    # This transaction records the reviewer decision and feedback together. No CRM call occurs in this module.
    if decision not in ('approve','reject'): raise ReviewError('Invalid decision.')
    conn.execute('BEGIN IMMEDIATE')
    try:
        row=current(conn,revision_id)
        # Rejecting needs no writer. Approving requires both a writable environment and an eligible nonempty plan.
        if decision=='approve':
            if not write_available: raise ReviewError('CRM changes are disabled. No approval was recorded.')
            if row['eligibility']!='eligible' or not loads(row['operation_json']):
                raise ReviewError('This revision must be corrected before approval.')
        did=uid();ts=now()
        conn.execute('INSERT INTO decisions VALUES (?,?,?,?,?,?,?)',(did,revision_id,decision,'local-reviewer',None,rationale,ts))
        conn.execute('INSERT INTO feedback VALUES (?,?,?,?,?,?)',(uid(),revision_id,did,'review_outcome',js({'decision':decision,'rationale':rationale}),ts))
        audit(conn,'review_'+decision,row['operator_id'],row['run_id'],{'rationale':rationale},revision_id,did)
        conn.commit()
        return {'id':did,'revision_id':revision_id,'decision':decision,'decided_at':ts,'execution_state':'not_started'}
    except Exception:
        conn.rollback();raise


def revise(conn,pid,expected_revision_id,alternative_account_id,field_edits,rationale,evidence_ids):
    # A manual edit is a new evidence-backed revision; require a reason so future reviewers can understand it.
    if not rationale or not rationale.strip(): raise ReviewError('Explain your proposed correction.')
    conn.execute('BEGIN IMMEDIATE')
    try:
        row=current(conn,expected_revision_id)
        if row['proposal_id']!=pid:raise ReviewError('Revision does not belong to proposal.')
        ev=loads(row['evidence_json']); existing=loads(row['operation_json']); prior=loads(row['preconditions_json'])
        if row['classification'] in ('duplicate','absence') or not ev['source_record']:
            raise ReviewError('This classification cannot be changed through field editing.')
        if not set(evidence_ids).issubset({x['id'] for x in ev['evidence']}):raise ReviewError('Unknown evidence reference.')
        # Only facility-facing fields are editable. Billing fields, parent links and system IDs cannot be overridden here.
        allowed={'name','address','city','state','postal_code','care_offerings'}
        edits={}
        for item in field_edits:
            k,v=item['field'],item['value']
            if k not in allowed or k in edits:raise ReviewError('Invalid or repeated editable field.')
            if k=='care_offerings':
                if not isinstance(v,list) or not v or not all(isinstance(x,str) and x.strip() for x in v):raise ReviewError('Care offerings must be a list of values.')
            elif not isinstance(v,str) or not v.strip():raise ReviewError('Field must contain text.')
            if k=='postal_code' and not (len(v)==5 and v.isdigit()):raise ReviewError('Use a five-digit ZIP code.')
            if k=='state' and (len(v)!=2 or not v.isalpha()):raise ReviewError('Use a two-letter state.')
            edits[k]=v
        source={**ev['source_record'],**edits}
        loc=Location(next((x['reference'] for x in ev['evidence'] if x['source_kind']=='website'),'review'),**source)
        # An alternative must come from the observed evidence; do not accept an arbitrary CRM ID from the browser.
        selected=alternative_account_id or (next(iter(prior)) if prior and row['classification']!='ambiguous' else None)
        if row['classification']=='ambiguous' and not selected:raise ReviewError('Select an alternative CRM account.')
        account=None
        if selected:
            raw=next((a for a in ev['accounts'] if a['id']==selected),None)
            if not raw:raise ReviewError('Selected account is not part of the observed evidence.')
            account=parse_account(raw,AccountMapping())
            if account.successor_id or account.duplicate_id or (account.status or '').casefold()=='inactive':raise ReviewError('Historical or inactive account cannot be selected.')
        parent=next((x['fields'].get('parent_id') for x in existing if x['fields'].get('parent_id')),None)
        # When an earlier plan did not specify a parent, identify it from the original run snapshots.
        if not parent:
            op=conn.execute('SELECT name FROM operators WHERE id=?',(row['operator_id'],)).fetchone()[0]
            from .matching import norm
            matches=[loads(x[0]) for x in conn.execute('SELECT canonical_json FROM crm_snapshots WHERE run_id=?',(row['run_id'],))]
            candidates=[a['id'] for a in matches if norm(a['name']).removesuffix(' parent account')==norm(op) and any(x.get('parent_id')==a['id'] for x in matches)]
            if len(candidates)!=1:raise ReviewError('Parent identity unavailable.')
            parent=candidates[0]
        # Reapply the same policy after manual edits, particularly the CHOW gate. A reviewer cannot bypass it by editing fields.
        plan=facility_plan(loc,account,parent)
        if not plan:raise ReviewError('No change remains. Reject the original proposal instead.')
        from .reconciliation import stable_account
        expected={account.id:stable_account(account)} if account else {}
        # Persist a new immutable revision instead of altering the prior proposal or its evidence.
        fingerprint=digest([pid,plan.eligibility,plan.operations,expected,source])
        if conn.execute('SELECT 1 FROM proposal_revisions WHERE fingerprint=?',(fingerprint,)).fetchone():raise ReviewError('This exact revision already exists.')
        rid=uid();ts=now()
        ev['evidence'].append({'id':'review-'+rid,'source_kind':'reviewer','observed_at':ts,'label':'Reviewer correction','reference':None,'details':{'fields':edits,'alternative_account_id':alternative_account_id,'rationale':rationale,'evidence_ids':evidence_ids}})
        confidence=loads(row['confidence_json']);confidence['explanation']='A reviewer corrected this proposal, and it was checked again.'
        conn.execute('INSERT INTO proposal_revisions VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',(rid,pid,row['id'],row['run_id'],row['rule_version_id'],row['revision_number']+1,fingerprint,plan.classification,plan.eligibility,js(confidence),js(ev),js(plan.operations),js(expected),plan.reason,ts))
        # Replace the active revision wherever a run refers to it.
        for run in conn.execute("SELECT id,metrics_json FROM runs WHERE operator_id=? AND status='completed'",(row['operator_id'],)).fetchall():
            m=loads(run['metrics_json'])
            if expected_revision_id in m.get('active_revision_ids',[]):
                m['active_revision_ids']=[rid if x==expected_revision_id else x for x in m['active_revision_ids']]
                conn.execute('UPDATE runs SET metrics_json=? WHERE id=?',(js(m),run['id']))
        audit(conn,'proposal_revised',row['operator_id'],row['run_id'],{'rationale':rationale},rid)
        conn.commit()
        return get_proposal(conn,pid,rid)
    except Exception:
        conn.rollback();raise
