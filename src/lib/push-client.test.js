import test from 'node:test';
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { notificationSupport,applicationKey } from './push-client.js';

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
