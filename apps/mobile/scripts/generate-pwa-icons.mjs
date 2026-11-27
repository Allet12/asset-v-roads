import { createRequire } from 'node:module';
import fs from 'node:fs';
const require=createRequire(import.meta.url),Jimp=require('jimp-compact');
// Code-drawn flat road mark; independent of the unapproved icon presentation image.
for(const size of [192,512]){const image=new Jimp(size,size,0x133d35ff);const segment=(x,y,ax,ay,bx,by)=>{const dx=bx-ax,dy=by-ay,t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy)));return {distance:Math.hypot(x-ax-t*dx,y-ay-t*dy),t};};for(let py=0;py<size;py++)for(let px=0;px<size;px++){const x=px/size,y=py/size;const left=segment(x,y,.28,.28,.5,.76),right=segment(x,y,.5,.76,.72,.28),s=left.distance<right.distance?left:right;if(s.distance<.063)image.setPixelColor(0xf8f4e8ff,px,py);if(s.distance<.009&&s.t>.06&&s.t<.94&&Math.floor(s.t*9)%2===0)image.setPixelColor(0x17634fff,px,py);if(Math.hypot(x-.73,y-.24)<.045)image.setPixelColor(0xf5be38ff,px,py);}fs.mkdirSync('public',{recursive:true});await image.writeAsync('public/pwa-'+size+'.png');}
