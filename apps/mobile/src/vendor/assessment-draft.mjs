/* RiskGrid TMH9 catalogue adapter for Asset V Roads. No scoring or engineering approval. */
import {ITEMS,CHOICES,ratingToObservation,attributeProblems} from './tmh9-catalog.mjs';
export const DRAFT_FORMAT='RISKGRID_TMH9_VISUAL_DRAFT_V1';
export const DRAFT_CAPTURE_TYPE='TMH9_VISUAL_DRAFT';
export const descriptor=surface=>({items:ITEMS[surface]||[],choices:CHOICES[surface]||[]});
const parseNumber=value=>value===null||value===undefined||value===''?null:Number(value);
export function validateRoadDraft(d){
 const bad=[];
 if(!d||typeof d!=='object'||Array.isArray(d))return ['Invalid assessment'];
 if(d.format!==DRAFT_FORMAT)bad.push('Invalid format');
 if(!ITEMS[d.surface])bad.push('Invalid road surface');
 if(typeof d.observedAt!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d.observedAt)||Number.isNaN(Date.parse(d.observedAt))||d.observedAt>new Date().toISOString().slice(0,10))bad.push('Observed date is invalid');
 if(typeof d.notes!=='string'||d.notes.trim().length<10||d.notes.length>2000)bad.push('Provide a factual observation of 10 to 2000 characters');
 const a=parseNumber(d.startKm),b=parseNumber(d.endKm);
 if((a===null)!==(b===null)||a!==null&&(!Number.isFinite(a)||!Number.isFinite(b)||a<0||b<=a||b>1000))bad.push('Invalid segment boundaries');
 if(!Array.isArray(d.ratings)||d.ratings.length>40)bad.push('Invalid ratings list');
 else if(ITEMS[d.surface]){
  const known=new Map(ITEMS[d.surface].map(x=>[x.code,x])),seen=new Set();
  for(const r of d.ratings){
   if(!r||!known.has(r.code)||seen.has(r.code)){bad.push('Unknown or duplicate rating');continue}
   seen.add(r.code);const x=known.get(r.code);
   if(!Number.isInteger(r.degree)||!Number.isInteger(r.extent)||r.degree<0||r.degree>5||r.extent<0||r.extent>5)bad.push('Invalid degree or extent');
   else if(x.kind==='de'&&!(r.degree===0&&r.extent===0||r.degree>=1&&r.extent>=1))bad.push('Choose 0 for both degree and extent when no distress is present; use 1–5 for observed distress');
   else if(x.kind==='rating'&&!(r.degree<=4&&r.extent===(r.degree===0?0:5)))bad.push('Invalid rating conversion');
  }
 }
 if(!d.attributes||typeof d.attributes!=='object'||Array.isArray(d.attributes)||Object.keys(d.attributes).length>80)bad.push('Invalid attributes');
 else if(CHOICES[d.surface]){
  if(Object.values(d.attributes).some(v=>typeof v!=='string'||v.length>30))bad.push('Invalid attribute value');
  else bad.push(...attributeProblems(d.surface,d.attributes));
 }
 return bad;
}
export function buildRoadDraft({surface,observedAt,startKm=null,endKm=null,notes,observations={},attributes={}}){
 const ratings=[];
 for(const item of ITEMS[surface]||[]){const r=observations[item.code];if(!r)continue;
  if(item.kind==='de'){
   const degree=parseNumber(r.degree),extent=parseNumber(r.extent);
   if(degree!==null||extent!==null)ratings.push({code:item.code,degree,extent});
  }else{
   const rating=parseNumber(r.rating);
   if(rating!==null)ratings.push({code:item.code,...ratingToObservation(rating)});
  }
 }
 const draft={format:DRAFT_FORMAT,surface,observedAt,startKm:parseNumber(startKm),endKm:parseNumber(endKm),notes:String(notes||'').trim(),ratings,attributes};
 const errors=validateRoadDraft(draft);if(errors.length){const err=new Error(errors[0]);err.details=errors;throw err}return draft;
}
