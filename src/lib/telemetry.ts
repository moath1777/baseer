let reportingEnabled=true;
export function setTelemetryEnabled(value:boolean){reportingEnabled=value;}
export type ClientEvent='view'|'view_entity'|'export'|'filter'|'logout'|'error';
export async function track(event:ClientEvent,metadata:{page?:string;section?:string;entityType?:string;entityId?:string;entityName?:string;details?:Record<string,unknown>}={}){if(!reportingEnabled||typeof window==='undefined'||['localhost','127.0.0.1'].includes(window.location.hostname))return;try{const page=metadata.page??(window.location.hash.slice(1).split('/')[0]||'strategy');await fetch('/api/events',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event,...metadata,page}),keepalive:true});}catch{/* View reporting must not interrupt the user's operation. */}}
