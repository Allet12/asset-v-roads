export type PrivateJournalRecord={id:string;generation:number;data:Record<string,unknown>};
export async function recoverPrivateJournals(entries:{id:string;open:()=>Promise<unknown>}[]){
 const latest=new Map<string,PrivateJournalRecord>();const found=new Set<string>();
 for(const entry of entries){found.add(entry.id);try{const record=await entry.open() as PrivateJournalRecord;
  if(!record||record.id!==entry.id||!Number.isSafeInteger(record.generation)||record.generation<1||!record.data||typeof record.data!=='object'||Array.isArray(record.data))continue;
  if(!latest.has(record.id)||latest.get(record.id)!.generation<record.generation)latest.set(record.id,record);
 }catch{/* An interrupted journal cannot destroy an earlier authenticated generation. */}}
 return Object.assign([...latest.values()],{unrecoverable:[...found].filter(id=>!latest.has(id))});
}
