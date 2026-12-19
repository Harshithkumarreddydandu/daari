import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import {createManagedAuthClient} from './managed-auth-model.mjs';
import {createSecureSessionStorage} from './secure-session-model.mjs';
const ORIGIN=process.env.EXPO_PUBLIC_SUPABASE_URL||'',KEY=process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY||'';
export const managedAuthEnabled=!!ORIGIN&&!!KEY;
const storage=createSecureSessionStorage({secureStore:SecureStore,generation:()=>Crypto.randomUUID(),origin:ORIGIN});
let client:ReturnType<typeof createManagedAuthClient>|null=null;
export function managedAuth(){if(!client)client=createManagedAuthClient({origin:ORIGIN,key:KEY,storage});return client}
