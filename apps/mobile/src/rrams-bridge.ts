export const MAX_RRAMS_EXPORT = 25 * 1024 * 1024;
export const MAX_RRAMS_PRINT = 8 * 1024 * 1024;
export function rramsNavigation(baseUrl: string, authOrigins: string[] = []) {
  const base = new URL(baseUrl);
  if (base.protocol !== 'https:' || base.username || base.password) throw new Error('RRAMS requires a trusted HTTPS workspace URL.');
  const trusted = base.origin;
  const authorities = new Set(authOrigins.map(value => {
    const url = new URL(value); if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Invalid RRAMS sign-in origin.');
    return url.origin;
  }));
  const workspace = (value: string) => { try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password && url.origin === trusted; } catch { return false; } };
  return {
    origin: trusted, url: base.href, workspace,
    allowed(value: string) {
      if (value === 'about:blank') return true;
      try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password && (url.origin === trusted || authorities.has(url.origin)); } catch { return false; }
    },
  };
}
export type RramsMessage = { kind: 'download'; name: string; mime: string; base64: string } | { kind: 'print'; html: string } | { kind: 'error'; message: string };
export function parseRramsMessage(raw: string, documentUrl: string, origin: string): RramsMessage | null {
  try { if (new URL(documentUrl).origin !== origin) return null; } catch { return null; }
  if (raw.length > Math.ceil(MAX_RRAMS_EXPORT / 3) * 4 + 10000) throw new Error('The RRAMS export exceeds the in-app size limit.');
  const value = JSON.parse(raw) as Record<string, unknown>;
  if (!value || typeof value !== 'object') return null;
  if (value.kind === 'rrams-download') {
    if (typeof value.base64 !== 'string' || value.base64.length > Math.ceil(MAX_RRAMS_EXPORT / 3) * 4 || value.base64.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(value.base64)) throw new Error('The RRAMS export is invalid or exceeds 25 MB.');
    const name = typeof value.name === 'string' ? value.name.replace(/[^a-zA-Z0-9._ -]/g, '_').slice(0, 160) : 'RRAMS-export';
    const mime = typeof value.mime === 'string' && value.mime.length <= 200 && !/[\r\n]/.test(value.mime) ? value.mime : 'application/octet-stream';
    return { kind: 'download', name: name || 'RRAMS-export', mime, base64: value.base64 };
  }
  if (value.kind === 'rrams-print') {
    if (typeof value.html !== 'string' || value.html.length > MAX_RRAMS_PRINT) throw new Error('The print view exceeds the in-app size limit.');
    if (new URL(documentUrl).pathname.startsWith('/auth')) throw new Error('Sign in to RRAMS before printing a report.');
    return { kind: 'print', html: value.html };
  }
  if (value.kind === 'rrams-export-error') return { kind: 'error', message: 'RRAMS could not prepare the export inside the app. Try a smaller selection or retry.' };
  return null;
}
export function rramsInjectedScript(origin: string) {
  return `(function(){
    if(window.location.origin!==${JSON.stringify(origin)}||window.__assetVRramsBridge)return true;
    window.__assetVRramsBridge=true;
    var blobs=Object.create(null),originalClick=HTMLAnchorElement.prototype.click;
    var create=URL.createObjectURL.bind(URL),revoke=URL.revokeObjectURL.bind(URL);
    URL.createObjectURL=function(blob){var url=create(blob);blobs[url]=blob;return url;};
    URL.revokeObjectURL=function(url){delete blobs[url];revoke(url);};
    function post(value){if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(JSON.stringify(value));}
    function failure(){post({kind:'rrams-export-error'});}
    function send(blob,name){
      if(blob.size>${MAX_RRAMS_EXPORT}){failure();return;}
      var reader=new FileReader();
      reader.onerror=failure;
      reader.onload=function(){var text=String(reader.result||''),comma=text.indexOf(',');if(comma<0){failure();return;}post({kind:'rrams-download',name:name||'RRAMS-export',mime:blob.type||'application/octet-stream',base64:text.slice(comma+1)});};
      reader.readAsDataURL(blob);
    }
    function exportUrl(url,name){
      try{
        if(blobs[url]){send(blobs[url],name);return;}
        var target=new URL(url,window.location.href);
        if(!['blob:','data:'].includes(target.protocol)&&target.origin!==window.location.origin){failure();return;}
        fetch(target.href,{credentials:'same-origin'}).then(function(response){if(!response.ok)throw Error('EXPORT_FAILED');return response.blob();}).then(function(blob){send(blob,name);}).catch(failure);
      }catch(error){failure();}
    }
    window.__assetVRramsExportUrl=exportUrl;
    function exporting(anchor){return !!(anchor&&(anchor.hasAttribute('download')||/^(blob:|data:)/.test(anchor.href)));}
    HTMLAnchorElement.prototype.click=function(){if(exporting(this)){exportUrl(this.href,this.download);return;}return originalClick.call(this);};
    document.addEventListener('click',function(event){var target=event.target&&event.target.closest?event.target.closest('a'):null;if(exporting(target)){event.preventDefault();event.stopPropagation();exportUrl(target.href,target.download);}},true);
    window.print=function(){
      try{
        var clone=document.documentElement.cloneNode(true);
        clone.querySelectorAll('script,iframe,object,embed,input[type="password"],input[type="hidden"]').forEach(function(node){node.remove();});
        clone.querySelectorAll('*').forEach(function(node){Array.from(node.attributes||[]).forEach(function(attribute){if(/^on/i.test(attribute.name))node.removeAttribute(attribute.name);});});
        clone.querySelectorAll('base').forEach(function(node){node.remove();});
        var head=clone.querySelector('head');if(head){var base=document.createElement('base');base.href=window.location.origin+'/';head.prepend(base);}
        var html='<!doctype html>'+clone.outerHTML;
        if(html.length>${MAX_RRAMS_PRINT}){failure();return;}
        post({kind:'rrams-print',html:html});
        setTimeout(function(){window.dispatchEvent(new Event('afterprint'));},0);
      }catch(error){failure();}
    };
    return true;
  })();true;`;
}
