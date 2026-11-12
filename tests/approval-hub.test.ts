import test from 'node:test';import assert from 'node:assert/strict';
import {seed,type AppState} from '../src/lib/domain.ts';import {upgrade,snapshotModel} from '../src/lib/manual.ts';
import {ensureApprovalHub,approvalCommand,businessDue,tickApprovals,reportIndicators,approvalChangeTypes,validateApprovalConfig,type ApprovalKind,type ApprovalActor} from '../src/lib/approval-hub.ts';
import {authorizeUpdate,visibleState} from '../server/authorization.ts';
const start='2026-11-12T07:00:00.000Z';
function fixture(){const s=ensureApprovalHub(upgrade(seed()));s.manual!.element.lock=false;const h=s.approvalHub!;for(const r of h.config.roles){s.users.push({id:r.id,name:r.name,email:r.id+'@test.local',group:'Members',role:'officer',approvalRoleId:r.id,active:true});}s.kpis[0].owner='مالك المؤشر';s.kpis[0].officer='سفير الأداء';return s;}
const actor=(id:string):ApprovalActor=>({userId:id,name:id,role:'officer'});const admin:ApprovalActor={userId:'USR-03',name:'Admin',role:'admin'};
function create(s:AppState,kind:ApprovalKind='update'){return approvalCommand(s,{type:'start',kind,kpiId:kind==='report'?undefined:s.kpis[0].id,period:'2026-Q4'},kind==='report'?{...actor('representative'),role:'admin'}:actor('ambassador'),start);}
function send(s:AppState,payload:any={note:'Proof',x:95,y:100}){const c=s.approvalHub!.cases.at(-1)!;return approvalCommand(s,{type:'submit',id:c.id,payload},c.kind==='report'?{...actor('representative'),role:'admin'}:actor('ambassador'),start);}
function accept(s:AppState,id:string,decision:'accept'|'reject'|'comment'='accept',now='2026-11-15T07:00:00.000Z'){return approvalCommand(s,{type:'decide',id:s.approvalHub!.cases.at(-1)!.id,decision,note:'Reviewed'},actor(id),now);}
test('defaults match all four approved paths, planning handles changes and authority is comments only',()=>{const h=fixture().approvalHub!;assert.deepEqual(h.config.paths.update.map(v=>v.days),[3,2,3,2,2]);assert.deepEqual(h.config.paths.change.map(v=>v.roleId),['ambassador','owner','representative','planning','director']);assert.deepEqual(h.config.paths.plan.map(v=>v.roleId),['ambassador','owner','representative','director']);assert.equal(h.config.paths.report[2].action,'comment');assert.ok(h.config.paths.change.every(v=>v.days===0));});
test('business-day deadlines skip Friday, Saturday and configured holidays at Riyadh arrival time',()=>{const c=fixture().approvalHub!.config;assert.equal(businessDue(start,2,c),'2026-11-16T07:00:00.000Z');c.holidays=['2026-11-15'];assert.equal(businessDue(start,2,c),'2026-11-17T07:00:00.000Z');assert.equal(businessDue(start,0,c),undefined);});
test('late stages repeatedly notify previous role and indicator owner without approval or duplicates',()=>{let s=send(create(fixture()));s=accept(s,'owner','accept',start);const c=s.approvalHub!.cases[0];assert.equal(c.stage,2);assert.equal(c.dueAt,'2026-11-17T07:00:00.000Z');assert.equal(tickApprovals(s,'2026-11-23T07:00:00.000Z'),true);const notices=s.approvalHub!.notices.filter(n=>n.id.includes(':'));assert.equal(notices.length,2);assert.deepEqual(notices[0].recipients,['owner']);assert.ok(notices[0].text.includes('ممثل إدارة الأداء المؤسسي'));assert.equal(c.stage,2);assert.equal(c.status,'pending');assert.equal(c.dueAt,'2026-11-25T07:00:00.000Z');assert.equal(tickApprovals(s,'2026-11-23T07:00:00.000Z'),false);});
test('rejection returns directly to preparer and resubmission restarts review, keeping all historical payloads',()=>{let s=send(create(fixture()));s=accept(s,'owner');s=accept(s,'representative','reject');const c=s.approvalHub!.cases[0];assert.equal(c.status,'returned');assert.equal(c.stage,0);const before=s.kpis[0].readings.length;s=send(s,{note:'Corrected',x:82,y:100});assert.equal(s.approvalHub!.cases[0].stage,1);assert.equal(s.approvalHub!.cases[0].cycle,2);assert.equal(s.kpis[0].readings.length,before);assert.equal(s.approvalHub!.cases[0].history.filter(e=>e.action==='submit').length,2);assert.equal(s.approvalHub!.cases[0].history.find(e=>e.action==='submit')!.payload!.x,95);});
test('only assigned current reviewer can act; final approval applies the frozen submitted measurement once',()=>{let s=send(create(fixture()));assert.throws(()=>accept(s,'director'),/المرحلة الحالية/);assert.throws(()=>approvalCommand(s,{type:'decide',id:s.approvalHub!.cases[0].id,decision:'accept',note:'admin bypass'},admin),/المرحلة الحالية/);s=accept(s,'owner');s=accept(s,'representative');s=accept(s,'reports');s.kpis[0].formula='direct';s=accept(s,'director');assert.equal(s.approvalHub!.cases[0].status,'approved');assert.equal(s.kpis[0].readings.find(r=>r.period==='2026-Q4')!.value,95);assert.throws(()=>accept(s,'director'));});
test('report authority can only comment; frozen rows are retained and rejection returns to report author',()=>{let s=send(create(fixture(),'report'),{note:'Report',reportIds:['KPI-001']});const rows=structuredClone(s.approvalHub!.cases[0].payload.reportRows);s=accept(s,'reports');assert.throws(()=>accept(s,'authority'),/مرئيات/);assert.throws(()=>accept(s,'authority','reject'),/مرئيات/);s=accept(s,'authority','comment');s=accept(s,'director','reject');assert.deepEqual(s.approvalHub!.cases[0].assignees[0],['representative']);s=send(s,{note:'Second report',reportIds:['KPI-001']});s=accept(s,'reports');s=accept(s,'authority','comment');s.kpis[0].name='Changed after capture';s=accept(s,'director');assert.deepEqual(s.approvalHub!.cases[0].payload.reportRows,rows);assert.equal(s.approvalHub!.cases[0].status,'approved');});
test('plans are not executable before final approval and changes do not affect approved historic targets',()=>{let s=send(create(fixture(),'plan'),{note:'Plan',title:'Fix data',owner:'Team',due:'2026-12-01'});assert.equal(s.kpis[0].correctivePlans?.length??0,0);s=accept(s,'owner');s=accept(s,'representative');s=accept(s,'director');assert.equal(s.kpis[0].correctivePlans![0].status,'open');let t=send(create(fixture(),'change'),{note:'Raise target',changeType:'target',patch:{target:110}});const readings=structuredClone(t.kpis[0].readings);t=accept(t,'owner');t=accept(t,'representative');assert.throws(()=>accept(t,'reports'));t=accept(t,'planning');t=accept(t,'director');assert.equal(t.kpis[0].target,110);assert.deepEqual(t.kpis[0].readings,readings);});
test('configuration and reassignment require admin, active paths retain snapshots and role deletion is checked',()=>{let s=create(fixture());const config=structuredClone(s.approvalHub!.config);config.roles.find(r=>r.id==='owner')!.name='Renamed role';assert.throws(()=>approvalCommand(s,{type:'configure',config},actor('ambassador')),/مشرف/);s=approvalCommand(s,{type:'configure',config},admin,start);assert.equal(s.approvalHub!.cases[0].config.roles.find(r=>r.id==='owner')!.name,'مالك المؤشر');assert.equal(s.approvalHub!.config.roles.find(r=>r.id==='owner')!.name,'Renamed role');const invalid=structuredClone(config);invalid.roles=invalid.roles.filter(r=>r.id!=='owner');assert.throws(()=>validateApprovalConfig(invalid,s));s.users.find(u=>u.id==='USR-03')!.approvalRoleId='owner';s.users.find(u=>u.id==='owner')!.active=false;s=ensureApprovalHub(s);assert.deepEqual(s.approvalHub!.cases[0].assignees[1],['USR-03']);});
test('generic workspace save cannot forge approval history or approved readings; unrelated users cannot see cases',()=>{const s=send(create(fixture()));const principal={...admin,identity:'admin',email:'admin@example.com',role:'admin' as const,owner:true};const forged=structuredClone(s);forged.approvalHub!.cases[0].status='approved';assert.throws(()=>authorizeUpdate(s,forged,principal),/مسارات الموافقات/);const other=structuredClone(s);other.kpis[0].readings[0].value=999;assert.throws(()=>authorizeUpdate(s,other,principal),/المرحلة النهائية/);assert.equal(visibleState(s,{userId:'unrelated',name:'Nobody',identity:'none',email:'none@test.local',role:'officer',owner:false}).approvalHub!.cases.length,0);});
import {DatabaseSync} from 'node:sqlite';import {readFileSync,readdirSync} from 'node:fs';import worker from '../server/worker.ts';
test('HTTP approval commands persist atomic decisions, reject stale replay and enforce identity independently of body',async()=>{
 const sql=new DatabaseSync(':memory:');for(const file of readdirSync(new URL('../drizzle/',import.meta.url)).filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync(new URL('../drizzle/'+file,import.meta.url),'utf8'));
 const initial=fixture();sql.prepare('INSERT INTO workspaces(id,owner,state,revision) VALUES(?,?,?,?)').run('main','owner-identity',JSON.stringify(initial),1);
 const prepare=(q:string)=>{let values:any[]=[];const st={bind(...v:any[]){values=v;return st;},async first(){return sql.prepare(q).get(...values)??null;},async all(){return {results:sql.prepare(q).all(...values)};},async run(){return {meta:sql.prepare(q).run(...values)};}};return st;};const env={DB:{prepare,async batch(st:any[]){sql.exec('BEGIN');try{const r=[];for(const v of st)r.push(await v.run());sql.exec('COMMIT');return r;}catch(e){sql.exec('ROLLBACK');throw e;}}},BUCKET:{async put(){},async get(){return null;}}} as any;
 const endpoint='https://basir.test/api/approvals';const post=(id:string,revision:number,command:any)=>worker.fetch(new Request(endpoint,{method:'POST',headers:{'oai-authenticated-user-id':id,'oai-authenticated-user-email':id+'@test.local',origin:'https://basir.test','Content-Type':'application/json'},body:JSON.stringify({revision,command,role:'admin',actorId:'director'})}),env);
 assert.equal((await worker.fetch(new Request(endpoint),env)).status,401);
 const created=await post('ambassador',1,{type:'start',kind:'update',kpiId:'KPI-001',period:'2026-Q4',send:true,payload:{note:'Proof',x:96,y:100}});assert.equal(created.status,200);const body=await created.json() as any;const id=body.state.approvalHub.cases[0].id;assert.equal(body.revision,2);
 const decision={type:'decide',id,decision:'accept',note:'Checked'};assert.equal((await post('director',2,decision)).status,400);const approved=await post('owner',2,decision);assert.equal(approved.status,200);assert.equal((await approved.json() as any).state.approvalHub.cases[0].stage,2);assert.equal((await post('owner',2,decision)).status,409);
 const stored=JSON.parse((sql.prepare('SELECT state FROM workspaces WHERE id=?').get('main') as any).state);assert.equal(stored.approvalHub.cases[0].history.filter((h:any)=>h.action==='accept').length,1);assert.equal(stored.approvalHub.cases[0].history.at(-1).actor,'owner');assert.ok((sql.prepare("SELECT count(*) AS n FROM audit_events WHERE entity_type='approvalCase'").get() as any).n>=2);sql.close();
});

test('owner-role assignment receives lateness even when imported owner is an organizational name',()=>{let s=fixture();s.kpis[0].owner='Organizational unit';s=send(create(s));s=accept(s,'owner','accept',start);s=accept(s,'representative','accept',start);tickApprovals(s,'2026-11-16T07:00:00.000Z');const notice=s.approvalHub!.notices.find(n=>n.id.includes(':'))!;assert.deepEqual(new Set(notice.recipients),new Set(['representative','owner']));});


test('report creation freezes selected accessible scope and allows distinct authors or scopes',()=>{
 let s=fixture();const a={...actor('representative'),role:'admin'};const ids=s.kpis.slice(0,2).map(k=>k.id);
 const startReport=(state:AppState,reportIds:string[],who=a)=>approvalCommand(state,{type:'start',kind:'report',period:'2026-Q4',payload:{note:'',reportIds}},who,start);
 s=startReport(s,[ids[0]]);assert.deepEqual(s.approvalHub!.cases.at(-1)!.payload.reportIds,[ids[0]]);
 assert.throws(()=>startReport(s,[ids[0]]),/مماثلة/);
 s=startReport(s,[ids[1]]);assert.equal(s.approvalHub!.cases.length,2);
 s.users.push({...s.users.find(u=>u.id==='representative')!,id:'representative-2'});
 s=startReport(s,[ids[0]],{...a,userId:'representative-2'});assert.equal(s.approvalHub!.cases.length,3);
 assert.throws(()=>startReport(s,[]),/غير متاحة/);assert.throws(()=>startReport(s,['missing']),/غير متاحة/);
 assert.throws(()=>approvalCommand(s,{type:'start',kind:'report',period:'2026-Q5'},a,start),/فترة/);
});

test('report scope respects element permissions and rejects explicit unauthorized indicators',()=>{
 const s=fixture(),a=actor('representative'),allowed=s.kpis[0].id,blocked=s.kpis[1].id;
 s.groups!.push({id:'limited-report',name:'Limited',active:true,memberIds:[a.userId]});s.manual!.elementAccess={'limited-report':[allowed]};
 assert.deepEqual(reportIndicators(s,a.userId,a.role),[allowed]);
 const created=approvalCommand(s,{type:'start',kind:'report',period:'2026-Q4'},a,start);
 assert.deepEqual(created.approvalHub!.cases.at(-1)!.payload.reportIds,[allowed]);
 assert.throws(()=>approvalCommand(s,{type:'start',kind:'report',period:'2026-Q4',payload:{note:'',reportIds:[blocked]}},a,start),/غير متاحة/);
});

test('approval calendar and corrective plans reject nonexistent dates but accept leap day',()=>{
 const s=fixture(),config=structuredClone(s.approvalHub!.config);
 for(const due of ['2026-02-30','2026-13-01','2026-02-29']){
  config.holidays=[due];assert.throws(()=>validateApprovalConfig(config,s),/تقويم/);
  assert.throws(()=>send(create(s,'plan'),{note:'Plan',title:'Fix',owner:'Team',due}),/موعد/);
 }
 config.holidays=['2028-02-29'];assert.doesNotThrow(()=>validateApprovalConfig(config,s));
 assert.doesNotThrow(()=>send(create(s,'plan'),{note:'Plan',title:'Fix',owner:'Team',due:'2028-02-29'}));
});

test('change fields use the indicator strategy model in both form choices and approval validation',()=>{
 const s=snapshotModel(fixture()),m=s.manual!,base=m.models![0];
 m.models!.push({...structuredClone(base),id:'custom-changes',configuration:{...structuredClone(base.configuration!),changeTypes:[{id:'rename-only',name:'Rename',english:'Rename',active:true,fields:['name']}]}});
 m.strategies.find(v=>v.id===(s.kpis[0].strategyId??'STR-1'))!.modelId='custom-changes';
 assert.deepEqual(approvalChangeTypes(s,s.kpis[0]).map(t=>t.id),['rename-only']);
 assert.doesNotThrow(()=>send(create(s,'change'),{note:'Rename',changeType:'rename-only',patch:{name:'Updated'}}));
 assert.throws(()=>send(create(s,'change'),{note:'Change',changeType:'target',patch:{target:120}}),/غير مسموحة/);
});
