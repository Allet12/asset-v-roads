import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normaliseDashboard,proclamationSummary,dashboardWidgets} from '../src/dashboard-layout.ts';
test('dashboard uses website identifiers, preserves saved visibility/order, and rejects duplicate or unknown widgets',()=>{
 const layout=normaliseDashboard({widgets:[{id:'map',visible:false},{id:'map',visible:true},{id:'invented',visible:true},{id:'assessor-progress',visible:true},null]});
 assert.deepEqual(layout.slice(0,2),[{id:'map',visible:false},{id:'assessor-progress',visible:true}]);
 assert.equal(layout.length,dashboardWidgets.length);assert.equal(new Set(layout.map(row=>row.id)).size,layout.length);
 assert.ok(!layout.some(row=>['invented','assurance'].includes(row.id)));
});
test('proclamation summaries use only recorded chainage and only the loaded road page',()=>{
 const road=meta=>({capture_profile:'road-linear',domain_metadata:meta});
 const rows=proclamationSummary([road({proclaimed:'Proclaimed',startKm:1,endKm:3,lengthKm:999}),road({proclaimed:'Unproclaimed',startKm:5,endKm:2,lengthKm:99}),road({lengthKm:10}),{capture_profile:'civil-structure',domain_metadata:{startKm:0,endKm:1000}}]);
 assert.equal(rows.reduce((sum,row)=>sum+row.segments,0),3);assert.equal(rows.reduce((sum,row)=>sum+row.km,0),2);assert.equal(rows.reduce((sum,row)=>sum+row.withoutLength,0),2);
});
