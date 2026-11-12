import test from 'node:test';
import assert from 'node:assert/strict';
import {importedWorkspace} from '../server/import-workspace.ts';
import {upgrade,trackingPeriods} from '../src/lib/manual.ts';
import {prepareTrialWorkspace,trialChoices,trialIdentity} from '../src/lib/trial-mode.ts';
import {elementAccess} from '../src/lib/permissions.ts';
import {ensureApprovalHub,approvalCommand,approvalResponsibilities,canStartApproval,canPrepareCase,canDecideCase,needsApprovalAction,canExecutePlan,type ApprovalKind,type ApprovalPayload} from '../src/lib/approval-hub.ts';
import {authorizeUpdate,visibleState} from '../server/authorization.ts';

function fixture(){const s=prepareTrialWorkspace(upgrade(importedWorkspace()));s.manual!.element.lock=false;return s;}
const actor=(s:ReturnType<typeof fixture>,role:string)=>{const a=trialIdentity(s,role);return {userId:a.id,name:a.name,role:a.role};};
const period='2026-Q4';
function payload(kind:ApprovalKind,kpiId:string):ApprovalPayload{return {note:'مراجعة مصفوفة الصلاحيات',...(kind==='update'?{x:42}:kind==='change'?{changeType:'target',patch:{target:123}}:kind==='plan'?{title:'معالجة تأخر استكمال البيانات',owner:'سفير الأداء',due:'2026-12-31'}:{reportIds:[kpiId]})};}

test('all seven trial roles receive the exact configured responsibilities and imported indicators without administrator impersonation',()=>{
 const s=fixture();assert.equal(s.kpis.length,357);assert.equal(s.workTasks!.length,250);
 for(const choice of trialChoices(s)){const a=actor(s,choice.value),rows=approvalResponsibilities(s,a.userId);assert.equal(s.kpis.filter(k=>elementAccess(s,a.userId,a.role,k.id)).length,357);
  for(const kind of ['update','change','plan','report'] as ApprovalKind[]){const stages=s.approvalHub!.config.paths[kind];assert.deepEqual(rows.filter(r=>r.kind===kind).map(r=>r.stage.action),stages.filter(st=>st.roleId===choice.value).map(st=>st.action));assert.equal(canStartApproval(s,kind,a.userId,a.role),stages[0].roleId===choice.value);}
 }
 assert.equal(actor(s,'representative').role,'officer');assert.equal(canStartApproval(s,'report',actor(s,'representative').userId,'officer'),true);
});

for(const kind of ['update','change','plan','report'] as ApprovalKind[])test(`${kind}: switching roles follows each stage, rejects other actors, returns to author and applies only at final approval`,()=>{
 let s=fixture();const k=s.kpis.find(k=>!k.children?.length&&!k.expression&&k.formula==='direct'&&trackingPeriods(k).includes(period))!;assert.ok(k);
 const first=s.approvalHub!.config.paths[kind][0].roleId,preparer=actor(s,first),before=structuredClone(s.kpis.find(v=>v.id===k.id)!);
 s=approvalCommand(s,{type:'start',kind,kpiId:kind==='report'?undefined:k.id,period},preparer);let c=s.approvalHub!.cases.at(-1)!;const id=c.id;
 assert.equal(canPrepareCase(s,c,preparer.userId),true);s=approvalCommand(s,{type:'submit',id,payload:payload(kind,k.id)},preparer);c=s.approvalHub!.cases.at(-1)!;
 assert.deepEqual(s.kpis.find(v=>v.id===k.id),before);const reviewer=actor(s,c.stages[1].roleId);assert.equal(needsApprovalAction(s,c,reviewer.userId),true);
 s=approvalCommand(s,{type:'decide',id,decision:'reject',note:'أكمل البيانات وأعد الإرسال'},reviewer);c=s.approvalHub!.cases.at(-1)!;assert.equal(c.stage,0);assert.equal(c.status,'returned');assert.equal(needsApprovalAction(s,c,preparer.userId),true);
 s=approvalCommand(s,{type:'submit',id,payload:payload(kind,k.id)},preparer);assert.equal(s.approvalHub!.cases.at(-1)!.cycle,2);
 for(let stage=1;stage<s.approvalHub!.cases.at(-1)!.stages.length;stage++){
  c=s.approvalHub!.cases.at(-1)!;const current=actor(s,c.stages[stage].roleId);
  for(const choice of trialChoices(s)){const other=actor(s,choice.value);assert.equal(canDecideCase(s,c,other.userId),choice.value===c.stages[stage].roleId);if(other.userId!==current.userId)assert.throws(()=>approvalCommand(s,{type:'decide',id,decision:'accept',note:'تجاوز المرحلة'},other),/المرحلة الحالية/);}
  const decision=c.stages[stage].action==='comment'?'comment':'accept';if(decision==='comment'){assert.throws(()=>approvalCommand(s,{type:'decide',id,decision:'accept',note:'اعتماد غير مسموح'},current),/مرئيات/);assert.throws(()=>approvalCommand(s,{type:'decide',id,decision:'reject',note:'رفض غير مسموح'},current),/مرئيات/);}
  s=approvalCommand(s,{type:'decide',id,decision,note:decision==='comment'?'مرئيات حول القيم فقط':'تمت المراجعة'},current);
  if(stage<c.stages.length-1)assert.deepEqual(s.kpis.find(v=>v.id===k.id),before);
 }
 c=s.approvalHub!.cases.at(-1)!;assert.equal(c.status,'approved');assert.ok(c.history.some(h=>h.action==='reject'));assert.equal(c.history.filter(h=>h.action==='submit').length,2);
 if(kind==='update')assert.equal(s.kpis.find(v=>v.id===k.id)!.readings.find(r=>r.period===period)!.value,42);
 if(kind==='change')assert.equal(s.kpis.find(v=>v.id===k.id)!.target,123);
 if(kind==='plan'){assert.equal(s.kpis.find(v=>v.id===k.id)!.correctivePlans!.find(p=>p.id===id)!.status,'open');assert.equal(canExecutePlan(s,s.kpis.find(v=>v.id===k.id)!,id,preparer.userId,preparer.role),true);assert.equal(canExecutePlan(s,s.kpis.find(v=>v.id===k.id)!,id,actor(s,'authority').userId,'officer'),false);}
 if(kind==='report')assert.equal(c.payload.reportRows!.length,1);
 assert.equal(s.approvalHub!.cases.filter(c=>needsApprovalAction(s,c,preparer.userId)).length,0);
 const restored=prepareTrialWorkspace(upgrade(JSON.parse(JSON.stringify(s))));assert.equal(restored.approvalHub!.cases.at(-1)!.status,'approved');assert.deepEqual(restored.approvalHub!.cases.at(-1)!.history,JSON.parse(JSON.stringify(c.history)));
});

test('role changes and renames immediately update the matrix and permissions instead of relying on old role names',()=>{
 let s=fixture();const role=s.approvalHub!.config.roles.find(r=>r.id==='planning')!;role.name='قائد التخطيط المعدّل';const report=s.approvalHub!.config.paths.report;report[0].roleId='planning';s=prepareTrialWorkspace(s);
 assert.equal(canStartApproval(s,'report',actor(s,'planning').userId,'officer'),true);assert.equal(canStartApproval(s,'report',actor(s,'representative').userId,'officer'),false);assert.equal(approvalResponsibilities(s,actor(s,'planning').userId).filter(r=>r.kind==='report')[0].stage.action,'submit');
});

test('server prevents unrelated approval roles from marking corrective plans complete through ordinary saves',()=>{
 const s=ensureApprovalHub(upgrade(importedWorkspace())),user={id:'authority-member',name:'Authority',email:'authority@test.local',group:'',active:true,approvalRoleId:'authority',role:'officer' as const};s.users.push(user);s.kpis[0].correctivePlans=[{id:'approved-plan',title:'Approved plan',owner:'Execution team',due:'2026-12-31',status:'open'}];
 const principal={userId:user.id,name:user.name,email:user.email,identity:'authority-member',owner:false,role:'officer' as const},submitted=structuredClone(visibleState(s,principal));submitted.kpis[0].correctivePlans![0].status='done';assert.throws(()=>authorizeUpdate(s,submitted,principal),/مسؤول التنفيذ/);
});
