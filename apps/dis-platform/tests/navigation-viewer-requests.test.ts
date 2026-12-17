import {test} from 'node:test';
import assert from 'node:assert/strict';
import {NavigationRequestFence,loadNavigationPage,replaceNavigationPage,viewerHeader,watchNavigationWindow} from '../lib/navigation-viewer-requests';
import {parseNavigationCursor,type NavigationDashboard} from '../lib/navigation-episodes';

const empty: NavigationDashboard = {identity:'authenticated',partners:[],episodes:[],nextCursor:null};
function deferred<T>() {
  let resolve!: (value:T)=>void;
  const promise = new Promise<T>(done => {resolve=done;});
  return {promise,resolve};
}

test('a later denial hides the old case immediately and an older success cannot restore it', async()=>{
  const fence = new NavigationRequestFence();
  const first = deferred<NavigationDashboard>();
  let page: NavigationDashboard | null = empty;
  const display = (value: NavigationDashboard | null) => {page=value;};
  const status = () => {};
  const original = replaceNavigationPage(fence,()=>first.promise,display,status);
  assert.equal(page,null);
  const recheck = await replaceNavigationPage(fence,()=>Promise.reject(Error('403')),display,status);
  assert.equal(recheck,false);
  first.resolve(empty);
  assert.equal(await original,false);
  assert.equal(page,null);
});

test('switching account or leaving a tab invalidates both deferred read and write signals',async()=>{
  const reads=new NavigationRequestFence(), writes=new NavigationRequestFence();
  const oldRead=reads.start(), oldWrite=writes.start();
  reads.clear();writes.clear();
  const current=reads.start();
  assert.equal(oldRead.aborted,true);assert.equal(oldWrite.aborted,true);
  assert.equal(reads.accepts(oldRead),false);assert.equal(writes.accepts(oldWrite),false);
  assert.equal(reads.accepts(current),true);
});

test('private reads require a successful response bound to the exact current viewer',async()=>{
  const signal=new AbortController().signal;
  for(const [code,returned] of [[401,'actor-a'],[403,'actor-a'],[200,'actor-b'],[200,'']] as const) {
    const request:typeof fetch=async()=>Response.json(empty,{status:code,headers:{[viewerHeader]:returned}});
    await assert.rejects(loadNavigationPage('actor-a',null,signal,request),/access could not be confirmed/);
  }
  const next='2026-12-17T10:00:01.000101Z|d92751cc-7aa3-4e55-94f8-97862378cbee';
  const request:typeof fetch=async(input,init)=>{
    assert.equal(new URL(String(input),'https://example.invalid').searchParams.get('cursor'),next);
    assert.equal(new Headers(init?.headers).get(viewerHeader),'actor-a');
    assert.equal(init?.cache,'no-store'); return Response.json(empty,{headers:{[viewerHeader]:'actor-a'}});
  };
  assert.deepEqual(await loadNavigationPage('actor-a',next,signal,request),empty);
  assert.deepEqual(parseNavigationCursor(next),next.split('|'));
  assert.throws(()=>parseNavigationCursor(next.replace('12-17','02-30')));
  assert.throws(()=>parseNavigationCursor('malformed'));
});


test('background, visibility, focus and history restoration clear before an authorized refresh, and cleanup removes listeners',()=>{
 const win=new EventTarget(), doc=Object.assign(new EventTarget(),{visibilityState:'visible' as DocumentVisibilityState,hasFocus:()=>true});
 const calls:string[]=[];
 const stop=watchNavigationWindow(()=>calls.push('cleared'),()=>calls.push('recheck'),win,doc);
 win.dispatchEvent(new Event('blur'));win.dispatchEvent(new Event('pagehide'));
 doc.visibilityState='hidden';doc.dispatchEvent(new Event('visibilitychange'));
 assert.deepEqual(calls,['cleared','cleared','cleared']);
 doc.visibilityState='visible';doc.dispatchEvent(new Event('visibilitychange'));win.dispatchEvent(new Event('focus'));win.dispatchEvent(new Event('pageshow'));
 assert.deepEqual(calls.slice(3),['cleared','recheck','cleared','recheck','cleared','recheck']);
 stop();win.dispatchEvent(new Event('focus'));doc.dispatchEvent(new Event('visibilitychange'));
 assert.equal(calls.length,9);
});
