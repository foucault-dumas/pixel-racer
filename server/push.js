import { sendNotification } from 'web-push';
import { fail, hash } from './game.js';

export function cleanSubscription(input) {
  let url;
  try {url=new URL(input?.endpoint);} catch {fail(400,'Abonnement de notification invalide.');}
  const host=url.hostname;
  const trusted=host==='fcm.googleapis.com'||host==='web.push.apple.com'||/^[a-z0-9-]+\.push\.services\.mozilla\.com$/.test(host)||/^[a-z0-9-]+\.notify\.windows\.com$/.test(host);
  if(!trusted||url.protocol!=='https:'||url.port||url.username||url.password||url.hash||url.href.length>2048)fail(400,'Service de notification non pris en charge.');
  const key=(name,length)=>{
    const value=input?.keys?.[name];
    if(typeof value!=='string'||! /^[A-Za-z0-9_-]+$/.test(value)||Buffer.from(value,'base64url').length!==length)fail(400,'Clé de notification invalide.');
    return value;
  };
  const p256dh=key('p256dh',65),auth=key('auth',16);
  if(Buffer.from(p256dh,'base64url')[0]!==4)fail(400,'Clé de notification invalide.');
  return {endpoint:url.href,keys:{p256dh,auth}};
}

export function turnOf(room) {
  const race=room?.document.race,p=race?.players[race.active];
  return p&&['placement','playing'].includes(race.phase)?`${p.id}:${p.turns}`:null;
}

export function pushConfiguration(env=process.env) {
  const publicKey=env.PUSH_PUBLIC_KEY,privateKey=env.PUSH_PRIVATE_KEY;
  return {enabled:env.PUSH_ENABLED==='true'&&!!publicKey&&!!privateKey,
    publicKey,privateKey,subject:'https://pixel-racer-six.vercel.app'};
}

export function createPushSender(config,send=sendNotification) {
  return async(subscription,payload)=>send(cleanSubscription(subscription),JSON.stringify(payload),{
    vapidDetails:{subject:config.subject,publicKey:config.publicKey,privateKey:config.privateKey},
    TTL:86400,urgency:'normal',timeout:5000,topic:hash(payload.room).slice(0,32)
  });
}

export function createTurnNotifier({store,send,log=()=>console.warn('Notification non envoyée ; course conservée.')}) {
  return async(before,after)=>{
    if(!turnOf(after)||turnOf(before)===turnOf(after))return;
    try {
      // Do not send an obsolete turn if another move was already saved.
      const current=await store.get(after.id);
      if(!current||turnOf(current)!==turnOf(after))return;
      const p=after.document.race.players[after.document.race.active];
      const previous=before.document.race?.players[before.document.race.active];
      const payload={room:after.id,version:after.version,player:p.id,title:'Pixel Racer · À toi de jouer !',
        body:previous?`${previous.name} vient de jouer. ${p.name}, à toi de reprendre le Bic !`:`${p.name}, la course commence. Choisis ta place !`};
      const subscriptions=await store.pushList(after.id,p.id);
      await Promise.all(subscriptions.map(async row=>{
        try {await send(row.subscription,payload);}
        catch(error) {
          if([404,410].includes(error.statusCode))await store.pushRemove(after.id,p.id,row.endpoint_hash);
          else log(); // Never log endpoints, keys, or personal links.
        }
      }));
    } catch {log();}
  };
}
