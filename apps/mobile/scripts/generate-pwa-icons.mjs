import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
const require=createRequire(import.meta.url),Jimp=require('jimp-compact');
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
// Preserve the user-approved official AV mark. Only resize and add safe padding.
const source=await Jimp.read(path.join(root,'assets/brand/asset-v-mark.png'));
async function square(size,fraction,file,transparent=false){
 const canvas=new Jimp(size,size,transparent?0x00000000:0xffffffff);
 const factor=Math.min(size*fraction/source.bitmap.width,size*fraction/source.bitmap.height);
 const logo=source.clone().resize(Math.round(source.bitmap.width*factor),Math.round(source.bitmap.height*factor),Jimp.RESIZE_BICUBIC);
 canvas.composite(logo,Math.round((size-logo.bitmap.width)/2),Math.round((size-logo.bitmap.height)/2));
 if(transparent){await canvas.writeAsync(path.join(root,file));return;}
 // Encode RGB directly: jimp-compact's RGB PNG path corrupts RGBA row stride.
 const scan=Buffer.alloc(size*(1+size*3));
 for(let y=0;y<size;y++){for(let x=0;x<size;x++){const i=(y*size+x)*4,o=y*(1+size*3)+1+x*3,a=canvas.bitmap.data[i+3]/255;for(let c=0;c<3;c++)scan[o+c]=Math.round(canvas.bitmap.data[i+c]*a+255*(1-a));}}
 const crc=buffer=>{let n=0xffffffff;for(const b of buffer){n^=b;for(let j=0;j<8;j++)n=(n>>>1)^((n&1)?0xedb88320:0);}return (n^0xffffffff)>>>0;};
 const chunk=(type,data)=>{const body=Buffer.concat([Buffer.from(type),data]),header=Buffer.alloc(4),tail=Buffer.alloc(4);header.writeUInt32BE(data.length);tail.writeUInt32BE(crc(body));return Buffer.concat([header,body,tail]);};
 const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(size,0);ihdr.writeUInt32BE(size,4);ihdr[8]=8;ihdr[9]=2;
 fs.writeFileSync(path.join(root,file),Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(scan)),chunk('IEND',Buffer.alloc(0))]));
}
fs.mkdirSync(path.join(root,'assets/brand'),{recursive:true});
fs.mkdirSync(path.join(root,'public'),{recursive:true});
await square(1024,.90,'assets/brand/app-icon.png');
// 56% square places even the AV mark inside Android's safe circle.
await square(1024,.56,'assets/brand/adaptive-foreground.png',true);
for(const size of [192,512])await square(size,.90,'public/pwa-'+size+'.png');
await square(512,.68,'public/pwa-maskable-512.png');
await square(32,.95,'public/favicon.png');
console.log('Generated official native, adaptive, web and favicon assets.');
