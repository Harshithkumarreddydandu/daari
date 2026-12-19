import {Platform} from 'react-native';
import * as Apple from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import * as WebBrowser from 'expo-web-browser';
import {managedAuth} from './managed-auth';
import {appleCallbackCode} from './apple-auth-model.mjs';
export const appleSignInEnabled=process.env.EXPO_PUBLIC_DAARI_APPLE_AUTH_ENABLED==='true';
export const phoneSignInEnabled=process.env.EXPO_PUBLIC_DAARI_PHONE_AUTH_ENABLED==='true';
export async function signInWithApple(){
 if(!appleSignInEnabled)throw Error('Apple sign-in is not enabled for this build.');
 if(Platform.OS==='ios'){
  if(!await Apple.isAvailableAsync())throw Error('Apple sign-in is unavailable on this device.');
  const nonce=Crypto.randomUUID(),state=Crypto.randomUUID();
  const hashed=await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256,nonce);
  const credential=await Apple.signInAsync({requestedScopes:[Apple.AppleAuthenticationScope.EMAIL,Apple.AppleAuthenticationScope.FULL_NAME],nonce:hashed,state});
  if(credential.state!==state||!credential.identityToken)throw Error('Apple sign-in could not be verified. Try again.');
  return managedAuth().signInApple(credential.identityToken,nonce);
 }
 const flow=Crypto.randomUUID(),verifier=Crypto.randomUUID()+Crypto.randomUUID();
 const digest=await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256,verifier,{encoding:Crypto.CryptoEncoding.BASE64});
 const challenge=digest.replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 const redirect='daari://auth/callback?flow='+flow;
 const result=await WebBrowser.openAuthSessionAsync(managedAuth().appleAuthorizeUrl(redirect,challenge),'daari://auth/callback');
 if(result.type!=='success')return null;
 return managedAuth().exchangeAppleCode(appleCallbackCode(result.url,flow),verifier);
}
