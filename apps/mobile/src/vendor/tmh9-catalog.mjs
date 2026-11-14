// Vendored browser ESM adaptation of Riskgrid-RRAM/lib/rrams/tmh9.ts, source blob 84e096935e42e48f4eca60b3a1dd40d349c936b4.
// Field catalogue only. No default index weights, VCI/VGI scores, or unreviewed engineering approval.
// TMH 9 visual assessment items, exactly as TMH 18 (Draft v4, 10/2014) exchanges them:
// Table 12 (.vcf, flexible pavements) and Table 17 (.vcu, unsurfaced roads).
//
// Three kinds of field:
//   de      - a distress rated for degree and extent, 1..5 each (absent = not recorded);
//   rating  - a single 1..5 rating, 1 = very good, 5 = very poor;
//   choice  - a coded attribute or a Y/N problem flag, recorded but never scored.
//
// `column` is the TMH 18 column stem: a `de` item exports as <column>_DEG and <column>_EXT,
// a rating and a choice export under <column> exactly.


const de=(prefix,column,name,description,group)=>({code:`${prefix}_${column}`,column,name,description,kind:'de',group});
const rating=(prefix,column,name,description,group)=>({code:`${prefix}_${column}`,column,name,description,kind:'rating',group});

export const ratingLabels=['','1 · Very good','2 · Good','3 · Moderate','4 · Poor','5 · Very poor'];

// --- Flexible pavements (.vcf) --------------------------------------------------------------
const P='PAV';
export const pavedItems=[
  de(P,'SURFACE_FAILURE','Surfacing failures','Loss of the surfacing layer.','Surfacing'),
  de(P,'SURFACE_FAILPATCH','Surfacing patching','Patches in the surfacing layer.','Surfacing'),
  de(P,'SURFACE_CRACK','Surfacing cracks','Cracks confined to the surfacing.','Surfacing'),
  de(P,'AGGR_LOSS','Aggregate loss','Stripping or ravelling of the surfacing aggregate.','Surfacing'),
  de(P,'BINDER_CONDITION','Binder condition (dry / brittle)','Dryness or brittleness of the binder.','Surfacing'),
  de(P,'BLEEDING','Bleeding / flushing','Excess binder at the surface (fattiness).','Surfacing'),
  de(P,'SURF_DEFORM','Surface deformation / shoving','Deformation of the surfacing.','Surfacing'),
  de(P,'BLOCK_CRACK','Block cracks','Rectangular crack pattern.','Structural'),
  de(P,'LONG_CRACK','Longitudinal / slip cracks','Cracks along the road, or crescent-shaped slip cracks.','Structural'),
  de(P,'TRANSVERSE_CRACK','Transverse cracks','Cracks across the road.','Structural'),
  de(P,'CROCODILE_CRACK','Crocodile (fatigue) cracks','Interconnected fatigue cracking.','Structural'),
  de(P,'PUMPING','Pumping','Fines ejected through cracks.','Structural'),
  de(P,'RUTTING','Rutting','Deformation in the wheel paths.','Structural'),
  de(P,'UNDULATION','Undulation / settlement','Longer-wave deformation.','Structural'),
  de(P,'PATCHING','Patching','Base or structural patches.','Structural'),
  de(P,'POTHOLES','Potholes','Holes through the surfacing into the base.','Structural'),
  de(P,'FAILURES','Failures','Localised structural failures.','Structural'),
  de(P,'EDGE_BREAK','Edge breaks','Breaking away of the surfacing edge.','Edge defects'),
  de(P,'EDGE_CRACKS','Edge short transverse cracks','Short cracks at the edge.','Edge defects'),
  de(P,'EDGE_DROPOFF','Edge drop-off','Level difference at the edge of the surfacing.','Edge defects'),
  rating(P,'RIDING_QUAL_DEG','Riding quality (roughness)','Overall ride at the posted speed.','Functional'),
  rating(P,'SKID_RESISTANCE_DEG','Skid resistance','Overall skid resistance.','Functional'),
  rating(P,'OPC','Overall pavement condition','The assessor’s overall judgement of the segment.','Overall'),
];

const yn=(column,label,group)=>({column,label,group,options:[{value:'Y',label:'Yes'},{value:'N',label:'No'}]});
const choice=(column,label,group,options)=>({column,label,group,options:options.map(([value,label])=>({value,label}))});
const gradient=choice('GRADIENT','Gradient','Segment',[['F','Flat'],['M','Medium'],['S','Steep']]);

export const pavedChoices=[
  gradient,
  choice('SURFACE','Current surfacing (TRH 14)','Surfacing',[['AC','AC · Asphalt, continuously graded'],['AG','AG · Asphalt, gap graded'],['AS','AS · Asphalt, semi-gap graded'],['AO','AO · Asphalt, open graded'],['S1','S1 · Single seal'],['S2','S2 · Multiple seal'],['S3','S3 · Sand seal'],['S4','S4 · Cape seal / single seal and slurry'],['S5','S5 · Slurry seal']]),
  choice('TEXTURE','Texture','Surfacing',[['Fine','Fine'],['Fine-medium','Fine-medium'],['Medium','Medium'],['Medium-coarse','Medium-coarse'],['Coarse','Coarse'],['Varying','Varying']]),
  choice('VOIDS','Voids','Surfacing',[['None','None'],['None-few','None – few'],['Few','Few'],['Few-many','Few – many'],['Many','Many'],['Varying','Varying']]),
  choice('AGGR_LOSS_ACT','Aggregate loss activity','Surfacing',[['A','Active'],['N','Non-active']]),
  choice('LONG_CRACK_TYPE','Longitudinal crack type','Structural',[['L','Longitudinal'],['S','Slip']]),
  yn('RQUAL_PROB_HOLE','Riding quality problem: potholes','Riding quality problems'),
  yn('RQUAL_PROB_PATCH','Riding quality problem: patching','Riding quality problems'),
  yn('RQUAL_PROB_UNDUL','Riding quality problem: undulations','Riding quality problems'),
  yn('RQUAL_PROB_UNEVEN','Riding quality problem: general unevenness','Riding quality problems'),
  yn('RQUAL_PROB_CORR','Riding quality problem: corrugations','Riding quality problems'),
  yn('SKID_PROB_BLEED','Skid problem: bleeding','Skid resistance problems'),
  yn('SKID_PROB_POLISH','Skid problem: polished aggregate','Skid resistance problems'),
  choice('DRAINAGE_SURF','Surface drainage','Drainage',[['Adequate','Adequate'],['Inconsistent','Inconsistent'],['Inadequate','Inadequate']]),
  yn('DRAIN_PROB_RUT','Drainage problem: rutting','Drainage'),
  yn('DRAIN_PROB_SHOULD','Drainage problem: shoulders','Drainage'),
  yn('DRAIN_PROB_ALIGN','Drainage problem: alignment','Drainage'),
  yn('DRAIN_PROB_SIDE','Drainage problem: side drains','Drainage'),
  choice('UNPAVED_SHOULDER','Untravelled way (unpaved shoulders)','Shoulders',[['N','None'],['S','Safe'],['I','Inconsistent'],['U','Unsafe']]),
  yn('UNPAVED__PROB_ERODED','Shoulder problem: eroded','Shoulders'),
  yn('UNPAVED__PROB_OGROWN','Shoulder problem: overgrown','Shoulders'),
  yn('UNPAVED__PROB_INCLINED','Shoulder problem: inclined','Shoulders'),
  yn('UNPAVED__PROB_2HIGH','Shoulder problem: too high','Shoulders'),
  yn('UNPAVED__PROB_2NARROW','Shoulder problem: too narrow','Shoulders'),
  yn('OTHER_PROB_CROSSINGS','Other problem: service crossings','Other problems'),
  yn('OTHER_PROB_TREES','Other problem: trees','Other problems'),
  yn('OTHER_PROB_MOLES','Other problem: moles','Other problems'),
  yn('OTHER_PROB_DAMAGE','Other problem: mechanical damage','Other problems'),
];

// --- Unsurfaced roads (.vcu) ----------------------------------------------------------------
const G='GRV';
export const gravelItems=[
  rating(G,'GRAVEL_QUALITY','Gravel quality','Suitability of the wearing-course material.','Material'),
  rating(G,'GRAVEL_QUANTITY','Gravel quantity (layer thickness)','1: >125 mm · 2: 100–125 mm · 3: 50–100 mm · 4: 25–50 mm · 5: 0 mm.','Material'),
  de(G,'POTHOLES','Potholes','Bowl-shaped depressions in the wearing course.','Surface distress'),
  de(G,'CORRUGATIONS','Corrugations','Regular transverse ripples.','Surface distress'),
  de(G,'RUTTING','Rutting','Depressions in the wheel paths.','Surface distress'),
  de(G,'LOOSE_MATERIAL','Loose material','Loose gravel or sand on the surface.','Surface distress'),
  de(G,'STONINESS_FIX','Stoniness – fixed (embedded)','Protruding embedded stones.','Surface distress'),
  de(G,'STONINESS_LOOSE','Stoniness – loose','Loose oversize stones.','Surface distress'),
  de(G,'EROSION_LONG','Erosion – longitudinal','Scouring along the road.','Surface distress'),
  de(G,'EROSION_TRANS','Erosion – transverse / diagonal','Scouring across the road.','Surface distress'),
  rating(G,'RIDING_QUAL_DEG','Riding quality (roughness)','Overall ride at the posted speed.','Functional'),
  rating(G,'TRAFFICABILITY_DEG','Trafficability / passability','Whether the design vehicle can use the road.','Functional'),
  rating(G,'SAFETY_DEG','Safety','Dust, slipperiness, skid resistance, washaways.','Functional'),
  rating(G,'TRANSVERS_PROFILE','Transverse profile','Road shape and crossfall.','Functional'),
  rating(G,'DRAINAGE_SIDE','Drainage from the road (side of the road)','Side drains, mitre drains, culvert inlets.','Functional'),
  rating(G,'OPC','Overall pavement condition','The assessor’s overall judgement of the segment.','Overall'),
];

export const gravelChoices=[
  gradient,
  choice('MOISTURE','Moisture condition','Segment',[['W','Wet'],['M','Moist (damp)'],['D','Dry']]),
  yn('GQUAL_OVERSIZE','Gravel quality factor: excessive oversize stones / loose gravel','Material'),
  yn('GQUAL_CLAY','Gravel quality factor: excessive clay / silt (plasticity too high)','Material'),
  yn('GQUAL_LOOSE','Gravel quality factor: loose, insufficient fines (plasticity too low)','Material'),
  choice('MAX_SIZE','Maximum stone size','Material',[['1','> 50 mm'],['2','25 – 50 mm'],['3','13 – 25 mm'],['4','< 13 mm']]),
  choice('GRADING','Grading','Material',[['C','Coarse'],['M','Medium'],['F','Fine']]),
  choice('PLASTICITY','Plasticity','Material',[['L','Low (non-cohesive, sandy)'],['M','Medium'],['H','High (cohesive, clayey)']]),
  choice('EXPOSED_SUBGRADE','Exposed subgrade','Material',[['N','None'],['I','Isolated'],['F','Frequent'],['C','Continuous']]),
  choice('SUBGRADE_QUALITY','Subgrade quality','Material',[['G','Good'],['M','Moderate'],['P','Poor']]),
  yn('RQUAL_PROB_DFORM','Riding quality problem: deformation','Riding quality problems'),
  yn('RQUAL_PROB_HOLE','Riding quality problem: potholes','Riding quality problems'),
  yn('RQUAL_PROB_STONINESS','Riding quality problem: stoniness','Riding quality problems'),
  yn('RQUAL_PROB_ROCKS','Riding quality problem: rock outcrop','Riding quality problems'),
  yn('RQUAL_PROB_CORR','Riding quality problem: corrugations','Riding quality problems'),
  yn('RQUAL_PROB_RUTS','Riding quality problem: ruts','Riding quality problems'),
  yn('RQUAL_PROB_EROSION','Riding quality problem: erosion','Riding quality problems'),
  yn('TRAFFIC_PROB_STEEP','Trafficability problem: steep grades','Trafficability problems'),
  yn('TRAFFIC_PROB_ROCKY','Trafficability problem: rocky terrain','Trafficability problems'),
  yn('TRAFFIC_PROB_VEGETATION','Trafficability problem: vegetation encroachment','Trafficability problems'),
  yn('TRAFFIC_PROB_DRAINAGE','Trafficability problem: cross drainage / drifts / washaways','Trafficability problems'),
  yn('SAFETY_PROB_DUST','Safety problem: dust','Safety problems'),
  yn('SAFETY_PROB_SLIP','Safety problem: slipperiness','Safety problems'),
  yn('SAFETY_PROB_SKID','Safety problem: skid resistance','Safety problems'),
  yn('SAFETY_PROB_DRAINAGE','Safety problem: poor drainage / washaways','Safety problems'),
  yn('PROFILE_PROB_WINDROWS','Profile problem: windrows','Profile problems'),
  yn('PROFILE_PROB_RUTTING','Profile problem: rutting','Profile problems'),
  yn('PROFILE_PROB_SHAPE','Profile problem: road shape','Profile problems'),
  yn('PROFILE_PROB_LEVEL','Profile problem: road level','Profile problems'),
  yn('DRAIN_PROB_CULVERTS','Drainage problem: culvert inlets','Drainage problems'),
  yn('DRAIN_PROB_SIDE','Drainage problem: side drains','Drainage problems'),
  yn('DRAIN_PROB_MITRE','Drainage problem: mitre drains','Drainage problems'),
  yn('DRAIN_PROB_LEVEL','Drainage problem: road level','Drainage problems'),
  yn('OTHER_PROB_TREES','Other problem: trees','Other problems'),
  yn('OTHER_PROB_MOLES','Other problem: moles','Other problems'),
  yn('OTHER_PROB_DAMAGE','Other problem: mechanical damage','Other problems'),
];

export const ITEMS={Paved:pavedItems,Gravel:gravelItems};
export const CHOICES={Paved:pavedChoices,Gravel:gravelChoices};
export const itemByCode=new Map([...pavedItems,...gravelItems].map(i=>[i.code,i]));

// A single 1..5 rating enters the index kernel as degree = rating − 1 over the full extent,
// so "1 · very good" deducts nothing and the kernel's degree/extent pairing rule holds.
export const RATING_EXTENT=5;
export function ratingToObservation(rating){return {degree:rating-1,extent:rating>1?RATING_EXTENT:0};}
export function observationToRating(o){return o.degree+1;}

/** Check coded attributes and flags against the catalogue for the road's surface. */
export function attributeProblems(surface,attributes){
  const allowed=new Map(CHOICES[surface].map(c=>[c.column,c]));
  const problems=[];
  for(const [key,value] of Object.entries(attributes)){
    const c=allowed.get(key);
    if(!c){problems.push(`${key} is not a TMH 9 field for ${surface==='Paved'?'flexible pavements':'unsurfaced roads'}.`);continue;}
    if(value!==''&&!c.options.some(o=>o.value===value))problems.push(`${c.label}: "${value}" is not one of ${c.options.map(o=>o.value).join(', ')}.`);
  }
  return problems;
}
