// Rasterise the existing website's av9-wave Bezier paths for native Image.
// Source: road-engine/official-screen-rebuild.mjs (viewBox 0 0 390 100).
const Jimp=require('jimp-compact'),path=require('path');
const scale=3,width=390*scale,height=100*scale,image=new Jimp(width,height,0x00000000);
const cubic=(a,b,c,d,t)=>((1-t)**3)*a+3*((1-t)**2)*t*b+3*(1-t)*t*t*c+t*t*t*d;
function yAt(x,curves){const c=curves.find(c=>x<=c[3][0])||curves.at(-1);let lo=0,hi=1;for(let i=0;i<20;i++){const t=(lo+hi)/2;if(cubic(...c.map(p=>p[0]),t)<x)lo=t;else hi=t;}return cubic(...c.map(p=>p[1]),(lo+hi)/2);}
const fill=[[[0,24],[95,72],[177,43],[248,44]],[[248,44],[319,45],[338,67],[390,16]]];
const white=[[[0,26],[105,67],[201,41],[289,52]],[[289,52],[377,63],[363,40],[390,23]]];
const stroke=[[[0,39],[111,82],[221,29],[309,61]],[[309,61],[397,93],[374,45],[390,35]]];
const stops=[[0,[0,188,181]],[.42,[167,255,245]],[.77,[0,169,158]],[1,[0,213,198]]];
for(let px=0;px<width;px++){
 const x=(px+.5)/scale,f=x/390;const end=stops.findIndex(s=>s[0]>=f),a=stops[Math.max(0,end-1)],b=stops[Math.max(1,end)];const blend=(f-a[0])/(b[0]-a[0]);const rgb=a[1].map((v,i)=>Math.round(v+(b[1][i]-v)*blend));
 const fy=yAt(x,fill),wy=yAt(x,white),sy=yAt(x,stroke);
 for(let py=0;py<height;py++){
  const y=(py+.5)/scale;let colour=rgb,alpha=Math.max(0,Math.min(1,(fy-y)*scale+.5))*.84;
  const wa=Math.max(0,Math.min(1,(1.5-Math.abs(y-wy))*scale+.5))*.88;
  if(wa){const total=wa+alpha*(1-wa);colour=[227,255,249].map((v,i)=>Math.round((v*wa+colour[i]*alpha*(1-wa))/total));alpha=total;}
  const sa=Math.max(0,Math.min(1,(2-Math.abs(y-sy))*scale+.5))*.12;
  if(sa){const total=sa+alpha*(1-sa);colour=[0,169,158].map((v,i)=>Math.round((v*sa+colour[i]*alpha*(1-sa))/total));alpha=total;}
  const index=(py*width+px)*4;for(let i=0;i<3;i++)image.bitmap.data[index+i]=colour[i];image.bitmap.data[index+3]=Math.round(alpha*255);
 }
}
image.writeAsync(path.resolve(__dirname,'../assets/brand/lagoon-wave.png')).then(()=>console.log('Generated website lagoon wave, 1170 x 300 PNG.')).catch(error=>{console.error(error);process.exitCode=1;});
