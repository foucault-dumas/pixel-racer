import { GameError,fail,hash,validId,validToken,memberOf } from './game.js';
import { createHmac } from 'node:crypto';
import { cleanSubscription } from './push.js';

export function makePushHandler({store,config,send,secret}) {
  return async(req,res)=>{
    res.setHeader('Cache-Control','no-store');
    try {
      if(req.method!=='POST'){res.setHeader('Allow','POST');fail(405,'Méthode non autorisée.');}
      if(req.headers['sec-fetch-site']==='cross-site')fail(403,'Origine non autorisée.');
      if(req.headers.origin) {
        let host;try {host=new URL(req.headers.origin).host;}catch {fail(403,'Origine non autorisée.');}
        if(host!==req.headers.host)fail(403,'Origine non autorisée.');
      }
      if(!req.headers['content-type']?.startsWith('application/json'))fail(415,'Le format JSON est requis.');
      if(!store||!secret)fail(503,'Les notifications ne sont pas encore disponibles.');
      const token=req.headers.authorization?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
      if(!validToken(token))fail(401,'Retrouve ton Bic pour activer les notifications.');
      const body=typeof req.body==='string'?JSON.parse(req.body):req.body;
      if(!body||Buffer.byteLength(JSON.stringify(body))>4096||!validId(body.room))fail(400,'Demande invalide.');
      const ip=req.headers['x-vercel-forwarded-for']||req.socket?.remoteAddress||'unknown';
      const bucket=createHmac('sha256',secret).update(String(ip)).digest('hex');
      if(!await store.limit(`push-traffic:${bucket}`,60,60))fail(429,'Attends une minute avant de réessayer.');
      const room=await store.get(body.room);if(!room)fail(404,'Partie introuvable.');
      const member=memberOf(room,token);
      if(!await store.limit(`push:${hash(token)}`,30,60))fail(429,'Attends une minute avant de réessayer.');
      if(body.action==='status') {
        if(!config.enabled)return res.status(200).json({enabled:false});
        if(body.endpoint!==undefined&&(typeof body.endpoint!=='string'||body.endpoint.length>2048))fail(400,'Abonnement invalide.');
        const rows=await store.pushList(room.id,member.id);
        return res.status(200).json({enabled:true,publicKey:config.publicKey,subscribed:!!body.endpoint&&rows.some(r=>r.endpoint_hash===hash(body.endpoint))});
      }
      if(body.action==='unsubscribe') {
        if(typeof body.endpoint!=='string'||body.endpoint.length>2048)fail(400,'Abonnement invalide.');
        await store.pushRemove(room.id,member.id,hash(body.endpoint));
        return res.status(200).json({subscribed:false});
      }
      if(!config.enabled)fail(503,'Les notifications ne sont pas encore disponibles.');
      if(body.action==='subscribe') {
        const subscription=cleanSubscription(body.subscription);
        await store.pushPut(room.id,member.id,hash(subscription.endpoint),subscription);
        return res.status(200).json({subscribed:true});
      }
      if(body.action==='test') {
        if(typeof body.endpoint!=='string'||body.endpoint.length>2048)fail(400,'Abonnement invalide.');
        if(!await store.limit(`push-test:${hash(token)}`,3,3600))fail(429,'Trois essais par heure maximum.');
        const row=(await store.pushList(room.id,member.id)).find(r=>r.endpoint_hash===hash(body.endpoint));
        if(!row)fail(404,'Active d’abord les notifications sur cet appareil.');
        await send(row.subscription,{room:room.id,version:room.version,player:member.id,test:true,title:'Pixel Racer · Notifications prêtes',body:`${member.name}, tu seras prévenu à ton prochain tour.`});
        return res.status(200).json({sent:true});
      }
      fail(400,'Action inconnue.');
    } catch(error) {
      return res.status(error instanceof GameError?error.status:error instanceof SyntaxError?400:503).json({error:error instanceof GameError?error.message:error instanceof SyntaxError?'JSON invalide.':'Notifications indisponibles pour le moment. La course reste accessible.'});
    }
  };
}
