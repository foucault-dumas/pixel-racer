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

// Called directly by the click handler. Permission precedes every async setup
// operation so browsers that require a user gesture can show their prompt.
export async function enableTurnNotifications({notification,registration,publicKey,saveBic,subscribe}) {
  const permission=notification.permission==='granted'?'granted':await notification.requestPermission();
  if(permission!=='granted')return permission;
  const sub=await registration.pushManager.getSubscription()||await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:applicationKey(publicKey)});
  await saveBic();
  await subscribe(sub.toJSON());
  return permission;
}

export function pushActivationError(error,permission) {
  if(error?.name==='NotAllowedError'||/permission denied/i.test(error?.message||'')) {
    return permission==='granted'
      ? 'L’autorisation du site est accordée, mais l’inscription aux notifications est refusée par le navigateur. Sur PC, vérifie Windows → Paramètres → Système → Notifications : active les notifications et celles de Microsoft Edge si présent. Utilise une fenêtre normale, puis recharge le jeu et réessaie. Si ce PC est géré par ton organisation, une restriction peut aussi bloquer l’inscription.'
      : 'Le navigateur refuse l’inscription. Autorise les notifications dans les paramètres de ce site, puis réessaie.';
  }
  return error?.message||'Activation impossible pour le moment. Réessaie.';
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
