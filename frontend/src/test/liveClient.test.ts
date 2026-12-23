// Use fake HTTP responses to test the production adapter, not the in-memory fixture client. No upstream network is needed.

import { describe, expect, it, vi } from 'vitest';
import { LiveReconciliationClient } from '../data/liveClient';
describe('production client safety',()=>{
 it('rejects disconnected requests instead of inventing records',async()=>{
   const req=vi.fn(async()=>{throw new Error('offline')}) as unknown as typeof fetch;
   const c=new LiveReconciliationClient('http://127.0.0.1:8765/api/v1',req);
   await expect(c.proposals()).rejects.toThrow('Could not reach');
   await expect(c.facilities()).rejects.toThrow('Could not reach');
   await expect(c.decide({proposalId:'test',revision:1,decision:'approved'})).rejects.toThrow('Could not reach');
 });
 it('binds native browser fetch to its global receiver',async()=>{
   vi.stubGlobal('fetch',function(this:unknown){if(this!==globalThis)throw new Error('Illegal invocation');return Promise.resolve(new Response(JSON.stringify({data:[],pagination:{page:1,page_size:100,total:0}}),{status:200}))});
   try { expect((await new LiveReconciliationClient().proposals()).data).toEqual([]); } finally { vi.unstubAllGlobals(); }
 });
 it('rejects remote destinations',()=>expect(()=>new LiveReconciliationClient('https://example.test/api/v1')).toThrow('local'));
 it('reads only returned records and refuses stale approval',async()=>{
   const req=vi.fn(async()=>new Response(JSON.stringify({revision_number:2,revision_id:'r2'}),{status:200})) as unknown as typeof fetch;
   const c=new LiveReconciliationClient('http://127.0.0.1:8765/api/v1',req);
   await expect(c.decide({proposalId:'p',revision:1,revisionId:'r1',decision:'approved'})).rejects.toThrow('no longer current');
   expect(req).toHaveBeenCalledTimes(1);
 });
});

// These checks protect historical navigation and the distinction between a review decision and verified remote execution.
describe('production client execution and exact revision',()=>{
  const at='2026-01-01T00:00:00Z';
  function response(value:unknown){return new Response(JSON.stringify(value),{status:200})}
  function detail(revisionId='r1',revision=1,decision='pending',execution='not_started'){
    return {id:'p',revision_id:revisionId,revision_number:revision,operator_id:'op',facility_id:'f',run_id:'run',rule_version_id:'rules',classification:'correction',eligibility:'eligible',confidence:{identity:1,ownership:1,change:1,explanation:'Observed match'},summary:'Correct name',decision_state:decision,execution_state:execution,created_at:at,source_record:null,account_records:[],candidates:[],evidence:[],operations:[],editable_fields:[],blocked_reasons:[],ai_analysis_id:null,decision_id:decision==='approved'?'d':null};
  }
  it('loads the exact historical decided revision rather than the latest one',async()=>{
    const req=vi.fn(async(url:string)=>url.includes('/runs?')?response({data:[],pagination:{page:1,page_size:100,total:0}}):response(detail('r1',1,'rejected'))) as unknown as typeof fetch;
    const c=new LiveReconciliationClient('http://127.0.0.1:8765/api/v1',req);
    const p=(await c.proposal('p','r1')).data;
    expect(req).toHaveBeenCalledWith('http://127.0.0.1:8765/api/v1/proposals/p?revision_id=r1',expect.anything());
    expect(p.decision.state).toBe('rejected');
    expect(p.revisionId).toBe('r1');
  });
  it.each(['applied','recovery_needed'])('only displays verified after the server reports applied, outcome %s',async(status)=>{
    let approved=false;
    const request=vi.fn(async(url:string,opts?:RequestInit)=>{
      if(url.endsWith('/decisions')){
        expect(JSON.parse(String(opts?.body))).toEqual({revision_id:'r1',decision:'approve',rationale:null});
        approved=true;return response({id:'d',revision_id:'r1',decision:'approve',execution_state:status});
      }
      if(url.endsWith('/executions/d'))return response({decision_id:'d',revision_id:'r1',status,steps:[{id:'s',kind:'patch',status:status==='applied'?'verified':'unknown',remote_account_id:'account'}],error:null,updated_at:at});
      if(url.includes('/runs?'))return response({data:[],pagination:{page:1,page_size:100,total:0}});
      return response(detail('r1',1,approved?'approved':'pending',approved?status:'not_started'));
    }) as unknown as typeof fetch;
    const c=new LiveReconciliationClient('http://127.0.0.1:8765/api/v1',request);
    const p=await c.decide({proposalId:'p',revision:1,revisionId:'r1',decision:'approved'});
    expect(p.decision.state).toBe('approved');
    expect(p.execution.state).toBe(status==='applied'?'verified':'recovery_needed');
    expect(p.execution.verifiedRecordId).toBe(status==='applied'?'account':undefined);
  });
});
