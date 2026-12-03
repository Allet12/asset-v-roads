import {roadSegmentLength} from './vendor/road-segment-length.mjs';
export function roadInventoryFacts(road:{condition?:unknown;domain_metadata?:Record<string,unknown>}){
 const meta=road.domain_metadata||{};
 const known=(value:unknown)=>typeof value==='string'&&value.trim()&&!/^(unknown|unassigned|not recorded|not assessed|n\/?a|null|none|-|—)$/i.test(value.trim())?value.trim():'';
 const distance=roadSegmentLength(road);
 const raw=known(meta.roadSurface)||known(meta.surfaceType);
 return {
  length:distance?new Intl.NumberFormat('en-ZA',{maximumFractionDigits:3}).format(distance.km)+' km'+(distance.approximate?' · approx. from map':''):'Not recorded',
  condition:known(road.condition)||known(meta.roadCondition)||known(meta.condition)||'Not assessed',
  surface:/^(gravel|unpaved|earth|dirt|track)$/i.test(raw)?'Unpaved':/^paved$/i.test(raw)?'Paved':raw||'Not recorded',
  subtype:known(meta.roadSurfaceSubtype)
 };
}
