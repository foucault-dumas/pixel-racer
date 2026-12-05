import test from 'node:test';
import assert from 'node:assert/strict';
import { createECDH,randomBytes,randomUUID } from 'node:crypto';
import { generateRequestDetails,generateVAPIDKeys } from 'web-push';
import { cleanSubscription,createTurnNotifier,createPushSender,pushConfiguration } from './push.js';
import { makePushHandler } from './push-handler.js';
import { makeHandler } from './handler.js';
import { memoryStore } from './memory-store.js';
import { createRoom,hash } from './game.js';
import { presetTrack,raceStartPositions } from '../src/lib/racing.js';

const token=()=>randomBytes(32).toString('base64url');
const subscription=(suffix='one')=>({endpoint:`https://fcm.googleapis.com/fcm/send/${suffix}`,keys:{p256dh:Buffer.concat([Buffer.from([4]),randomBytes(64)]).toString('base64url'),auth:randomBytes(16).toString('base64url')}});
const response=()=>({setHeader(){},status(code){this.code=code;return this;},json(data){this.data=data;return this;}});
function fixture(config={enabled:true,publicKey:'public'}) {
  const subscriptions=new Map(),store=memoryStore(),room=randomUUID(),owner=token(),stranger=token(),sent=[];
  Object.assign(store,{
    async pushList(id,player){return [...subscriptions.values()].filter(r=>r.room===id&&r.player===player);},
    async pushPut(id,player,key,sub){subscriptions.set(`${id}:${player}:${key}`,{room:id,player,endpoint_hash:key,subscription:sub});},
    async pushRemove(id,player,key){subscriptions.delete(`${id}:${player}:${key}`);}
  });
  const handler=makePushHandler({store,config,secret:token(),send:async(sub,payload)=>sent.push({sub,payload})});
  const create=()=>store.insert(createRoom({room,invite:token(),name:'Charles',capacity:2,track:presetTrack()},owner));
  const call=async(action,extra={},credential=owner,headers={})=>{
    const res=response();await handler({method:'POST',headers:{host:'localhost','content-type':'application/json',authorization:`Bearer ${credential}`,...headers},body:{room,action,...extra}},res);return res;
  };
  return {store,room,owner,stranger,sent,create,call};
}

test('push subscriptions reject arbitrary destinations, credentials in URLs and malformed keys',()=>{
  const sub=subscription();assert.deepEqual(cleanSubscription(sub),sub);
  for(const endpoint of ['http://fcm.googleapis.com/a','https://localhost/a','https://169.254.169.254/a','https://fcm.googleapis.com.evil.test/a','https://user:pass@fcm.googleapis.com/a','https://fcm.googleapis.com:444/a','https://fcm.googleapis.com/a#secret'])assert.throws(()=>cleanSubscription({...sub,endpoint}),e=>e.status===400);
  for(const endpoint of ['https://web.push.apple.com/id','https://updates.push.services.mozilla.com/id','https://wns2.notify.windows.com/id'])assert.equal(cleanSubscription({...sub,endpoint}).endpoint,endpoint);
  assert.throws(()=>cleanSubscription({...sub,keys:{...sub.keys,auth:'wrong'}}),e=>e.status===400);
});

test('only an authenticated room member can opt in, test and opt out without changing the race',async()=>{
  const f=fixture();await f.create();const before=await f.store.get(f.room),sub=subscription();
  assert.equal((await f.call('subscribe',{subscription:sub},f.stranger)).code,403);
  assert.equal((await f.call('subscribe',{subscription:sub},'')).code,401);
  assert.equal((await f.call('subscribe',{subscription:sub},f.owner,{origin:'https://evil.test'})).code,403);
  assert.equal((await f.call('subscribe',{subscription:sub},f.owner,{'sec-fetch-site':'cross-site'})).code,403);
  assert.equal((await f.call('subscribe',{subscription:sub})).code,200);
  assert.equal((await f.call('status',{endpoint:sub.endpoint})).data.subscribed,true);
  assert.equal((await f.call('status',{endpoint:{}})).code,400);
  assert.equal((await f.call('test',{endpoint:sub.endpoint})).code,200);
  assert.equal(f.sent[0].payload.player,0);
  assert.equal(JSON.stringify(f.sent).includes(f.owner),false);
  assert.equal((await f.call('unsubscribe',{endpoint:sub.endpoint})).code,200);
  assert.equal((await f.call('status',{endpoint:sub.endpoint})).data.subscribed,false);
  assert.deepEqual(await f.store.get(f.room),before);
});

test('a disabled feature needs no new database table and limits notification tests',async()=>{
  const f=fixture({enabled:false});await f.create();f.store.pushList=()=>{throw new Error('Migration not run');};
  assert.deepEqual((await f.call('status')).data,{enabled:false});
  assert.equal((await f.call('subscribe',{subscription:subscription()})).code,503);
  const g=fixture();await g.create();const sub=subscription();await g.call('subscribe',{subscription:sub});
  for(let i=0;i<3;i++)assert.equal((await g.call('test',{endpoint:sub.endpoint})).code,200);
  assert.equal((await g.call('test',{endpoint:sub.endpoint})).code,429);
});

test('unknown credentials cannot create unlimited rate-limit buckets and traffic is bounded',async()=>{
  const f=fixture();await f.create();const original=f.store.limit,seen=[];
  f.store.limit=async(...args)=>{seen.push(args[0]);return original(...args);};
  for(let i=0;i<60;i++)assert.equal((await f.call('status',{},token())).code,403);
  assert.equal(new Set(seen).size,1);
  assert.equal((await f.call('status',{},token())).code,429);
});

test('turn alerts target the next player, skip placement continuation and obsolete/finished turns, and remove expired devices',async()=>{
  const f=fixture();await f.create();
  const before=await f.store.get(f.room);
  before.document.race={phase:'playing',active:0,players:[{id:1,name:'Max',turns:3},{id:0,name:'Charles',turns:2}]};
  const after=structuredClone(before);after.version++;after.document.race.active=1;
  await f.store.save(after,0);
  const good=subscription(),expired=subscription('expired');
  await f.store.pushPut(f.room,0,hash(good.endpoint),good);
  await f.store.pushPut(f.room,0,hash(expired.endpoint),expired);
  await f.store.pushPut(f.room,1,hash(good.endpoint),good);
  const sent=[];
  const notify=createTurnNotifier({store:f.store,log:()=>{},send:async(sub,payload)=>{if(sub===expired)throw Object.assign(new Error('expired'),{statusCode:410});sent.push(payload);}});
  await notify(before,after);
  assert.equal(sent.length,1);assert.equal(sent[0].player,0);assert.match(sent[0].body,/Max vient de jouer/);
  assert.equal(JSON.stringify(sent).includes(f.owner),false);
  assert.equal((await f.store.pushList(f.room,0)).length,1);
  assert.equal((await f.store.pushList(f.room,1)).length,1);
  const placement=structuredClone(after);placement.document.race.phase='placement';
  await notify(placement,after);assert.equal(sent.length,1);
  const finished=structuredClone(after);finished.document.race.phase='finished';
  await notify(after,finished);assert.equal(sent.length,1);
  const newer=structuredClone(after);newer.version++;newer.document.race.active=0;await f.store.save(newer,after.version);
  await notify(before,after);assert.equal(sent.length,1);
});

test('push sender uses encrypted Web Push with bounded lifetime and contains no server secrets in the payload',async()=>{
  const config={...pushConfiguration({PUSH_ENABLED:'true',PUSH_PUBLIC_KEY:'pub',PUSH_PRIVATE_KEY:'secret'})};
  let captured;await createPushSender(config,async(...args)=>{captured=args;})(subscription(),{room:randomUUID(),player:0});
  assert.equal(captured[2].TTL,86400);assert.equal(captured[2].timeout,5000);
  assert.equal(captured[2].vapidDetails.privateKey,'secret');assert.equal(captured[1].includes('secret'),false);
  assert.equal(pushConfiguration({PUSH_ENABLED:'true'}).enabled,false);
});

test('the installed Web Push library builds a signed and encrypted request from real device keys',async()=>{
  const device=createECDH('prime256v1');device.generateKeys();
  const sub=subscription();sub.keys.p256dh=device.getPublicKey().toString('base64url');
  const keys=generateVAPIDKeys(),config={...keys,subject:'https://pixel-racer-six.vercel.app'};
  const payload={room:randomUUID(),player:0,body:'À toi de reprendre le Bic !'};
  const request=await createPushSender(config,generateRequestDetails)(sub,payload);
  assert.equal(request.method,'POST');assert.equal(request.headers['Content-Encoding'],'aes128gcm');
  assert.match(request.headers.Authorization,/^vapid /);
  assert.equal(request.body.includes(Buffer.from(payload.body)),false);
  assert.ok(request.body.length>0);
});

test('both production function entry points load with notifications unconfigured',async()=>{
  assert.equal(typeof (await import('../api/rooms.js')).default,'function');
  assert.equal(typeof (await import('../api/push.js')).default,'function');
});

test('saved moves remain successful when notification delivery or its scheduler fails; retries do not send twice',async()=>{
  const f=fixture(),invite=token(),guest=token(),pending=[];let deliveries=0;
  const handler=makeHandler({store:f.store,secret:token(),notifyTurn:async()=>{deliveries++;throw new Error('Provider offline');},defer:p=>pending.push(p)});
  const call=async(action,credential=f.owner,extra={})=>{const res=response();await handler({method:'POST',headers:{'content-type':'application/json',authorization:`Bearer ${credential}`},body:{room:f.room,action,requestId:randomUUID(),...extra}},res);await Promise.all(pending);return res;};
  assert.equal((await call('create',f.owner,{invite,name:'Charles',capacity:2,track:presetTrack()})).code,201);
  assert.equal((await call('join',guest,{invite,name:'Max'})).code,200);
  const command={version:1,requestId:randomUUID()};
  const started=await call('start',f.owner,command);assert.equal(started.code,200);
  const count=deliveries;assert.equal((await call('start',f.owner,command)).code,200);assert.equal(deliveries,count);
  const active=started.data.race.players[started.data.race.active];
  const place={version:2,point:raceStartPositions(started.data.track,started.data.race.players)[0]};
  const req={method:'POST',headers:{'content-type':'application/json',authorization:`Bearer ${active.id===0?f.owner:guest}`},body:{room:f.room,action:'place',requestId:randomUUID(),...place}};
  const res=response();await makeHandler({store:f.store,secret:token(),notifyTurn:async()=>{throw new Error('Fail');},defer:()=>{throw new Error('Scheduler offline');}})(req,res);
  assert.equal(res.code,200);assert.equal((await f.store.get(f.room)).version,3);
});
