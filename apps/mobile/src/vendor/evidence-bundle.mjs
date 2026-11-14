/* Pure, dependency-free, STORED ZIP writer for authenticated RRAMS photo handoff.
 * No lossy recompression: original bytes and their SHA-256 must match the server manifest.
 * Max batch sizes are enforced by the caller to limit mobile memory consumption.
 */
const encoder=new TextEncoder();
const u16=(view,offset,value)=>view.setUint16(offset,value,true);
const u32=(view,offset,value)=>view.setUint32(offset,value>>>0,true);
const table=Uint32Array.from({length:256},(_,n)=>{
 let c=n;for(let i=0;i<8;i++)c=(c&1)?0xedb88320^(c>>>1):c>>>1;
 return c>>>0;
});
export function crc32(bytes){
 let c=0xffffffff;
 for(const byte of bytes)c=table[(c^byte)&255]^(c>>>8);
 return (c^0xffffffff)>>>0;
}
export function safeEvidenceName(name){
 const safe=String(name||'original.bin').normalize('NFKC')
  .replaceAll('\\','/').split('/').pop().replace(/[^a-zA-Z0-9._-]/g,'_')
  .replace(/^\.+/,'').slice(0,90);
 return safe||'original.bin';
}
export async function sha256Hex(bytes){
 const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
 return Array.from(hash,x=>x.toString(16).padStart(2,'0')).join('');
}
export function buildStoredZip(entries){
 if(!Array.isArray(entries)||!entries.length||entries.length>30)throw Error('INVALID_EVIDENCE_BATCH');
 const chunks=[],central=[];
 let offset=0,centralSize=0;
 for(const entry of entries){
  const name=String(entry.name||'');
  if(!name||name.length>180||name.startsWith('/')||name.includes('..')||name.includes('\\'))
   throw Error('UNSAFE_ARCHIVE_NAME');
  const bytes=entry.bytes;
  if(!(bytes instanceof Uint8Array)||bytes.length>25*1024*1024)throw Error('INVALID_EVIDENCE_SIZE');
  const path=encoder.encode(name);
  if(path.length>65535)throw Error('ARCHIVE_PATH_TOO_LONG');
  const sum=crc32(bytes);
  const local=new Uint8Array(30+path.length),lv=new DataView(local.buffer);
  u32(lv,0,0x04034b50);u16(lv,4,20);u16(lv,6,0x0800);u16(lv,8,0);
  u32(lv,14,sum);u32(lv,18,bytes.length);u32(lv,22,bytes.length);
  u16(lv,26,path.length);local.set(path,30);
  chunks.push(local,bytes);
  const directory=new Uint8Array(46+path.length),dv=new DataView(directory.buffer);
  u32(dv,0,0x02014b50);u16(dv,4,20);u16(dv,6,20);u16(dv,8,0x0800);u16(dv,10,0);
  u32(dv,16,sum);u32(dv,20,bytes.length);u32(dv,24,bytes.length);
  u16(dv,28,path.length);u32(dv,42,offset);directory.set(path,46);
  central.push(directory);centralSize+=directory.length;
  offset+=local.length+bytes.length;
 }
 const tail=new Uint8Array(22),end=new DataView(tail.buffer);
 u32(end,0,0x06054b50);u16(end,8,entries.length);u16(end,10,entries.length);
 u32(end,12,centralSize);u32(end,16,offset);
 return new Blob([...chunks,...central,tail],{type:'application/zip'});
}
