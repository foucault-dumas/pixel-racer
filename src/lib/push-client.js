export function notificationSupport(env=globalThis) {
  const ua=env.navigator?.userAgent||'';
  const ios=/iPad|iPhone|iPod/.test(ua)||(/Mac/.test(ua)&&env.navigator?.maxTouchPoints>1);
  const standalone=env.matchMedia?.('(display-mode: standalone)').matches||env.navigator?.standalone;
  if(ios&&!standalone)return 'install';
  return env.isSecureContext&&env.Notification&&env.PushManager&&env.navigator?.serviceWorker?'supported':'unsupported';
}
export function applicationKey(value) {
  const raw=atob(value.replace(/-/g,'+').replace(/_/g,'/'));
  return Uint8Array.from(raw,c=>c.charCodeAt(0));
}
export async function pushRequest(room,token,action,extra={}) {
  const response=await fetch('/api/push',{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},
    body:JSON.stringify({room,action,...extra}),cache:'no-store',signal:AbortSignal.timeout(15000)});
  const data=await response.json();
  if(!response.ok)throw new Error(data.error||'Notifications indisponibles.');
  return data;
}
export async function saveNotificationBic(room,player,token) {
  const db=await new Promise((resolve,reject)=>{
    const r=indexedDB.open('pixel-racer-push',1);
    r.onupgradeneeded=()=>r.result.createObjectStore('bics');
    r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('bics','readwrite');
    tx.objectStore('bics').put({token},`${room}:${player}`);
    tx.oncomplete=()=>{db.close();resolve();};tx.onerror=tx.onabort=()=>{db.close();reject(tx.error||new Error('Impossible de garder ton lien sur cet appareil.'));};
  });
}
