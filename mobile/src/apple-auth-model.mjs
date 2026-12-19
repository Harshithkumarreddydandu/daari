/** Never accept bearer tokens or an unsolicited callback from a different browser flow. */
export function appleCallbackCode(callback,flow){
 const url=new URL(callback);
 if(url.protocol!=='daari:'||url.hostname!=='auth'||url.pathname!=='/callback'||url.searchParams.getAll('flow').length!==1||url.searchParams.get('flow')!==flow||url.hash||url.username||url.password)throw Error('Apple sign-in response could not be verified.');
 if(url.searchParams.has('error'))throw Error('Apple sign-in did not complete. Try again.');
 const code=url.searchParams.get('code');if(!code||code.length>4096||url.searchParams.getAll('code').length!==1)throw Error('Apple sign-in did not return a verification code.');return code;
}
