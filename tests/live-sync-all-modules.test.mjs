import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createLiveSync,syncFilter,MEDIA_SYNC_SCOPE} from '../public/live-sync.js';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const sql=read('sql/20261211_realtime_live_invalidation.sql');
const planner=read('public/app.js');
const media=read('public/media-hub.js');
const petty=read('public/petty-cash.js');

const UUID='458e0cd4-425a-4884-892f-d3697f9afdb9';
const OTHER='b62b7be1-c2a8-4610-94f0-794f373ae3b3';
function harness(module='planner'){
 const socketInstances=[],timeouts=new Map(),intervals=new Map();
 let id=0,workspace=UUID,blocked=false,refreshes=0,refreshGate=null;
 const schedule=(callbacks,fn)=>{const ref=++id;callbacks.set(ref,fn);return ref;};
 class FakeSocket{
  constructor(url){this.url=url;this.readyState=0;this.frames=[];socketInstances.push(this);}
  open(){this.readyState=1;this.onopen?.();}
  send(data){this.frames.push(JSON.parse(data));}
  push(event,payload,topic){
   this.onmessage?.({data:JSON.stringify({topic:topic||this.frames.find(f=>f.event==='phx_join')?.topic,event,payload})});
  }
  close(){this.readyState=3;this.onclose?.();}
 }
 const docEvents={},windowEvents={};
 const doc={visibilityState:'visible',addEventListener:(type,cb)=>docEvents[type]=cb,
  removeEventListener:type=>delete docEvents[type]};
 const win={__WORKFLOW_CONFIG__:{supabaseUrl:'https://sample.supabase.co',supabaseAnonKey:'publishable-test'},
  addEventListener:(type,cb)=>windowEvents[type]=cb,
  removeEventListener:type=>delete windowEvents[type]};
 const store={connected:true,user:{id:'user'},
  session:{access_token:'fake-jwt',expires_at:Date.now()/1000+3600},
  ensureToken:async()=>{},
  rest:async()=>[{revision:1}]};
 const sync=createLiveSync({store,module,workspaceId:()=>workspace,
  blocked:()=>blocked,refresh:async()=>{
   refreshes++;if(refreshGate)await refreshGate.promise;
  },
  Socket:FakeSocket,doc,win,pollMs:60000,
  setTimeoutFn:fn=>schedule(timeouts,fn),clearTimeoutFn:key=>timeouts.delete(key),
  setIntervalFn:fn=>schedule(intervals,fn),clearIntervalFn:key=>intervals.delete(key)});
 const tickTimeout=async()=>{const callbacks=[...timeouts.entries()];timeouts.clear();
  for(const [,fn] of callbacks)fn();await Promise.resolve();await Promise.resolve();};
 const tickInterval=async()=>{for(const fn of intervals.values())fn();await Promise.resolve();};
 const settle=async()=>{for(let i=0;i<6;i++)await Promise.resolve();};
 return {sync,store,doc,win,docEvents,windowEvents,socketInstances,tickTimeout,tickInterval,settle,
  setBlocked:value=>blocked=value,setWorkspace:value=>workspace=value,refreshes:()=>refreshes,
  holdRefresh:()=>{
   let release;const promise=new Promise(resolve=>release=resolve);
   refreshGate={promise};return ()=>{refreshGate=null;release();};
  }
 };
}

test('Realtime invalidation uses one bounded revision row, never broadcasts finance, content or user data',()=>{
 assert.ok(sql.includes('PRIMARY KEY(module,workspace_id)'));
 assert.ok(sql.includes("GRANT SELECT ON public.app_sync_versions TO authenticated"));
 assert.ok(sql.includes('REVOKE ALL ON public.app_sync_versions FROM PUBLIC,anon,authenticated'));
 assert.ok(sql.includes('ENABLE ROW LEVEL SECURITY'));
 assert.ok(sql.includes("ALTER PUBLICATION supabase_realtime ADD TABLE public.app_sync_versions"));
 assert.ok(sql.includes("CREATE TRIGGER app_sync_signal AFTER INSERT OR UPDATE OR DELETE"));
 assert.ok(sql.includes("TG_TABLE_NAME LIKE 'media_%'"));
 assert.ok(sql.includes("TG_TABLE_NAME LIKE 'pc_%'"));
 assert.ok(sql.includes("TG_TABLE_NAME='profiles'"));
 assert.ok(!sql.includes('GRANT UPDATE ON public.app_sync_versions TO authenticated'));
 assert.ok(!sql.includes('GRANT INSERT ON public.app_sync_versions TO authenticated'));
 assert.ok(!sql.includes('ON PUBLICATION supabase_realtime ADD TABLE public.pc_entries'));
});

test('Workspace subscriptions are scoped and Media Hub uses fixed global media scope',()=>{
 assert.deepEqual(syncFilter('planner',UUID),{id:UUID,filter:'workspace_id=eq.'+UUID});
 assert.deepEqual(syncFilter('petty_cash',UUID),{id:UUID,filter:'workspace_id=eq.'+UUID});
 assert.deepEqual(syncFilter('media',null),{id:MEDIA_SYNC_SCOPE,filter:'module=eq.media'});
 assert.throws(()=>syncFilter('planner','demo-workspace'),/Workspace ID/);
 assert.throws(()=>syncFilter('bad',UUID),/Invalid synchronization module/);
});

test('Authenticated WebSocket joins realtime with one RLS event subscription and valid Phoenix protocol',async()=>{
 const h=harness('petty_cash');h.sync.start();await h.settle();
 const ws=h.socketInstances.at(-1);
 assert.ok(ws.url.startsWith('wss://sample.supabase.co/realtime/v1/websocket?'));
 assert.ok(ws.url.includes('vsn=1.0.0'));
 ws.open();
 const join=ws.frames.find(frame=>frame.event==='phx_join');
 assert.equal(join.payload.access_token,'fake-jwt');
 assert.equal(join.payload.config.private,false);
 assert.deepEqual(join.payload.config.postgres_changes,[{
  event:'*',schema:'public',table:'app_sync_versions',filter:'workspace_id=eq.'+UUID
 }]);
 assert.equal(join.join_ref,join.topic+'-join'); // stable Phoenix join reference
 h.sync.stop();
 assert.equal(ws.readyState,3);
});
test('Matching database revision refreshes once, ignoring other workspaces, modules and wrong subscription ID',async()=>{
 const h=harness('planner');h.sync.start();await h.settle();
 const ws=h.socketInstances[0];ws.open();
 const topic=ws.frames.find(frame=>frame.event==='phx_join').topic;
 ws.push('phx_reply',{status:'ok',response:{postgres_changes:[{id:17}]}},topic);
 await h.settle();await h.tickTimeout();const first=h.refreshes();
 assert.equal(first,1,'Reconcile automatically after joining');
 const deliver=(id,record)=>ws.push('postgres_changes',{ids:[id],data:{record}},topic);
 deliver(17,{module:'media',workspace_id:UUID,revision:2});
 deliver(17,{module:'planner',workspace_id:OTHER,revision:2});
 deliver(88,{module:'planner',workspace_id:UUID,revision:2});
 await h.tickTimeout();assert.equal(h.refreshes(),first);
 deliver(17,{module:'planner',workspace_id:UUID,revision:2});
 deliver(17,{module:'planner',workspace_id:UUID,revision:2});
 await h.tickTimeout();assert.equal(h.refreshes(),first+1);
 h.sync.stop();
});

test('Live refresh waits while an unsaved form is open and catches up on focusout',async()=>{
 const h=harness('media');h.sync.start();await h.settle();
 const ws=h.socketInstances[0];ws.open();
 const topic=ws.frames.find(frame=>frame.event==='phx_join').topic;
 ws.push('phx_reply',{status:'ok',response:{postgres_changes:[{id:1}]}},topic);
 await h.settle();await h.tickTimeout();
 h.setBlocked(true);
 ws.push('postgres_changes',{ids:[1],data:{record:{
  module:'media',workspace_id:MEDIA_SYNC_SCOPE,revision:2
 }}},topic);
 await h.tickTimeout();assert.equal(h.refreshes(),1);
 h.setBlocked(false);h.docEvents.focusout();
 await h.tickTimeout();assert.equal(h.refreshes(),2);
 h.sync.stop();
});

test('Workspace switching unsubscribes old socket and rejoins the new workspace',async()=>{
 const h=harness('planner');h.sync.start();await h.settle();
 h.socketInstances[0].open();
 h.setWorkspace(OTHER);h.sync.scopeChanged();await h.settle();
 assert.equal(h.socketInstances[0].readyState,3);
 assert.equal(h.socketInstances.length,2);
 h.socketInstances[1].open();
 const join=h.socketInstances[1].frames.find(x=>x.event==='phx_join');
 assert.ok(join.payload.config.postgres_changes[0].filter.includes(OTHER));
 h.sync.stop();
});

test('Fallback REST revision reconciliation works if socket is offline',async()=>{
 const h=harness('media');h.sync.start();await h.settle();
 const ws=h.socketInstances[0];ws.open();
 const topic=ws.frames.find(x=>x.event==='phx_join').topic;
 ws.push('phx_reply',{status:'ok',response:{postgres_changes:[{id:5}]}},topic);
 await h.settle();await h.tickTimeout();
 let n=1;h.store.rest=async()=>[{revision:++n}];
 await h.tickInterval();await h.settle();await h.tickTimeout();
 assert.ok(h.refreshes()>=2);
 h.sync.stop();
});

test('Data changes arriving DURING a slow reload are applied immediately after it finishes',async()=>{
 const h=harness('planner');h.sync.start();await h.settle();
 const ws=h.socketInstances[0];ws.open();
 const topic=ws.frames.find(frame=>frame.event==='phx_join').topic;
 const release=h.holdRefresh();
 ws.push('phx_reply',{status:'ok',response:{postgres_changes:[{id:21}]}},topic);
 await h.settle();await h.tickTimeout();
 assert.equal(h.refreshes(),1,'First authoritative refresh is still running');
 ws.push('postgres_changes',{ids:[21],data:{record:{
  module:'planner',workspace_id:UUID,revision:2
 }}},topic);
 await h.tickTimeout();assert.equal(h.refreshes(),1,'Do not run concurrent reloads');
 release();await h.settle();await h.tickTimeout();await h.settle();
 assert.equal(h.refreshes(),2,'Queued second change must not wait for fallback poll');
 h.sync.stop();
});

test('Logout immediately closes authenticated socket and login uses new user credentials',async()=>{
 const h=harness('media');h.sync.start();await h.settle();
 const ws=h.socketInstances[0];ws.open();
 const topic=ws.frames.find(frame=>frame.event==='phx_join').topic;
 ws.push('phx_reply',{status:'ok',response:{postgres_changes:[{id:31}]}},topic);
 await h.settle();await h.tickTimeout();
 h.store.session.access_token='rotated-jwt';
 h.windowEvents['arf:session-change']();
 assert.equal(ws.frames.at(-1).event,'access_token');
 assert.equal(ws.frames.at(-1).payload.access_token,'rotated-jwt');
 h.store.user=null;h.store.session=null;
 h.windowEvents['arf:session-change']();
 assert.equal(ws.readyState,3,'Old authenticated socket closed after logout');
 assert.equal(h.sync.getStatus().connected,false);
 h.store.user={id:'new-user'};
 h.store.session={access_token:'new-users-jwt',expires_at:Date.now()/1000+3600};
 h.windowEvents['arf:session-change']();
 await h.settle();
 assert.equal(h.socketInstances.length,2);
 const newWs=h.socketInstances[1];newWs.open();
 const newJoin=newWs.frames.find(frame=>frame.event==='phx_join');
 assert.equal(newJoin.payload.access_token,'new-users-jwt');
 h.sync.stop();
});

test('All three applications share the same realtime listener without refreshing the entire page',()=>{
 assert.ok(planner.includes("import {createLiveSync} from './live-sync.js'"));
 assert.ok(petty.includes("import {createLiveSync} from './live-sync.js'"));
 assert.ok(media.includes("import {createLiveSync} from './live-sync.js'"));
 assert.ok(planner.includes("module:'planner'"));
 assert.ok(petty.includes("module:'petty_cash'"));
 assert.ok(media.includes("module:'media'"));
 assert.ok(planner.includes('plannerLiveSync.start()'));
 assert.ok(petty.includes('pettyLiveSync.start()'));
 assert.ok(media.includes('mediaLiveSync.start()'));
 assert.ok(planner.includes('store.loadWorkspace(id)'));
 assert.ok(petty.includes('await load()'));
 assert.ok(media.includes('await refresh()'));
 assert.ok(planner.includes('S.busy||!!S.modal'));
 assert.ok(petty.includes("document.querySelector('#pc-dialog[open]')"));
 assert.ok(media.includes('M.busy||!!M.modal'));
 assert.ok(!planner.includes('window.location.reload('));
 assert.ok(!petty.includes('window.location.reload('));
 assert.ok(!media.includes('window.location.reload('));
});
