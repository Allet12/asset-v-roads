// Website header palette; a compact ambient background shared by all platforms.
const Jimp=require('jimp-compact'),path=require('node:path');
const image=new Jimp(1200,128,0xffffffff);
for(let y=0;y<128;y++)for(let x=0;x<1200;x++){
 const nx=x/1200,ny=y/128,radial=Math.max(0,1-Math.sqrt(((nx-.13)/.65)**2+(ny/.95)**2));
 const base=nx<.62?[247+(255-247)*nx/.62,255,254+nx/.62]:[255-(255-237)*(nx-.62)/.38,255,255-(255-252)*(nx-.62)/.38];
 const target=[224,255,251],weight=radial*.8,i=(y*1200+x)*4;
 for(let c=0;c<3;c++)image.bitmap.data[i+c]=Math.round(base[c]*(1-weight)+target[c]*weight);
}
image.writeAsync(path.resolve(__dirname,'../assets/brand/header-ambient.png')).then(()=>console.log('Header ambient background generated.'));
