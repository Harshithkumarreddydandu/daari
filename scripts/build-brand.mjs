import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {Resvg} from '@resvg/resvg-js';

// One vector master supplies launcher, adaptive, monochrome and in-app assets.
const root=new URL('../',import.meta.url);
const source=await readFile(new URL('icons/daari-mark.svg',root),'utf8');
const mark=source.slice(source.indexOf('<path'),source.lastIndexOf('</svg>'));
const svg=(body)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="none">${body}</svg>\n`;
const background='<rect width="512" height="512" fill="#183f35"/>';
const rounded='<rect width="512" height="512" rx="116" fill="#183f35"/>';
const icon=svg(background+mark),web=svg(rounded+mark),foreground=svg(mark);
const monochrome=svg(mark.replaceAll('#f3f6f1','#ffffff').replaceAll('#ddf5a1','#ffffff'));
await mkdir(new URL('mobile/assets/brand/',root),{recursive:true});
async function png(path,content,width){
 const result=new Resvg(content,{fitTo:{mode:'width',value:width}}).render();
 await writeFile(new URL(path,root),result.asPng());
}
await writeFile(new URL('icons/icon.svg',root),web);
await Promise.all([
 png('icons/icon-192.png',web,192),
 png('icons/icon-512.png',web,512),
 png('icons/icon-maskable-512.png',icon,512),
 png('mobile/assets/brand/app-icon.png',icon,1024),
 png('mobile/assets/brand/adaptive-foreground.png',foreground,1024),
 png('mobile/assets/brand/monochrome.png',monochrome,1024),
 png('mobile/assets/brand/notification.png',monochrome,96)
]);
console.log('Built Daari vector logo and seven PNG variants.');
