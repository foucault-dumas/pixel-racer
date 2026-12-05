import { supabaseStore } from '../server/store.js';
import { makeHandler } from '../server/handler.js';
import { waitUntil } from '@vercel/functions';
import { pushConfiguration,createPushSender,createTurnNotifier } from '../server/push.js';

const url = process.env.SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
const store=url&&secret?supabaseStore(url,secret):null,config=pushConfiguration();
export default makeHandler({
  store,
  notifyTurn:config.enabled&&store?createTurnNotifier({store,send:createPushSender(config)}):null,
  defer:waitUntil,
  secret,
  enabled:process.env.MULTIPLAYER_ENABLED === 'true' && !!url && !!secret
});
