/* eslint-disable react/prop-types -- Internal notification controls. */
import { useEffect,useState } from 'react';
import { notificationSupport,enableTurnNotifications,pushActivationError,pushRequest,saveNotificationBic } from '../lib/push-client';

export default function PushSettings({room,token,player,onPersonalLink}) {
  const [support]=useState(notificationSupport),[registration,setRegistration]=useState(null);
  const [settings,setSettings]=useState(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
  const [permission,setPermission]=useState(()=>globalThis.Notification?.permission);
  const [attempted,setAttempted]=useState(false);
  useEffect(()=>{
    const update=()=>setPermission(globalThis.Notification?.permission);
    window.addEventListener('focus',update);
    document.addEventListener('visibilitychange',update);
    return ()=>{window.removeEventListener('focus',update);document.removeEventListener('visibilitychange',update);};
  },[]);
  useEffect(()=>{
    if(support!=='supported')return;
    let cancelled=false;
    (async()=>{
      const reg=await navigator.serviceWorker.register('/push-worker.js',{scope:'/'});
      await navigator.serviceWorker.ready;
      const sub=await reg.pushManager.getSubscription();
      const status=await pushRequest(room,token,'status',{endpoint:sub?.endpoint});
      if(!cancelled){setRegistration(reg);setSettings(status);}
    })().catch(()=>{if(!cancelled)setMessage('Les notifications sont momentanément indisponibles. Tu peux continuer à jouer.');});
    return ()=>{cancelled=true;};
  },[room,token,support]);
  async function enable() {
    setBusy(true);setMessage('');setAttempted(true);
    try {
      const allowed=await enableTurnNotifications({notification:Notification,registration,publicKey:settings.publicKey,
        saveBic:()=>saveNotificationBic(room,player,token),
        subscribe:subscription=>pushRequest(room,token,'subscribe',{subscription})});
      setPermission(allowed);
      if(allowed!=='granted')return;
      setSettings(s=>({...s,subscribed:true}));setMessage('Tu seras prévenu à ton prochain tour, sur cet appareil.');
    } catch(error){setPermission(Notification.permission);setMessage(pushActivationError(error,Notification.permission));}
    finally {setBusy(false);}
  }
  async function action(kind) {
    setBusy(true);setMessage('');
    try {
      const sub=await registration.pushManager.getSubscription();
      if(sub)await pushRequest(room,token,kind,{endpoint:sub.endpoint});
      if(kind==='unsubscribe') {
        setSettings(s=>({...s,subscribed:false}));setMessage('Alertes coupées pour cette course sur cet appareil.');
        for(const n of await registration.getNotifications({tag:`race-${room}`}))n.close();
      } else setMessage(sub?'Notification test envoyée. Vérifie les notifications de ton appareil.':'Réactive les notifications sur cet appareil.');
    } catch(error){setMessage(error.message);}
    finally {setBusy(false);}
  }
  return <section className="push-settings" aria-label="Notifications de mes tours">
    <h3>Quand c’est mon tour</h3>
    {support==='install'?<><p>Sur iPhone ou iPad : garde ton lien personnel, puis fais <strong>Partager → Ajouter à l’écran d’accueil</strong>. Ouvre Pixel Racer depuis cette icône pour autoriser les notifications.</p><p>Si ta course n’apparaît pas, colle ton lien dans « Retrouver ma course » sur l’accueil de l’application.</p><button className="secondary" onClick={onPersonalLink}>Garder mon lien personnel</button></>:
      support==='unsupported'?<p>Ce navigateur ne permet pas les notifications. Tu peux jouer et garder ton lien personnel pour revenir.</p>:
      settings?.enabled===false?<p>Les notifications seront bientôt disponibles. Le petit son des tours reste indépendant.</p>:
      <>
        {(permission==='denied'||(attempted&&permission==='default'))&&<div className="notification-help" role="status">
          <p><strong>{permission==='denied'?'Ton navigateur bloque les notifications de ce site.':'Le navigateur n’a pas encore confirmé ton autorisation.'}</strong></p>
          <p>Sur Edge ou Chrome : ouvre l’icône à gauche de l’adresse du jeu → Paramètres ou autorisations du site → Notifications → <strong>Autoriser</strong>. Une petite cloche près de l’adresse peut aussi contenir la demande.</p>
          <p>Sur Firefox, ouvre les permissions à gauche de l’adresse. Sur iPhone, ouvre Réglages → Notifications → Pixel Racer.</p>
          <p>Reviens ensuite ici et clique sur « J’ai autorisé : réessayer ». Le jeu ne peut pas accorder cette autorisation à ta place.</p>
        </div>}
        {settings?.subscribed&&permission==='granted'?<><p>Alertes activées pour cette course sur cet appareil, même quand l’onglet est fermé.</p><button className="secondary" disabled={busy} onClick={()=>action('test')}>Envoyer une notification test</button></>:
          <><p>Une notification quand le Bic arrive chez toi. Touche-la pour reprendre directement ta place.</p><button className="secondary" disabled={busy||!registration||!settings?.enabled} onClick={enable}>{busy?'Activation…':permission==='denied'||attempted?'J’ai autorisé : réessayer':'Me prévenir quand c’est mon tour'}</button>{busy&&permission!=='granted'&&<p role="status">Valide « Autoriser » dans la demande du navigateur, près de la barre d’adresse.</p>}</>}
        {settings?.subscribed&&<button className="text-button" disabled={busy} onClick={()=>action('unsubscribe')}>Couper les alertes de cette course</button>}
      </>}
    {message&&<p role="status">{message}</p>}
  </section>;
}
