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
