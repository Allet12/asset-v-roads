import type {Road} from './api';
import type {TrackObservation} from './field-track';
import {roadMetadataRecord,type RoadMetadataRecord} from './road-metadata-queue.ts';
export function roadTrackUpdate(asset:Road,observation:TrackObservation):RoadMetadataRecord{
 if(asset.capture_profile!=='road-linear'||asset.id!==observation.assetId||!Number.isSafeInteger(asset.revision)||String(asset.domain_metadata.registerSource||'').trim().toUpperCase()==='RRAMS')throw Error('Refresh the registered road before applying a GPS track. RRAMS centrelines cannot be replaced here.');
 const domainMetadata=JSON.parse(JSON.stringify({...asset.domain_metadata,geometry:observation.geometry,lengthKm:observation.lengthKm,geometrySource:'recorded-field-gps',geometryRecordedAt:observation.capturedAt,geometryToleranceM:observation.simplificationToleranceM,geometryRecordedPoints:observation.recordedPoints}));
 return roadMetadataRecord({id:observation.id,generation:1,data:{kind:'road-metadata',action:'ROAD_METADATA_UPDATE',assetId:asset.id,assetTag:asset.asset_tag,revision:asset.revision!,state:'Queued',domainMetadata,updatedAt:observation.capturedAt}});
}
export function sameTrackUpdate(item:RoadMetadataRecord,observation:TrackObservation){return item.id===observation.id&&item.data.assetId===observation.assetId&&item.data.domainMetadata.geometryRecordedAt===observation.capturedAt&&item.data.domainMetadata.lengthKm===observation.lengthKm&&JSON.stringify((item.data.domainMetadata.geometry as {coordinates:unknown}).coordinates)===JSON.stringify(observation.geometry.coordinates);}
