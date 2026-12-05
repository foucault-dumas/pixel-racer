import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const code=await readFile(new URL('../public/push-worker.js',import.meta.url),'utf8');
const room='00000000-0000-4000-8000-000000000001';
function worker(bics={}) {
  const handlers={},notifications=[],windows=[];
  const indexedDB={open(){const req={};queueMicrotask(()=>{req.result={transaction(){return {objectStore(){return {get(key){const r={};queueMicrotask(()=>{r.result=bics[key];r.onsuccess();});return r;}};}};},close(){}};req.onsuccess();});return req;}};
  vm.runInNewContext(code,{URL,URLSearchParams,indexedDB,self:{addEventListener:(type,fn)=>handlers[type]=fn,location:{origin:'https://game.test'},registration:{showNotification:async(title,options)=>notifications.push({title,options})}},clients:{openWindow:async url=>windows.push(url)}});
  const fire=async(type,event)=>{let pending;handlers[type]({...event,waitUntil:p=>pending=p});await pending;};
  return {handlers,notifications,windows,fire};
}
test('worker has no fetch interception and notifications expose no personal credentials',async()=>{
  const w=worker();assert.equal(w.handlers.fetch,undefined);
  await w.fire('push',{data:{json:()=>({room,player:1,title:'À toi',body:'Max vient de jouer',token:'must-not-leak'})}});
  assert.equal(w.notifications.length,1);
  assert.equal(JSON.stringify(w.notifications).includes('must-not-leak'),false);
  assert.equal(w.notifications[0].options.tag,`race-${room}`);
  await w.fire('push',{data:{json:()=>{throw new Error('bad JSON');}}});
  assert.equal(w.notifications[1].title,'Pixel Racer');
});
test('notification clicks recover the matching seat locally, with a safe fallback when storage is missing',async()=>{
  const token='a'.repeat(43),w=worker({[`${room}:1`]:{token}});
  await w.fire('notificationclick',{notification:{data:{room,player:1},close(){}}});
  assert.equal(w.windows[0],`https://game.test/#room=${room}&player=${token}`);
  await w.fire('notificationclick',{notification:{data:{room,player:0},close(){}}});
  assert.equal(w.windows[1],`https://game.test/#room=${room}`);
  await w.fire('notificationclick',{notification:{data:{room:'https://evil.test',player:1},close(){}}});
  assert.equal(w.windows[2],'https://game.test/');
});
