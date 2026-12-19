const base=require('./app.json').expo;
module.exports=()=>{
 const env=process.env;
 for(const key of ['EXPO_PUBLIC_DAARI_PHONE_AUTH_ENABLED','EXPO_PUBLIC_DAARI_APPLE_AUTH_ENABLED','EXPO_PUBLIC_DAARI_PRIVATE_BETA'])if(env[key]&&!['true','false'].includes(env[key]))throw Error(key+' must be true or false.');
 if(env.DAARI_RELEASE_BUILD==='true'){
  if(env.EXPO_PUBLIC_DAARI_PRIVATE_BETA==='true')throw Error('Disable private-beta account invitations in a public release.');
  const required=['EXPO_PUBLIC_DAARI_API_URL','EXPO_PUBLIC_DAARI_SEARCH_URL','EXPO_PUBLIC_MAP_TILE_URL','EXPO_PUBLIC_MAP_ATTRIBUTION','EXPO_PUBLIC_DAARI_PRIVACY_URL','EXPO_PUBLIC_DAARI_SUPPORT_URL','EAS_PROJECT_ID','EXPO_PUBLIC_SUPABASE_URL','EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY'];
  const missing=required.filter(key=>!env[key]);
  if(missing.length)throw Error('Release configuration missing: '+missing.join(', '));
  for(const key of required.filter(key=>key.endsWith('_URL'))){const url=new URL(env[key]);if(url.protocol!=='https:'||url.username||url.password||/(^localhost$|\.local$|\.example$|\.invalid$|\.test$|(^|\.)example\.(com|org|net)$)/i.test(url.hostname))throw Error(key+' must be a public HTTPS URL without credentials.');}
  if(!env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY.startsWith('sb_publishable_'))throw Error('Use a Supabase publishable key in the app; never a secret key.');
  const identity=new URL(env.EXPO_PUBLIC_SUPABASE_URL);if(identity.pathname!=='/'||identity.search||identity.hash)throw Error('Supabase URL must be a bare HTTPS origin.');
  const api=new URL(env.EXPO_PUBLIC_DAARI_API_URL);if(api.pathname!=='/'||api.search||api.hash)throw Error('API URL must be a bare HTTPS origin.');
  if(new URL(env.EXPO_PUBLIC_DAARI_SEARCH_URL).hostname==='photon.komoot.io'||new URL(env.EXPO_PUBLIC_MAP_TILE_URL).hostname==='tile.openstreetmap.org')throw Error('Configure production map and search providers before a store build.');
  if(!['{x}','{y}','{z}'].every(part=>env.EXPO_PUBLIC_MAP_TILE_URL.includes(part)))throw Error('Map tile URL must include {x}, {y} and {z}.');
  if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(env.EAS_PROJECT_ID))throw Error('Set the real Expo project ID.');
 }
 return {...base,extra:{...(base.extra||{}),...(env.EAS_PROJECT_ID?{eas:{projectId:env.EAS_PROJECT_ID}}:{})}};
};
