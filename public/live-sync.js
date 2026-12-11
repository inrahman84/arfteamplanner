// Shared, dependency-free Supabase Realtime (Phoenix protocol v1) invalidation.
// No application records travel over the socket. Each module subscribes to one
// RLS-checked workspace revision; REST still owns the authoritative data.
export const MEDIA_SYNC_SCOPE='00000000-0000-0000-0000-000000000000';
export const LIVE_MODULES=['planner','petty_cash','media'];

export function syncFilter(module,workspaceId){
 if(!LIVE_MODULES.includes(module))throw Error('Invalid synchronization module');
 const id=module==='media'?MEDIA_SYNC_SCOPE:String(workspaceId||'');
 if(!/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id))
  throw Error('Workspace ID is required for synchronization');
 return {id,filter:module==='media'?'module=eq.media':'workspace_id=eq.'+id};
}

export function createLiveSync({
 store,module,workspaceId,refresh,blocked=()=>false,
 pollMs=20000,Socket=typeof WebSocket==='function'?WebSocket:null,
 setTimeoutFn=setTimeout,clearTimeoutFn=clearTimeout,
 setIntervalFn=setInterval,clearIntervalFn=clearInterval,
 doc=typeof document!=='undefined'?document:null,
 win=typeof window!=='undefined'?window:null
}={}){
 if(!store||typeof workspaceId!=='function'||typeof refresh!=='function')
  throw Error('Invalid live synchronization configuration');
 if(!LIVE_MODULES.includes(module))throw Error('Unsupported live module');
 let stopped=true,socket=null,scope='',topic='',subscriptionId=null,reference=0,
  revision=null,pending=false,inFlight=false,flushTimer=null,
  reconnectTimer=null,heartTimer=null,pollTimer=null,attempt=0,token='',connected=false,authenticatedUser='';
 const cfg=win?.__WORKFLOW_CONFIG__||{};
 const usable=()=>!stopped&&!!store.connected&&!!store.user&&
  !!store.session?.access_token&&!!cfg.supabaseUrl&&!!cfg.supabaseAnonKey;
 const currentScope=()=>{
  try{return syncFilter(module,workspaceId()).id;}catch{return '';}
 };
 const canRefresh=()=>!blocked()&&doc?.visibilityState!=='hidden';
 function frame(event,payload={},ref=null,refJoin=topic){
  if(!socket||socket.readyState!==1)return;
  const id=ref||String(++reference);
  socket.send(JSON.stringify({topic:refJoin||'phoenix',event,payload,ref:id,
   join_ref:refJoin?refJoin+'-join':null}));
  return id;
 }
 function clearConnection(){
  if(heartTimer){clearIntervalFn(heartTimer);heartTimer=null;}
  if(reconnectTimer){clearTimeoutFn(reconnectTimer);reconnectTimer=null;}
  if(socket){
   const old=socket;socket=null;
   old.onopen=null;old.onmessage=null;old.onerror=null;old.onclose=null;
   try{old.close();}catch{}
  }
  connected=false;subscriptionId=null;
 }
 function queue(){
  if(stopped)return;
  pending=true;
  if(!flushTimer)flushTimer=setTimeoutFn(()=>{
   flushTimer=null;
   void flush();
  },200);
 }
 async function flush(){
  if(!pending||stopped||inFlight||!usable()||!canRefresh())return;
  pending=false;inFlight=true;
  let completed=false;
  try{await refresh();completed=true;}
  catch(err){pending=true;console.warn('Live data update failed:',err?.message||err);}
  finally{
   inFlight=false;
   // If another user's change arrived DURING the REST reload, the first
   // response may not contain it. Reconcile promptly rather than waiting
   // for the 20-second fallback poll. Failed requests retain backoff via poll.
   if(completed&&pending&&!stopped&&canRefresh())queue();
  }
 }
 async function checkRevision(){
  if(!usable()||!scope)return;
  try{
   await store.ensureToken();
   const results=await store.rest('app_sync_versions','GET',
    '?select=revision&module=eq.'+encodeURIComponent(module)+
    '&workspace_id=eq.'+encodeURIComponent(scope)+'&limit=1');
   if(currentScope()!==scope||stopped)return;
   const value=Number(results?.[0]?.revision||0);
   if(revision!==null&&revision!==value)queue();
   revision=value;
  }catch(err){console.warn('Live revision check:',err?.message||err);}
 }
 function scheduleReconnect(){
  if(stopped||reconnectTimer||!usable())return;
  const delay=Math.min(30000,1200*Math.pow(2,Math.min(attempt++,5)));
  reconnectTimer=setTimeoutFn(()=>{reconnectTimer=null;void connect();},delay);
 }
 async function connect(){
  if(!usable()||doc?.visibilityState==='hidden')return;
  const wanted=currentScope(),userId=store.user?.id||'';
  if(!wanted){clearConnection();scope='';authenticatedUser='';return;}
  if(socket&&scope===wanted&&authenticatedUser===userId&&
   [0,1].includes(socket.readyState))return;
  clearConnection();
  scope=wanted;authenticatedUser=userId;revision=null;connected=false;
  try{
   await store.ensureToken();
   if(!usable()||scope!==currentScope()||authenticatedUser!==store.user?.id)return;
   token=store.session.access_token;
   const base=new URL(cfg.supabaseUrl);
   if(!['https:','http:'].includes(base.protocol))throw Error('Invalid Supabase URL');
   base.protocol=base.protocol==='https:'?'wss:':'ws:';
   const url=new URL('/realtime/v1/websocket',base);
   url.searchParams.set('apikey',cfg.supabaseAnonKey);
   url.searchParams.set('vsn','1.0.0');
   const ws=new Socket(url.toString());
   socket=ws;
   topic='realtime:arf-sync-'+module+'-'+scope;
   ws.onopen=()=>{
    if(ws!==socket)return;
    const cfg=syncFilter(module,scope);
    frame('phx_join',{config:{
     broadcast:{ack:false,self:false},
     presence:{enabled:false},
     postgres_changes:[{event:'*',schema:'public',
      table:'app_sync_versions',filter:cfg.filter}],
     private:false
    },access_token:token},null,topic);
    heartTimer=setIntervalFn(async()=>{
     if(ws!==socket||ws.readyState!==1)return;
     try{
      await store.ensureToken();
      const next=store.session?.access_token;
      if(next&&next!==token){token=next;frame('access_token',{access_token:next});}
      frame('heartbeat',{},null,null);
     }catch{try{ws.close();}catch{}}
    },20000);
   };
   ws.onmessage=event=>{
    if(ws!==socket)return;
    let msg;try{msg=JSON.parse(event.data);}catch{return;}
    if(msg.topic!==topic&&msg.topic!=='phoenix')return;
    if(msg.event==='phx_reply'&&msg.topic===topic){
     if(msg.payload?.status!=='ok'){
      console.warn('Realtime subscription rejected:',msg.payload?.response?.reason||msg.payload?.status);
      ws.close();return;
     }
     connected=true;attempt=0;
     const subscriptions=msg.payload?.response?.postgres_changes||[];
     subscriptionId=subscriptions[0]?.id??null;
     // Covers writes committed while the initial REST request was in flight.
     queue();void checkRevision();
     return;
    }
    if(msg.event==='postgres_changes'){
     if(subscriptionId!==null&&Array.isArray(msg.payload?.ids)&&
      !msg.payload.ids.includes(subscriptionId))return;
     const record=msg.payload?.data?.record||msg.payload?.record||{};
     if(record.module!==module||record.workspace_id!==scope)return;
     const next=Number(record.revision||0);
     if(revision===null||next!==revision){revision=next;queue();}
     return;
    }
    if(msg.event==='system'&&msg.payload?.status==='error'){
     console.warn('Realtime replication temporarily unavailable:',msg.payload?.message);
     ws.close();
    }
   };
   ws.onerror=()=>{if(ws===socket)try{ws.close();}catch{}};
   ws.onclose=()=>{
    if(ws!==socket)return;
    clearConnection();
    scheduleReconnect();
   };
  }catch(error){console.warn('Realtime connect:',error?.message||error);scheduleReconnect();}
 }
 function reconcile(){
  if(stopped)return;
  if(!usable()){
   // Logout must terminate the previous account's authenticated socket.
   clearConnection();scope='';authenticatedUser='';revision=null;pending=false;
   return;
  }
  if(currentScope()!==scope||authenticatedUser!==store.user?.id){
   void connect();return;
  }
  if(!socket||socket.readyState>1){void connect();}
  else void checkRevision();
  if(pending)void flush();
 }
 function onVisible(){if(doc?.visibilityState!=='hidden'){reconcile();queue();}}
 function onFocusOut(){if(pending)setTimeoutFn(()=>{void flush();},100);}
 function onSessionChange(){
  if(stopped)return;
  if(!usable()||authenticatedUser!==store.user?.id){
   clearConnection();scope='';authenticatedUser='';revision=null;pending=false;
   if(usable())void connect();
   return;
  }
  if(socket?.readyState===1&&store.session.access_token!==token){
   token=store.session.access_token;
   frame('access_token',{access_token:token});
  }
  // A token refresh may be occurring during connect(); do not open a
  // duplicate socket while the original authenticated join is in flight.
  if(!socket&&!scope)void connect();
 }
 function start(){
  if(!stopped)return;
  stopped=false;
  if(!store.connected)return;
  doc?.addEventListener('visibilitychange',onVisible);
  doc?.addEventListener('focusout',onFocusOut);
  win?.addEventListener('online',onVisible);
  win?.addEventListener('arf:session-change',onSessionChange);
  pollTimer=setIntervalFn(()=>{
   if(doc?.visibilityState==='hidden'||stopped)return;
   reconcile();
  },Math.max(5000,pollMs));
  void connect();
 }
 function stop(){
  stopped=true;pending=false;revision=null;scope='';
  if(flushTimer){clearTimeoutFn(flushTimer);flushTimer=null;}
  if(pollTimer){clearIntervalFn(pollTimer);pollTimer=null;}
  doc?.removeEventListener('visibilitychange',onVisible);
  doc?.removeEventListener('focusout',onFocusOut);
  win?.removeEventListener('online',onVisible);
  win?.removeEventListener('arf:session-change',onSessionChange);
  clearConnection();authenticatedUser='';
 }
 function scopeChanged(){if(!stopped){clearConnection();scope='';authenticatedUser='';void connect();}}
 return {start,stop,scopeChanged,queueRefresh:queue,
  getStatus:()=>({connected,scope,pending,revision})};
}
