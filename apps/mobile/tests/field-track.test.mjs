import {test} from 'node:test';
import assert from 'node:assert/strict';
import {acceptTrackFix,emptyTrack,trackQualityLimit,trackObservation,trackGeoJson} from '../src/field-track.ts';
const now=1800000000000,fix=(longitude,latitude=-24,accuracy=5,timestamp=now)=>({coords:{longitude,latitude,accuracy},timestamp});
test('track quality enforces stricter municipal accuracy, fresh fixes, spacing and plausible speed',()=>{
 assert.equal(trackQualityLimit({gpsAccuracyMaxM:5}),5);assert.equal(trackQualityLimit({gpsAccuracyMaxM:30}),12);
 let track=emptyTrack(now);assert.equal(acceptTrackFix(track,fix(29,-24,13),12,now).reason,'accuracy');
 assert.equal(acceptTrackFix(track,fix(29,-24,5,now-10001),12,now).reason,'stale');
 track=acceptTrackFix(track,fix(29),12,now).track;
 assert.equal(acceptTrackFix(track,fix(29.000001,-24,5,now+1000),12,now+1000).reason,'spacing');
 assert.equal(acceptTrackFix(track,fix(30,-24,5,now+1000),12,now+1000).reason,'jump');
 const next=acceptTrackFix(track,fix(29.0001,-24,5,now+10000),12,now+10000);assert.equal(next.reason,null);assert.ok(next.track.distanceM>9&&next.track.distanceM<12);
});
test('field observations retain measured provenance without changing master geometry or inventing a server delivery',()=>{
 let track=acceptTrackFix(emptyTrack(now),fix(29),12,now).track;
 assert.throws(()=>trackObservation(track,{id:'road',asset_tag:'R1'},'user','obs',12,now),/two accepted/);
 track=acceptTrackFix(track,fix(29.0001,-24,5,now+10000),12,now+10000).track;
 const asset={id:'road',asset_tag:'R1',geometry:{type:'LineString',coordinates:[[1,2],[3,4]]}},before=JSON.stringify(asset);
 const record=trackObservation(track,asset,'user','obs',12,now+10000),feature=JSON.parse(trackGeoJson(record)).features[0];
 assert.equal(JSON.stringify(asset),before);assert.equal(record.status,'local-only-awaiting-source-review');assert.equal(record.recordedPoints,2);assert.equal(record.meanAcceptedAccuracyM,5);assert.equal(record.simplificationToleranceM,0);
 assert.deepEqual(feature.geometry.coordinates,track.coordinates);assert.equal(feature.properties.observerId,'user');assert.match(feature.properties.status,/not applied to master centreline/);
});
test('recording is capped at the same 5000 observed vertices as the website',()=>{
 const track={...emptyTrack(now),coordinates:Array.from({length:5000},()=>[29,-24]),lastFixTimestamp:now};
 const result=acceptTrackFix(track,fix(29.0001,-24,5,now+10000),12,now+10000);assert.equal(result.reason,'limit');assert.equal(result.track.coordinates.length,5000);
});
