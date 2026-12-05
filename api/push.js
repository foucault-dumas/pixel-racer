import { supabaseStore } from '../server/store.js';
import { makePushHandler } from '../server/push-handler.js';
import { pushConfiguration,createPushSender } from '../server/push.js';
const config=pushConfiguration(),url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SECRET_KEY;
export default makePushHandler({store:url&&key&&process.env.MULTIPLAYER_ENABLED==='true'?supabaseStore(url,key):null,secret:key,config,send:createPushSender(config)});
