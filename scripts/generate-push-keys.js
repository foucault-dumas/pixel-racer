// Run once locally. Never log or commit the private key.
import { generateVAPIDKeys } from 'web-push';
import { writeFile } from 'node:fs/promises';
const {publicKey,privateKey}=generateVAPIDKeys();
try {
  await writeFile('.env.push.local',`PUSH_ENABLED=true\nPUSH_PUBLIC_KEY=${publicKey}\nPUSH_PRIVATE_KEY=${privateKey}\n`,{flag:'wx',mode:0o600});
  console.log('Clés créées dans .env.push.local (ignoré par Git). Copie les trois valeurs dans Vercel, environnement Production.');
} catch(error) {
  if(error.code!=='EEXIST')throw error;
  console.log('.env.push.local existe déjà : conserve ces clés, ne les régénère pas.');
}
