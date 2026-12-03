// Widget identifiers and labels from road-engine/dashboard-layout.mjs.
export const dashboardWidgets=[
 {id:'stats',label:'Key figures'}, {id:'overview',label:'Operational overview'},
 {id:'map',label:'Road network map'}, {id:'assessor-progress',label:'Assessed kilometres & history'},
 {id:'surface',label:'Network by surface'}, {id:'proclamation',label:'Road proclamation status'},
 {id:'activity',label:'Recent operational activity'}, {id:'quick',label:'Quick actions'}
] as const;
export type DashboardWidget={id:string;visible:boolean};
export function normaliseDashboard(saved:unknown):DashboardWidget[]{
 const rows=saved&&typeof saved==='object'&&'widgets' in saved?(saved as {widgets:unknown}).widgets:null;
 const known=new Set<string>(dashboardWidgets.map(row=>row.id)),seen=new Set<string>(),out:DashboardWidget[]=[];
 for(const value of Array.isArray(rows)?rows:[]){if(!value||typeof value!=='object')continue;const row=value as DashboardWidget;if(known.has(row.id)&&!seen.has(row.id)){seen.add(row.id);out.push({id:row.id,visible:row.visible!==false});}}
 for(const row of dashboardWidgets)if(!seen.has(row.id))out.push({id:row.id,visible:true});
 return out;
}
export function proclamationSummary(roads:{capture_profile:string;domain_metadata:Record<string,unknown>}[]){
 const groups=new Map<string,{group:string;segments:number;km:number;withoutLength:number}>();
 for(const road of roads){if(road.capture_profile!=='road-linear')continue;const meta=road.domain_metadata;
 const group=['Proclaimed','Unproclaimed'].includes(String(meta.proclaimed))?String(meta.proclaimed):'Unverified';
 const row=groups.get(group)||{group,segments:0,km:0,withoutLength:0};row.segments++;
 const start=Number(meta.startKm),end=Number(meta.endKm);
 if(Number.isFinite(start)&&Number.isFinite(end)&&end>start)row.km+=end-start;else row.withoutLength++;
 groups.set(group,row);}
 return [...groups.values()].map(row=>({...row,km:Math.round(row.km*1000)/1000})).sort((a,b)=>a.group.localeCompare(b.group,'en-ZA'));
}
