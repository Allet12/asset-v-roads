/* Road surface classification supplied by Selaelo Pelusa in "Required suufaces.pdf",
   email 16 November 2026. Keep classification separate from approved engineering methods. */
export const ROAD_SURFACE_SUBTYPES=Object.freeze({
 Paved:Object.freeze(['Flexible Pavement','Block pavement','Concrete pavement']),
 Gravel:Object.freeze(['Gravel Road','Earth Road'])
});
export const EARTH_NOT_APPLICABLE_RATINGS=Object.freeze(['GRV_GRAVEL_QUALITY','GRV_GRAVEL_QUANTITY']);
export const EARTH_NOT_APPLICABLE_ATTRIBUTES=Object.freeze(['GQUAL_OVERSIZE','GQUAL_CLAY','GQUAL_LOOSE']);
export function isRoadSurfaceSubtype(surface,subtype){
 return typeof subtype==='string'&&
  Object.prototype.hasOwnProperty.call(ROAD_SURFACE_SUBTYPES,surface)&&
  ROAD_SURFACE_SUBTYPES[surface].includes(subtype);
}
export function assessmentCataloguePolicy(surface,subtype){
 if(!Object.prototype.hasOwnProperty.call(ROAD_SURFACE_SUBTYPES,surface))return 'unavailable';
 if(subtype!==null&&subtype!==undefined&&subtype!==''&&!isRoadSurfaceSubtype(surface,subtype))
  return 'unavailable';
 if(subtype==='Block pavement'||subtype==='Concrete pavement')return 'notes-only';
 if(subtype==='Earth Road')return 'earth';
 return 'standard'; // Legacy drafts without a subtype retain their existing catalogue.
}
export function indexTypeForRoadSurface(surface,subtype){
 if(assessmentCataloguePolicy(surface,subtype)!=='standard')return '';
 return surface==='Paved'?'VCI':surface==='Gravel'?'VGI':'';
}
