/** Only a bare HTTPS origin can receive emergency credentials and locations. */
export function serverOrigin(value){
 const text=String(value??'').trim();
 if(!text)return '';
 let url;try{url=new URL(text)}catch{throw Error('Enter the HTTPS server address, for example https://daari.example.com.');}
 if(url.protocol!=='https:'||url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw Error('Use an HTTPS server address without a path, login, query or fragment.');
 return url.origin;
}
