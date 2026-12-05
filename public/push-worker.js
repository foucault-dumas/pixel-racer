/* global clients */
// Notifications only: deliberately no fetch handler or offline asset cache.
function database() {
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('pixel-racer-push',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('bics');
    request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
  });
}
async function readBic(key) {
  const db=await database();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('bics'),request=tx.objectStore('bics').get(key);
    request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
    tx.oncomplete=()=>db.close();
  });
}
const validRoom=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(clients.claim()));
self.addEventListener('push',event=>{
  event.waitUntil((async()=>{
    let data;try {data=event.data?.json();}catch {data=null;}
    const valid=validRoom(data?.room)&&Number.isInteger(data?.player)&&data.player>=0&&data.player<6;
    await self.registration.showNotification(valid?String(data.title).slice(0,100):'Pixel Racer',{
      body:valid?String(data.body).slice(0,200):'Ouvre ton cahier pour retrouver la course.',
      icon:'/icon-192.png',badge:'/icon-192.png',tag:valid?`race-${data.room}`:'pixel-racer',
      data:valid?{room:data.room,player:data.player}:{},renotify:false
    });
  })());
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  event.waitUntil((async()=>{
    const data=event.notification.data;
    const url=new URL('/',self.location.origin);
    if(validRoom(data?.room)&&Number.isInteger(data.player)) {
      let bic;try {bic=await readBic(`${data.room}:${data.player}`);}catch { /* Recovery remains available on the home screen. */ }
      url.hash=new URLSearchParams({room:data.room,...(bic?.token?{player:bic.token}:{})}).toString();
    }
    // No personal token travels in a push payload or to a notification provider.
    await clients.openWindow(url.href);
  })());
});
