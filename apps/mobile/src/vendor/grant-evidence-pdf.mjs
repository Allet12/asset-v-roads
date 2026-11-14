/* Self-contained, dependency-free A4 PDF evidence dossier.
 * Only records returned by the authorised audit API appear as facts.
 * RRAMS/MIG compliance decisions and signatures are NEVER inferred.
 */
const W=595.28,H=841.89,M=45,BOTTOM=74;
const RGB={navy:[.045,.19,.25],teal:[0,.60,.60],pale:[.91,.97,.97],ink:[.10,.20,.25],muted:[.34,.45,.49],line:[.82,.88,.88],warn:[.57,.33,.08],light:[.99,.96,.86]};
const color=(arr,stroke=false)=>arr.map(n=>Number(n).toFixed(3)).join(' ')+(stroke?' RG':' rg');
const safe=x=>String(x??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[\u2010-\u2015]/g,'-').replace(/[\u2018\u2019]/g,"'").replace(/[\u201c\u201d]/g,'"').replace(/[^\x20-\x7e]/g,' ').replace(/\s+/g,' ').trim();
const escape=x=>safe(x).replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)');
const nfmt=n=>Number.isFinite(n)?Math.round(n).toLocaleString('en-US'):'Not available';
const when=x=>{const t=new Date(x);return Number.isFinite(t.getTime())?t.toISOString().slice(0,10):'Not recorded'};
const width=(s,font=9,bold=false)=>safe(s).split('').reduce((w,c)=>w+(c===' '?0.28:/[iIl1.,:;]/.test(c)?.27:/[MW@#%]/.test(c)?.82:(bold?.58:.53)),0)*font;
function wrap(value,max,font=9,bold=false){
 const words=safe(value).split(' ').filter(Boolean),lines=[];let line='';
 for(let word of words){
  while(width(word,font,bold)>max){const characters=Math.max(1,Math.floor(word.length*max/width(word,font,bold)*.94));const chunk=word.slice(0,characters);if(line){lines.push(line);line=''}lines.push(chunk);word=word.slice(characters)}
  if(!word)continue;
  const test=line?line+' '+word:word;
  if(width(test,font,bold)>max&&line){lines.push(line);line=word}else line=test;
 }
 if(line)lines.push(line);
 return lines.length?lines:['Not recorded'];
}
export function buildGrantEvidencePdf(pack,options={}){
 if(!pack||!Array.isArray(pack.assets)||!Array.isArray(pack.events)||!pack.checksum)throw Error('A complete, checksum-bearing authorised audit response is required.');
 const date=new Date(pack.generatedAt||options.now||Date.now());
 if(!Number.isFinite(date.getTime()))throw Error('Invalid evidence snapshot date.');
 const fiscal=(date.getUTCMonth()>=6?date.getUTCFullYear():date.getUTCFullYear()-1);
 const fy=String(fiscal)+'/'+String(fiscal+1).slice(-2);
 const assets=pack.assets,events=pack.events,network=Number.isSafeInteger(options.networkTotal)&&options.networkTotal>=0?options.networkTotal:null;
 const isScoped=options.selectedAsset===true;
 const chain=options.chain&&typeof options.chain.valid==='boolean'?options.chain:null;
 const scope=pack.scope&&typeof pack.scope==='object'?pack.scope:null;
 const sourceTotal=Number.isSafeInteger(scope?.totalAssets)?scope.totalAssets:null;
 const capped=!isScoped&&(scope?.truncated===true||(!scope&&assets.length>=500));
 let page=[],pages=[],y=H-108;
 const command=s=>page.push(s);
 function box(x,top,w,h,fill=RGB.pale,outline=null){command(color(fill)+'\n'+x.toFixed(2)+' '+(H-top-h).toFixed(2)+' '+w.toFixed(2)+' '+h.toFixed(2)+' re f');if(outline)command(color(outline,true)+'\n.5 w '+x+' '+(H-top-h)+' '+w+' '+h+' re S')}
 function text(x,top,string,size=9,bold=false,tint=RGB.ink){command(color(tint)+'\nBT /'+(bold?'F2':'F1')+' '+size+' Tf 1 0 0 1 '+x.toFixed(2)+' '+(H-top-size).toFixed(2)+' Tm ('+escape(string)+') Tj ET')}
 function stroke(x1,top1,x2,top2,tint=RGB.line){command(color(tint,true)+'\n.7 w '+x1+' '+(H-top1)+' m '+x2+' '+(H-top2)+' l S')}
 function pageStart(){
  page=[];pages.push(page);y=104;
  box(0,0,W,13,RGB.teal);text(M,29,String(options.entityName||'Municipality not provided').toUpperCase(),10,true,RGB.navy);
  text(M,46,'ASSET V ROADS  /  EVIDENCE & GRANT REPORTING',8,true,RGB.teal);
  stroke(M,69,W-M,69);
 }
 function next(){pageStart()}
 function ensure(height=24){if(y+height>H-BOTTOM)next()}
 function lines(content,opts={}){
  const indent=opts.indent||0,font=opts.font||9.4,max=opts.max||W-2*M-indent,leading=opts.leading||14;
  const t=wrap(content,max,font,!!opts.bold);ensure(t.length*leading+8);
  t.forEach(line=>{text(M+indent,y,line,font,!!opts.bold,opts.tint||RGB.ink);y+=leading});
  y+=opts.after===undefined?7:opts.after;
 }
 function heading(label){
  ensure(54);y+=14;text(M,y,label,13.2,true,RGB.navy);y+=27;
  stroke(M,y-5,W-M,y-5);
 }
 function item(label,value){
  const w=166,size=9,inner=W-2*M-w-10;
  const a=wrap(label,w-6,8.5,true),b=wrap(value,inner,8.5,false),h=Math.max(a.length,b.length)*13+13;
  ensure(h);if((pages[pages.length-1].length%2)===0){} // no synthetic source values
  a.forEach((v,i)=>text(M+8,y+5+i*13,v,8.5,true,RGB.navy));
  b.forEach((v,i)=>text(M+w+12,y+5+i*13,v,8.5,false,RGB.ink));
  stroke(M,y+h-4,W-M,y+h-4);y+=h;
 }
 function table(headers,rows,widths){
  const left=M,inner=W-2*M;
  const cols=widths||headers.map(()=>inner/headers.length);
  function header(){ensure(31);box(left,y,inner,25,RGB.navy);let x=left;headers.forEach((h,i)=>{text(x+7,y+7,h,8,true,[1,1,1]);x+=cols[i]});y+=31}
  header();
  for(const row of rows){
   const cell=row.map((val,i)=>wrap(val,cols[i]-14,8));
   const h=Math.max(...cell.map(x=>x.length))*12+12;
   if(y+h>H-BOTTOM){next();header()}
   if(rows.indexOf(row)%2===0)box(left,y,inner,h,[.96,.98,.98]);
   let x=left;
   cell.forEach((parts,i)=>{parts.forEach((t,j)=>text(x+7,y+6+j*12,t,8,false,RGB.ink));x+=cols[i]});
   y+=h+1;
  }
  y+=11;
 }
 function callout(title,body){
  const content=wrap(body,W-2*M-28,9);
  const h=Math.max(56,36+content.length*13);
  ensure(h+8);box(M,y,W-2*M,h,RGB.light);
  text(M+13,y+10,title,10,true,RGB.warn);
  content.forEach((v,i)=>text(M+13,y+28+i*13,v,9,false,RGB.ink));y+=h+11;
 }
 function small(label){lines(label,{font:8.3,tint:RGB.muted,leading:11,after:4})}
 pageStart();
 box(M,95,W-2*M,159,RGB.navy);
 text(M+23,113,'GRANT SUPPORT / EVIDENCE DOSSIER',10,true,[.45,.94,.89]);
 text(M+23,143,'Municipal road',23,true,[1,1,1]);
 text(M+23,174,'infrastructure evidence',23,true,[1,1,1]);
 text(M+23,219,fy+' financial year',12,true,[1,1,1]);
 y=277;
 callout('REVIEW REQUIRED - NOT A GRANT APPROVAL','This report is a supporting evidence attachment. It is not an RRAMS or MIG application, certified engineering assessment, council-approved business plan, or proof of grant eligibility.');
 heading('01 / Document control & traceability');
 item('Municipality',options.entityName||'Municipality not provided');
 item('Source application','Asset V Roads - authorised audit service');
 item('Evidence snapshot (UTC)',date.toISOString());
 item('Prepared by (system identity)',pack.generatedBy||'Not supplied');
 item('Tenant / entity reference',pack.entityId||'Not supplied');
 item('SHA-256 audit manifest checksum',pack.checksum);
 item('Audit chain verification',chain?(chain.valid?'PASSED - '+nfmt(chain.count)+' event(s) checked':'FAILED - integrity review required'):'NOT CHECKED - no verified chain response');
 heading('02 / Report scope');
 item('Asset records in this extract',nfmt(assets.length));
 item('Immutable events in this extract',nfmt(events.length));
 item('Road register total (separate source)',network===null?'Not confirmed by a live authorised register snapshot':nfmt(network)+' (live operational summary, not the audit sample)');
 item('Scope / completeness',isScoped?'Single asset selected by the user':capped?'PARTIAL - audit API caps the extract at 500 records':'Authorised audit extract only; municipality-wide completeness not independently established');
 if(sourceTotal!==null)item('Server-reported total assets',nfmt(sourceTotal));
 small('The audit service returns asset snapshots and event metadata, not original photographs, certified survey attachments or signed engineering reports.');
 heading('03 / Purpose & appropriate grant use');
 lines('RRAMS grant: Supports evidence review for municipal road inventory, condition surveys, structures, traffic observations, safety data, GIS hierarchy, RAMP priorities and progress reporting. Separate signed and complete source submissions are required.');
 lines('MIG: Supports substantiation of potential road upgrades, renewals and prioritised infrastructure projects. Formal project registration, approved business plans, financial reports, beneficiary eligibility and required approvals remain outside this PDF.');
 heading('04 / Grant evidence requirements matrix');
 const requirements=[
  ['Authorised asset inventory / audit trail',assets.length?'SOURCE EXTRACT PRESENT':'NOT EVIDENCED','Not proof of a complete road network.'],
  ['R1-R5 classification & network hierarchy','NOT VERIFIED','Supply signed class/chainage network reconciliation.'],
  ['Paved and unpaved condition surveys','NOT VERIFIED','Attach dated TMH data and validation evidence.'],
  ['Bridge / culvert condition inventory','NOT VERIFIED','Attach TMH 19 and five-year freshness checks.'],
  ['Traffic counts and safety assessments','NOT VERIFIED','Attach source, period, locations and QA.'],
  ['Borrow pits, graduates and skills outputs','NOT VERIFIED','Attach relevant programme reports if applicable.'],
  ['Prioritised projects & RAMP business plan','NOT VERIFIED','Provide council-approved RAMP and project list.'],
  ['Grant budgets, actual spend and EPWP','NOT VERIFIED','Reconcile to municipal approved financial records.'],
  ['Independent sample assessor','NOT VERIFIED','Independent assessor sample, findings and signature.'],
  ['Monthly / quarterly signed reports','NOT VERIFIED','Attach submitted DoT/provincial/MIG-MIS returns.']
 ];
 table(['REQUIREMENT','IN THIS EXPORT'],requirements.map(r=>[r[0],r[1]]),[338,W-2*M-338]);
 heading('05 / Outstanding supporting documents');
 requirements.slice(1).forEach((r,i)=>lines(String(i+1)+'. '+r[2],{font:9,leading:13,after:3}));
 heading('06 / Audit event index (sample of available record)');
 const tally=new Map();
 for(const event of events){const k=safe(event.event_type||'Unspecified').slice(0,58);tally.set(k,(tally.get(k)||0)+1)}
 const types=[...tally.entries()].sort((a,b)=>b[1]-a[1]).slice(0,24);
 if(types.length)table(['EVENT TYPE','COUNT'],types.map(t=>[t[0],nfmt(t[1])]),[375,W-2*M-375]);
 else lines('No audit events were returned by the authorised endpoint. Do not infer a valid chain from this report.');
 if(tally.size>types.length)small('Only the first 24 event types are shown; the manifest totals include all returned events.');
 heading('07 / Referenced road & asset inventory extract');
 const list=assets.slice(0,36).map(a=>[a.asset_tag||a.id||'Not recorded',a.name||'Unnamed asset',a.capture_profile||a.asset_nature||'Not classified']);
 if(list.length)table(['ASSET ID / TAG','NAME','PROFILE'],list,[139,219,W-2*M-358]);
 else lines('No authorised asset records were returned.');
 if(assets.length>list.length)small('This index prints the first 36 of '+nfmt(assets.length)+' extracted assets; it is not the complete register or a certified road schedule.');
 heading('08 / Limitations & reviewer decisions');
 const notes=[
  'No grant eligibility, engineering condition, budget approval or independent verification is automatically certified.',
  'Source SHA-256 identifies the audit manifest returned by the API, not the PDF, any photograph, or a complete archive of originals.',
  'No financial expenditure, road-condition freshness, traffic coverage or grant milestone is inferred from incomplete source fields.',
  'The district road register may be maintained separately from the generic asset audit extract; count and coverage must be reconciled.',
  'The report does not replace official DoT RRAMS reporting, MIG-MIS returns or National Treasury reporting templates.',
  'Confirm the enacted 2026/27 Division of Revenue framework and grant-specific schedules before submission.'
 ];
 notes.forEach((r,i)=>lines(String(i+1)+'. '+r,{font:9,after:4}));
 heading('09 / Preparation, review and authorisation');
 item('Compiled by',pack.generatedBy||'____________________________');
 item('Prepared / signed by','____________________________     Date: ________________');
 item('Independent assessor / engineer','____________________________     Registration: ________________');
 item('Municipal manager / delegate','____________________________     Date: ________________');
 heading('10 / Reference framework');
 small('South Africa, Division of Revenue Act 9 of 2026 (enacted 3 July 2026): https://lawlibrary.org.za/akn/za/act/2026/9/eng@2026-07-03');
 small('CoGTA, MIG Consolidated Report, grant oversight & project business plan controls: https://www.cogta.gov.za/wp-content/uploads/2025/12/MIG-Consolidated-Report-20250402-lbch-FINAL.pdf');
 small('RRAMS planning framework annex to B5-2026: https://www.gov.za/sites/default/files/gcis_document/202602/division-revenue-bill-b5-2026.pdf. Confirm corresponding gazetted grant conditions and official submission templates with DoT/CoGTA.');
 pages.forEach((ops,i)=>{
  const top=H-49;ops.push(color(RGB.line,true)+'\n.6 w '+M+' '+top+' m '+(W-M)+' '+top+' l S');
  ops.push(color(RGB.muted)+'\nBT /F1 7.7 Tf 1 0 0 1 '+M+' 31 Tm (ASSET V ROADS  |  EVIDENCE SUPPORT  |  '+safe(fy)+') Tj ET');
  ops.push(color(RGB.muted)+'\nBT /F1 7.7 Tf 1 0 0 1 '+(W-M-62)+' 31 Tm (Page '+(i+1)+' of '+pages.length+') Tj ET');
 });
 const objs=[null];
 const add=x=>{objs.push(x);return objs.length-1};
 const catalog=add(''),tree=add(''),f1=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'),f2=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
 const kids=[];
 for(const ops of pages){
  const raw=ops.join('\n')+'\n',content=add('<< /Length '+raw.length+' >>\nstream\n'+raw+'endstream');
  const pg=add('<< /Type /Page /Parent '+tree+' 0 R /MediaBox [0 0 '+W+' '+H+'] /Resources << /Font << /F1 '+f1+' 0 R /F2 '+f2+' 0 R >> >> /Contents '+content+' 0 R >>');
  kids.push(pg);
 }
 objs[catalog]='<< /Type /Catalog /Pages '+tree+' 0 R >>';
 objs[tree]='<< /Type /Pages /Kids ['+kids.map(k=>k+' 0 R').join(' ')+'] /Count '+kids.length+' >>';
 let pdf='%PDF-1.4\n',offsets=[0];
 for(let i=1;i<objs.length;i++){offsets.push(pdf.length);pdf+=i+' 0 obj\n'+objs[i]+'\nendobj\n'}
 const start=pdf.length;
 pdf+='xref\n0 '+objs.length+'\n0000000000 65535 f \n';
 for(let i=1;i<objs.length;i++)pdf+=String(offsets[i]).padStart(10,'0')+' 00000 n \n';
 pdf+='trailer\n<< /Size '+objs.length+' /Root '+catalog+' 0 R >>\nstartxref\n'+start+'\n%%EOF\n';
 return new TextEncoder().encode(pdf);
}
export function downloadGrantEvidencePdf(pack,options={}){
 if(typeof document==='undefined'||typeof URL==='undefined')throw Error('PDF download requires a browser.');
 const bytes=buildGrantEvidencePdf(pack,options);
 const blob=new Blob([bytes],{type:'application/pdf'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;
 a.download='Asset-V-Roads-Grant-Evidence-'+when(pack.generatedAt)+'.pdf';
 document.body.append(a);a.click();
 setTimeout(()=>{URL.revokeObjectURL(url);a.remove()},1000);
 return {filename:a.download,size:bytes.byteLength};
}
