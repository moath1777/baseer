import {userPermission} from '../src/lib/user-roles.ts';
import {ensureApprovalHub,approvalCommand,tickApprovals,type ApprovalCommand} from '../src/lib/approval-hub.ts';
import {persistFiles,fileReferences,type Bucket} from './files.ts';
import {seed,type AppState,type Audit} from '../src/lib/domain.ts';
import {upgrade} from '../src/lib/manual.ts';
import {validGraph} from '../src/lib/advanced.ts';
import {makeAudit,stateAudit,type AuditContext} from '../src/lib/audit.ts';
import {principalFor,visibleState,authorizeUpdate,hasModule,type Principal} from './authorization.ts';
import {insertAudit,decodeAudit,queryAudit,auditCSV,type AuditDB} from './audit-store.ts';
import {importedWorkspace,IMPORT_ID} from './import-workspace.ts';
declare const __BASIR_HTML__:string;
type Env={BUCKET:Bucket;DB:AuditDB;ASSETS?:{fetch:(r:Request)=>Promise<Response>}};
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const pageLabels:Record<string,string>={dashboard:'لوحة الأداء',strategy:'الاستراتيجية',indicators:'مؤشرات الأداء',tasks:'مركز المهام',initiatives:'البرامج والمبادرات',reports:'التقارير',planner:'المخطط',builder:'منشئ الاستراتيجية',settings:'الإعدادات',business:'معلومات العمل',users:'المستخدمون والمجموعات',lists:'إدارة القوائم',access:'إمكانية الوصول',audit:'سجلات التدقيق',license:'الترخيص',model:'نموذج الاستراتيجية',fields:'التخطيط الرئيسي',roles:'الأدوار والموافقات',performance:'الأداء والحالات',notifications:'الإشعارات',element:'إعدادات العنصر',permissions:'إعدادات الاستراتيجية',changes:'طلبات التغيير'};
const pages=new Set(['dashboard','strategy','indicators','tasks','initiatives','reports','planner','builder','settings']);
function validateState(s:AppState){if(s?.version!==1||!s.settings||!s.manual||!Array.isArray(s.manual.lists)||!Array.isArray(s.manual.fields)||!s.manual.advanced)throw new Error('بيانات المساحة غير صالحة.');for(const rows of [s.kpis,s.users,s.objectives,s.programs,s.requests,s.groups])if(!Array.isArray(rows)||new Set(rows.map(v=>v.id)).size!==rows.length)throw new Error('السجلات ناقصة أو المعرفات مكررة.');for(const k of s.kpis)if(!k.id||!k.name||!Number.isFinite(k.target)||k.target<0||!Array.isArray(k.readings)||!Array.isArray(k.comments)||!Array.isArray(k.plans))throw new Error('تعريف المؤشر غير صالح.');if(s.model.published){const error=validGraph(s.manual.advanced.graph);if(error)throw new Error(error);}}
export default {async fetch(req:Request,env:Env):Promise<Response>{
 const url=new URL(req.url);if(!url.pathname.startsWith('/api/')){if(env.ASSETS)return env.ASSETS.fetch(req);if(url.pathname==='/'||url.pathname==='/index.html')return new Response(__BASIR_HTML__,{headers:{'Content-Type':'text/html; charset=utf-8'}});return new Response('Not found',{status:404});}
 const requestId=crypto.randomUUID(),identity=req.headers.get('oai-authenticated-user-id'),email=req.headers.get('oai-authenticated-user-email');
 let context:AuditContext={actor:email??'غير مسجل',actorEmail:email??undefined,actorRole:'unverified',requestId,route:req.method+' '+url.pathname,revision:0,source:'server'};
 const write=async(event:Audit)=>{await insertAudit(env.DB,event).run();};
 const fail=async(status:number,error:string,event='error',details:Record<string,unknown>={})=>{await write(makeAudit(context,event,'system','workspace',url.pathname,url.pathname,[],status===401||status===403?'denied':'failed',{...details,reason:error,httpStatus:status}));return json({error,requestId},status);};
 try{
  if(!identity||!email)return await fail(401,'تسجيل الدخول مطلوب.','access_denied');
  if(req.method!=='GET'&&req.headers.get('origin')!==url.origin)return await fail(403,'مصدر الطلب غير مسموح.','access_denied');
  let initialized=false;let row=await env.DB.prepare('SELECT * FROM workspaces WHERE id = ?').bind('main').first<{owner:string;state:string;revision:number}>();
  if(!row){const s=importedWorkspace();s.users=[];s.groups?.forEach(g=>g.memberIds=[]);s.audit=[];const ownerId=crypto.randomUUID();let name=req.headers.get('oai-authenticated-user-full-name')??email.split('@')[0];if(req.headers.get('oai-authenticated-user-full-name-encoding')==='percent-encoded-utf-8'){try{name=decodeURIComponent(name);}catch{}}s.users.push({id:ownerId,name:name.slice(0,120),email,identity,role:'admin',group:'Admin'});s.groups!.find(g=>g.name==='Admin')!.memberIds.push(ownerId);const init=await env.DB.prepare('INSERT OR IGNORE INTO workspaces (id,owner,state,revision) VALUES (?,?,?,1)').bind('main',identity,JSON.stringify(s)).run();initialized=!!init.meta?.changes;row=await env.DB.prepare('SELECT * FROM workspaces WHERE id = ?').bind('main').first();}
  if(!row)return await fail(503,'تعذر تهيئة مساحة العمل');
  let state=upgrade(JSON.parse(row.state));let p=principalFor(state,identity,email,row.owner);if(!p){context.actorRole='unregistered';return await fail(403,'حسابك غير مضاف أو غير نشط في المساحة.','access_denied');}
  context={...context,actor:p.name,actorId:p.userId,actorEmail:p.email,actorRole:userPermission(state,state.users.find(u=>u.id===p!.userId)!)||p.role,revision:row.revision};
  if(p.owner&&url.pathname==='/api/state'&&req.method==='GET'&&state.importManifest?.id!==IMPORT_ID&&!await env.DB.prepare('SELECT id FROM workspace_snapshots WHERE id=?').bind(IMPORT_ID+'-after').first()){
   const next=importedWorkspace(state),serialized=JSON.stringify(next),at=new Date().toISOString(),beforeId=IMPORT_ID+'-before',afterId=IMPORT_ID+'-after';
   validateState(next);if(new TextEncoder().encode(serialized).length>1500000)return await fail(413,'حجم البيانات المستوردة يتجاوز حد المساحة.');
   const event=makeAudit({...context,revision:row.revision+1,date:at},'bulk','system','workspace','main','استيراد ملفات الإدارة',[],'success',{importId:IMPORT_ID,beforeSnapshot:beforeId,afterSnapshot:afterId,sources:next.importManifest!.sources,counts:next.importManifest!.counts});
   const result=await env.DB.batch([
    env.DB.prepare('INSERT OR IGNORE INTO workspace_snapshots (id,workspace_id,revision,created_at,reason,state) SELECT ?,id,revision,?,?,state FROM workspaces WHERE id=? AND revision=?').bind(beforeId,at,'قبل استيراد Excel','main',row.revision),
    env.DB.prepare('UPDATE workspaces SET state=?,revision=revision+1 WHERE id=? AND revision=?').bind(serialized,'main',row.revision),
    env.DB.prepare('INSERT OR IGNORE INTO workspace_snapshots (id,workspace_id,revision,created_at,reason,state) SELECT ?,id,revision,?,?,state FROM workspaces WHERE id=? AND revision=?').bind(afterId,at,JSON.stringify({action:'استيراد Excel',counts:next.importManifest!.counts}),'main',row.revision+1),
    insertAudit(env.DB,event,true)
   ]);
   if(!result[1].meta?.changes)return await fail(409,'تزامن تعديل أثناء نقل البيانات. أعد التحميل.','conflict');
   row={...row,state:serialized,revision:row.revision+1};state=next;context.revision=row.revision;p=principalFor(state,identity,email,row.owner)!;
  }
  ensureApprovalHub(state);
  if((url.pathname==='/api/state'||url.pathname==='/api/approvals')&&req.method==='GET'){
   const next=structuredClone(state);if(tickApprovals(next)){
    const serialized=JSON.stringify(next);if(new TextEncoder().encode(serialized).length>1500000)return await fail(413,'مساحة سجل الموافقات ممتلئة.');
    const event=makeAudit({...context,revision:row.revision+1},'update','tasks','workspace','approval-reminders','تجديد مهل المعاملات وإشعارات التأخير',[],'success',{notifications:next.approvalHub!.notices.length-state.approvalHub!.notices.length});
    const result=await env.DB.batch([env.DB.prepare('UPDATE workspaces SET state=?,revision=revision+1 WHERE id=? AND revision=?').bind(serialized,'main',row.revision),insertAudit(env.DB,event,true)]);
    if(!result[0].meta?.changes)return await fail(409,'تزامن تحديث؛ أعد المحاولة.','conflict');state=next;row.revision++;context.revision=row.revision;
   }
  }
  if(url.pathname==='/api/approvals'){
   if(req.method==='GET')return json({state:visibleState(state,p),revision:row.revision,principal:p});
   if(req.method!=='POST')return await fail(405,'طريقة غير مدعومة.');const raw=await req.text();if(raw.length>1000000)return await fail(413,'المرفق أو الطلب كبير جدًا.');const body=JSON.parse(raw) as {revision:number;command:ApprovalCommand};
   if(body.revision!==row.revision)return await fail(409,'تغيرت البيانات، حدّث الصفحة قبل إعادة الإجراء.','conflict');
   const visibleFiles=fileReferences(visibleState(state,p));for(const ref of fileReferences(body.command))if(!visibleFiles.has(ref))return await fail(403,'المرفق غير متاح.','access_denied');
   let next:AppState;try{next=approvalCommand(state,body.command,p);}catch(e){return await fail(400,e instanceof Error?e.message:'إجراء غير صالح.');}
   next=await persistFiles(next,env.BUCKET) as AppState;const serialized=JSON.stringify(next);if(new TextEncoder().encode(serialized).length>1500000)return await fail(413,'بيانات المساحة تتجاوز الحد المتاح.');
   const events=stateAudit(state,next,{...context,revision:row.revision+1});
   const result=await env.DB.batch([env.DB.prepare('UPDATE workspaces SET state=?,revision=revision+1 WHERE id=? AND revision=?').bind(serialized,'main',row.revision),...events.map(e=>insertAudit(env.DB,e,true))]);
   if(!result[0].meta?.changes)return await fail(409,'سبق مستخدم آخر إلى تنفيذ الإجراء. حدّث الصفحة.','conflict');return json({state:visibleState(next,p),revision:row.revision+1,principal:p});
  }
  if(url.pathname==='/api/import-backup'&&req.method==='GET'){
   if(!p.owner)return await fail(403,'النسخة السابقة متاحة لمالك المساحة فقط.','access_denied');
   const snapshot=await env.DB.prepare('SELECT state FROM workspace_snapshots WHERE id=?').bind(IMPORT_ID+'-before').first<{state:string}>();
   if(!snapshot)return await fail(404,'لا توجد نسخة سابقة لهذا الاستيراد.');
   return new Response(snapshot.state,{headers:{'Content-Type':'application/json','Content-Disposition':'attachment; filename="basir-before-excel-import.json"','Cache-Control':'no-store'}});
  }

  if(initialized)await write(makeAudit(context,'initialize','system','workspace','main','مساحة العمل',[],'success',{sampleData:false,importId:IMPORT_ID,indicators:state.kpis.length,users:state.users.length}));
  const auditCookie=/\bbasir_audit_session=([a-f0-9-]{36})\b/.exec(req.headers.get('cookie')??'');if(auditCookie){const known=await env.DB.prepare("SELECT id FROM audit_events WHERE event='session_start' AND actor_id=? AND json_extract(payload,'$.sessionId')=? AND date>=? AND NOT EXISTS (SELECT 1 FROM audit_events WHERE event='logout' AND actor_id=? AND json_extract(payload,'$.sessionId')=?) LIMIT 1").bind(p.userId,auditCookie[1],new Date(Date.now()-28800000).toISOString(),p.userId,auditCookie[1]).first();if(known)context.sessionId=auditCookie[1];}
  if(url.pathname==='/api/audit'||url.pathname==='/api/audit/export'){
   if(req.method!=='GET')return await fail(405,'طريقة الطلب غير مدعومة.');if(!hasModule(state,p,'settings'))return await fail(403,'عرض سجل التدقيق يتطلب صلاحية الإعدادات.','access_denied');
   if(url.pathname.endsWith('/export')){const stream=auditCSV(env.DB,url.searchParams,async result=>{await write(makeAudit(context,result.outcome==='ready'?'export_ready':result.outcome==='cancelled'?'export_cancelled':'error','audit','report','audit-csv','سجل التدقيق',[],result.outcome==='ready'?'success':'failed',{rows:result.rows,reason:result.reason??'',stage:result.outcome}));});await write(makeAudit(context,'export','audit','report','audit-csv','سجل التدقيق',[],'success',{format:'CSV',filters:Object.fromEntries(url.searchParams)}));return new Response(stream,{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="basir-audit.csv"','Cache-Control':'no-store'}});}
   return json(await queryAudit(env.DB,url.searchParams));
  }
  if(url.pathname.startsWith('/api/files/')&&req.method==='GET'){
   const key=url.pathname.slice(11);if(!/^[a-f0-9]{64}$/.test(key)||p.role!=='admin'&&!fileReferences(visibleState(state,p)).has(url.pathname))return await fail(403,'المرفق غير متاح لهذا الحساب','access_denied');const file=await env.BUCKET.get(key);if(!file)return await fail(404,'المرفق غير موجود');
   await write(makeAudit(context,'file_access','files','file',key,file.customMetadata?.name??'مرفق',[],'success',{contentType:file.httpMetadata?.contentType??'',httpStatus:200}));return new Response(file.body,{headers:{'Content-Type':file.httpMetadata?.contentType??'application/octet-stream','Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(file.customMetadata?.name??'attachment'),'X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store'}});
  }
  if(url.pathname==='/api/events'&&req.method==='POST'){
   const raw=await req.text();if(raw.length>16000)return await fail(413,'بيانات الحدث كبيرة جدًا.');const body=JSON.parse(raw),event=String(body.event??'');if(!['view','view_entity','export','filter','logout','error'].includes(event))return await fail(400,'نوع الحدث غير مدعوم.');
   const page=String(body.page??'strategy');if(!pages.has(page))return await fail(400,'اسم الصفحة غير صالح.');const entityType=['kpi','objective','program','initiative','request','model','report','page'].includes(body.entityType)?body.entityType:'page',entityId=String(body.entityId??page).slice(0,150);
   if(entityType==='kpi'&&!visibleState(state,p).kpis.some(k=>k.id===entityId))return await fail(403,'عرض المؤشر غير مصرح.','access_denied');
   const e=makeAudit({...context,source:'client',route:'/#'+page+(typeof body.section==='string'?'/'+body.section.replace(/[^a-z-]/g,'').slice(0,40):'')},event,page==='dashboard'?'reports':page==='planner'?'strategy':page,entityType,entityId,String(entityType==='kpi'?state.kpis.find(k=>k.id===entityId)?.name??entityId:body.entityName??pageLabels[entityId]??entityId).slice(0,300),[],'reported',body.details&&typeof body.details==='object'?body.details:{});await write(e);const response=json({id:e.id,requestId});if(event==='logout')response.headers.set('Set-Cookie','basir_audit_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0');return response;
  }
  if(url.pathname==='/api/state'&&req.method==='GET'){
   const knownSession=!!context.sessionId;if(!context.sessionId){context.sessionId=crypto.randomUUID();await write(makeAudit(context,'session_start','identity','user',p.userId,p.name,[],'success',{browser:(req.headers.get('user-agent')??'').slice(0,300)}));}
   await write(makeAudit(context,'read','system','workspace','main','مساحة العمل',[],'success',{sessionId:context.sessionId}));
   const events=await env.DB.prepare('SELECT * FROM audit_events ORDER BY date DESC,sequence DESC,id DESC LIMIT 100').all();const result=json({state:visibleState({...state,audit:[...events.results.map(decodeAudit),...state.audit]},p),revision:row.revision,principal:p});if(!knownSession)result.headers.set('Set-Cookie','basir_audit_session='+context.sessionId+'; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=28800');return result;
  }
  if(url.pathname==='/api/state'&&req.method==='PUT'){
   if(Number(req.headers.get('content-length')??0)>10000000)return await fail(413,'حجم الطلب يتجاوز الحد المسموح');const raw=await req.text();if(raw.length>10000000)return await fail(413,'حجم الطلب كبير جدًا');const body=JSON.parse(raw) as {state:AppState;revision:number;action:string};
   if(body.revision!==row.revision)return await fail(409,'تم تعديل البيانات من جلسة أخرى. أعد التحميل ثم حاول مجددًا.','conflict',{currentRevision:row.revision,submittedRevision:body.revision});validateState(body.state);
   const visibleFiles=fileReferences(visibleState(state,p));for(const path of fileReferences(body.state))if(!visibleFiles.has(path)){if(p.role!=='admin'||!await env.BUCKET.get(path.slice(11)))return await fail(403,'إسناد مرفق غير مصرح','access_denied');}
   let authorized:AppState;try{authorized=authorizeUpdate(state,body.state,p);}catch(e){let attempted:Audit[]=[];try{attempted=stateAudit(state,body.state,context);}catch{}const target=attempted[0];await write(makeAudit(context,'access_denied',target?.module??'system',target?.entityType??'workspace',target?.entityId??'main',target?.entityName??'محاولة تعديل',[],'denied',{reason:e instanceof Error?e.message:'تعديل غير مصرح.',attempted:attempted.map(v=>({entityId:v.entityId,event:v.event,fields:v.changes?.map(c=>c.field)}))}));return json({error:e instanceof Error?e.message:'تعديل غير مصرح.',requestId},403);}
   const uploads:{key:string;name:string;size:number;mime:string}[]=[];const next=await persistFiles(authorized,env.BUCKET,uploads) as AppState;for(const file of uploads)await write(makeAudit(context,'upload','files','file',file.key,file.name,[],'success',{size:file.size,mime:file.mime,stage:'stored',reference:'/api/files/'+file.key}));next.audit=state.audit;const serialized=JSON.stringify(next);if(new TextEncoder().encode(serialized).length>1500000)return await fail(413,'بيانات المساحة تتجاوز الحد المسموح لهذه النسخة.');
   const events=stateAudit(state,next,{...context,revision:row.revision+1,date:new Date().toISOString()}).map(e=>({...e,details:{...e.details,clientDescription:String(body.action??'').slice(0,500)}}));
   const results=await env.DB.batch([env.DB.prepare('UPDATE workspaces SET state = ?, revision = revision + 1 WHERE id = ? AND revision = ?').bind(serialized,'main',row.revision),...events.map(e=>insertAudit(env.DB,e,true))]);if(!results[0].meta?.changes)return await fail(409,'تعارض في الحفظ. أعد تحميل البيانات.','conflict');
   const recent=await env.DB.prepare('SELECT * FROM audit_events ORDER BY date DESC,id DESC LIMIT 100').all();next.audit=[...recent.results.map(decodeAudit),...state.audit];return json({state:visibleState(next,p),revision:row.revision+1,principal:p,events:events.map(e=>e.id)});
  }
  return await fail(404,'المسار غير موجود');
 }catch(e){const message=e instanceof Error?e.message:'تعذر تنفيذ العملية';try{return await fail(400,message);}catch{console.error('Audit storage failed',requestId);return json({error:'تعذر الوصول إلى التخزين. لم تؤكد العملية.',requestId},503);}}
}};
