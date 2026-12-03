import {readDeviceState,writeDeviceState} from './device-state';
import {scopeOf,digestText} from './web-vault-core';
import {validateRoadArea,validateRoadPack,type RoadPackStore} from './offline-road-pack';
export const roadPackStore:RoadPackStore={
 async readArea(owner,id){if(! /^[a-f0-9]{64}$/.test(id))throw Error('Invalid road area identity.');const value=await readDeviceState('road-area:'+await scopeOf(owner)+':'+id);return value?validateRoadArea(value,owner):null;},
 async writeArea(area){validateRoadArea(area,area.owner);const plain=JSON.stringify(area);if(new TextEncoder().encode(plain).length>4500000)throw Error('ROAD_AREA_TOO_LARGE');const id=await digestText(plain),key='road-area:'+await scopeOf(area.owner)+':'+id;if(!await readDeviceState(key))await writeDeviceState(key,area);return id;},
 async readPack(owner){const value=await readDeviceState('road-pack:'+await scopeOf(owner));return value?validateRoadPack(value,owner):null;},
 async writePack(pack){validateRoadPack(pack,pack.owner);if(new TextEncoder().encode(JSON.stringify(pack)).length>1000000)throw Error('Prepared road summary exceeds the device limit. Previous coverage was retained.');await writeDeviceState('road-pack:'+await scopeOf(pack.owner),pack);}
};
