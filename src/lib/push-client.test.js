import test from 'node:test';
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { notificationSupport,applicationKey,enableTurnNotifications,pushActivationError } from './push-client.js';

test('notification setup distinguishes desktop/Android, iOS installation, and unsupported browsers',()=>{
  const env={isSecureContext:true,Notification:{},PushManager:{},navigator:{serviceWorker:{},userAgent:'Chrome Android'}};
  assert.equal(notificationSupport(env),'supported');
  assert.equal(notificationSupport({...env,isSecureContext:false}),'unsupported');
  assert.equal(notificationSupport({...env,PushManager:undefined}),'unsupported');
  const ios={...env,navigator:{...env.navigator,userAgent:'iPhone'}};
  assert.equal(notificationSupport(ios),'install');
  assert.equal(notificationSupport({...ios,matchMedia:()=>({matches:true})}),'supported');
  assert.equal(notificationSupport({...env,navigator:{...env.navigator,userAgent:'Macintosh',maxTouchPoints:5}}),'install');
  assert.equal(notificationSupport({...env,navigator:{...env.navigator,userAgent:'Macintosh',maxTouchPoints:0}}),'supported');
});

test('public application keys decode unpadded URL-safe base64 correctly',()=>{
  const bytes=Uint8Array.from([4,255,254,1,0]);
  assert.deepEqual(applicationKey(Buffer.from(bytes).toString('base64url')),bytes);
});

test('permission is requested during the click and denied/dismissed prompts never create subscriptions',async()=>{
  for(const permission of ['default','denied']) {
    let requested=false;
    const pending=enableTurnNotifications({notification:{permission:'default',requestPermission(){requested=true;return Promise.resolve(permission);}},registration:{get pushManager(){throw new Error('Must not subscribe');}}});
    assert.equal(requested,true);
    assert.equal(await pending,permission);
  }
});

test('allowing notifications in browser settings permits retry without another prompt and preserves the personal link first',async()=>{
  const order=[],sub={toJSON:()=>({endpoint:'test-device'})};
  const result=await enableTurnNotifications({notification:{permission:'granted',requestPermission(){throw new Error('No new prompt');}},
    registration:{pushManager:{getSubscription:async()=>sub}},
    saveBic:async()=>order.push('local-link'),subscribe:async s=>{assert.deepEqual(s,{endpoint:'test-device'});order.push('server');}});
  assert.equal(result,'granted');assert.deepEqual(order,['local-link','server']);
  await assert.rejects(enableTurnNotifications({notification:{permission:'granted'},registration:{pushManager:{getSubscription:async()=>sub}},
    saveBic:async()=>{throw new Error('Storage unavailable');},subscribe:async()=>{throw new Error('Must not reach server');}}),/Storage unavailable/);
});

test('registration refusal after permission was granted is distinguished from a blocked site',()=>{
  const error={name:'NotAllowedError',message:'Registration failed - permission denied'};
  assert.match(pushActivationError(error,'granted'),/L’autorisation du site est accordée/);
  assert.match(pushActivationError(error,'granted'),/Windows/);
  assert.doesNotMatch(pushActivationError(error,'denied'),/est accordée/);
  assert.equal(pushActivationError({message:'Connexion interrompue'},'granted'),'Connexion interrompue');
});
