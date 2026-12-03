// Quality thresholds and observation format from website roads-capture.js.
export type TrackFix={coords:{longitude:number;latitude:number;accuracy:number|null};timestamp:number};
export type FieldTrack={startedAt:string;coordinates:[number,number][];distanceM:number;lastFixTimestamp:number;rejected:number;acceptedAccuracyCount:number;acceptedAccuracySumM:number;worstAcceptedAccuracyM:number};
export function emptyTrack(now=Date.now()):FieldTrack{return {startedAt:new Date(now).toISOString(),coordinates:[],distanceM:0,lastFixTimestamp:0,rejected:0,acceptedAccuracyCount:0,acceptedAccuracySumM:0,worstAcceptedAccuracyM:0};}
export function trackQualityLimit(policy?:{gpsAccuracyMaxM?:number}){const limit=Number(policy?.gpsAccuracyMaxM);return Math.min(12,Number.isFinite(limit)&&limit>0?limit:12);}
export function metres(a:[number,number],b:[number,number]){const r=Math.PI/180,dLat=(b[1]-a[1])*r,dLng=(b[0]-a[0])*r;const h=Math.sin(dLat/2)**2+Math.cos(a[1]*r)*Math.cos(b[1]*r)*Math.sin(dLng/2)**2;return 6371000*2*Math.atan2(Math.sqrt(h),Math.sqrt(Math.max(0,1-h)));}
export function acceptTrackFix(track:FieldTrack,position:TrackFix,limit:number,now=Date.now()):{track:FieldTrack;reason:string|null}{
 const accuracy=position.coords.accuracy,time=position.timestamp,lon=position.coords.longitude,lat=position.coords.latitude;
 let reason='';if(typeof accuracy!=='number'||!Number.isFinite(accuracy)||accuracy<0||accuracy>limit)reason='accuracy';
 else if(!Number.isFinite(time)||time<=0||now-time>10000||time>now+2000)reason='stale';
 else if(!Number.isFinite(lon)||!Number.isFinite(lat)||Math.abs(lon)>180||Math.abs(lat)>90)reason='invalid';
 const coordinate:[number,number]=[Number(lon.toFixed(7)),Number(lat.toFixed(7))],last=track.coordinates.at(-1),distanceM=last?metres(last,coordinate):0;
 if(!reason&&last&&distanceM<5)reason='spacing';
 if(!reason&&last&&track.lastFixTimestamp>0){if(time<=track.lastFixTimestamp)reason='stale';else if(distanceM/((time-track.lastFixTimestamp)/1000)>45)reason='jump';}
 if(!reason&&track.coordinates.length>=5000)reason='limit';
 if(reason)return {track:reason==='spacing'?track:{...track,rejected:track.rejected+1},reason};
 return {track:{...track,coordinates:[...track.coordinates,coordinate],distanceM:track.distanceM+distanceM,lastFixTimestamp:time,acceptedAccuracyCount:track.acceptedAccuracyCount+1,acceptedAccuracySumM:track.acceptedAccuracySumM+accuracy!,worstAcceptedAccuracyM:Math.max(track.worstAcceptedAccuracyM,accuracy!)},reason:null};
}
export function trackObservation(track:FieldTrack,asset:{id:string;asset_tag:string},capturedBy:string,id:string,limit:number,now=Date.now()){
 if(track.coordinates.length<2||track.coordinates.length>5000)throw Error('Record at least two accepted GPS points before saving the track.');
 return {kind:'ROAD_FIELD_TRACK_OBSERVATION',status:'local-only-awaiting-source-review',id,assetId:asset.id,assetTag:asset.asset_tag,capturedBy,capturedAt:new Date(now).toISOString(),startedAt:track.startedAt,recordedPoints:track.coordinates.length,simplificationToleranceM:0,accuracyThresholdM:limit,meanAcceptedAccuracyM:Number((track.acceptedAccuracySumM/track.acceptedAccuracyCount).toFixed(2)),worstAcceptedAccuracyM:Number(track.worstAcceptedAccuracyM.toFixed(2)),rejectedFixes:track.rejected,lengthKm:Number((track.distanceM/1000).toFixed(3)),geometry:{type:'LineString',coordinates:track.coordinates}};
}
export type TrackObservation=ReturnType<typeof trackObservation>;
export type TrackState={version:1;assetId:string;userId:string;project:string;draft:FieldTrack;observations:TrackObservation[];pendingObservation?:TrackObservation};
export function trackGeoJson(record:TrackObservation){return JSON.stringify({type:'FeatureCollection',features:[{type:'Feature',geometry:record.geometry,properties:{observationId:record.id,assetId:record.assetId,roadReference:record.assetTag,observedAt:record.capturedAt,observerId:record.capturedBy,lengthKm:record.lengthKm,recordedPoints:record.recordedPoints,accuracyThresholdM:record.accuracyThresholdM,meanAcceptedAccuracyM:record.meanAcceptedAccuracyM,worstAcceptedAccuracyM:record.worstAcceptedAccuracyM,rejectedFixes:record.rejectedFixes,source:'Asset V Roads GPS field observation',status:'For RRAMS engineering review - not applied to master centreline'}}]},null,2);}
