import test from 'node:test';
import assert from 'node:assert/strict';
import {principalFor} from '../server/authorization.ts';
import {seed} from '../src/lib/domain.ts';
import {upgrade} from '../src/lib/manual.ts';
import {approvalCommand,validateApprovalConfig} from '../src/lib/approval-hub.ts';
import {roleChoices,roleDeletionBlockers,userPermissionName,permissionName,ADMIN_PERMISSION} from '../src/lib/user-roles.ts';
import {prepareTrialWorkspace,trialChoices,trialIdentity} from '../src/lib/trial-mode.ts';

const admin={userId:'TRIAL-'+ADMIN_PERMISSION,name:'مشرف النظام',role:'admin'};
const configure=(s:ReturnType<typeof prepareTrialWorkspace>,config:NonNullable<typeof s.approvalHub>['config'])=>prepareTrialWorkspace(approvalCommand(s,{type:'configure',config},admin));

test('adding, renaming and deleting a role keeps every derived choice and trial identity in sync',()=>{
 let s=prepareTrialWorkspace(upgrade(seed()));
 const config=structuredClone(s.approvalHub!.config);config.roles.push({id:'quality',name:'مراجع الجودة'});s=configure(s,config);
 assert.deepEqual(roleChoices(s),trialChoices(s));assert.equal(roleChoices(s).length,9);
 assert.equal(s.users.find(u=>u.id==='TRIAL-quality')!.name,'مراجع الجودة');
 const renamed=structuredClone(s.approvalHub!.config);renamed.roles.find(r=>r.id==='quality')!.name='مراجع الحوكمة';s=configure(s,renamed);
 assert.equal(userPermissionName(s,s.users.find(u=>u.id==='TRIAL-quality')!),'مراجع الحوكمة');
 assert.equal(trialIdentity(s,'quality').name,'مراجع الحوكمة');assert.ok(!JSON.stringify(roleChoices(s)).includes('مراجع الجودة'));
 const deleted=structuredClone(s.approvalHub!.config);deleted.roles=deleted.roles.filter(r=>r.id!=='quality');assert.deepEqual(roleDeletionBlockers(s,'quality',deleted),[]);s=configure(s,deleted);
 assert.equal(roleChoices(s).length,8);assert.ok(!roleChoices(s).some(r=>r.value==='quality'));assert.ok(!s.users.some(u=>u.approvalRoleId==='quality'));assert.throws(()=>trialIdentity(s,'quality'));
 assert.deepEqual(roleChoices(s),trialChoices(s));
});

test('admin is protected and role deletion cannot leave users, paths or pending cases without a role',()=>{
 let s=prepareTrialWorkspace(upgrade(seed()));assert.ok(roleDeletionBlockers(s,ADMIN_PERMISSION).length);
 assert.ok(roleDeletionBlockers(s,'owner').some(r=>r.includes('مراحل')));
 s.manual!.element.lock=false;const a=trialIdentity(s,'ambassador');s=approvalCommand(s,{type:'start',kind:'update',kpiId:s.kpis[0].id,period:'2026-Q4',send:true,payload:{note:'قيمة تجريبية',x:90,y:100}},{userId:a.id,name:a.name,role:a.role});
 const next=structuredClone(s.approvalHub!.config);next.roles=next.roles.filter(r=>r.id!=='planning');for(const path of Object.values(next.paths))for(const stage of path)if(stage.roleId==='planning')stage.roleId='reports';
 s.users.push({id:'real-planner',name:'Planner',email:'planner@example.test',group:'',approvalRoleId:'planning'});
 assert.ok(roleDeletionBlockers(s,'planning',next).some(r=>r.includes('المستخدمين')));assert.throws(()=>validateApprovalConfig(next,s),/مرتبطة بمستخدمين/);
 const removeOwner=structuredClone(s.approvalHub!.config);removeOwner.roles=removeOwner.roles.filter(r=>r.id!=='owner');for(const path of Object.values(removeOwner.paths))for(const stage of path)if(stage.roleId==='owner')stage.roleId='reports';
 assert.ok(roleDeletionBlockers(s,'owner',removeOwner).some(r=>r.includes('الجارية')));assert.throws(()=>validateApprovalConfig(removeOwner,s),/معاملة جارية/);
});

test('live names follow the catalogue while historical role snapshots remain intact',()=>{
 let s=prepareTrialWorkspace(upgrade(seed()));s.manual!.element.lock=false;const a=trialIdentity(s,'ambassador');s=approvalCommand(s,{type:'start',kind:'update',kpiId:s.kpis[0].id,period:'2026-Q4',send:true,payload:{note:'قراءة للتحقق',x:90,y:100}},{userId:a.id,name:a.name,role:a.role});
 const snapshot=structuredClone(s.approvalHub!.cases[0].config),config=structuredClone(s.approvalHub!.config);config.roles.find(r=>r.id==='owner')!.name='مالك المؤشر المؤسسي';s=configure(s,config);
 assert.equal(permissionName(s,'owner'),'مالك المؤشر المؤسسي');assert.deepEqual(s.approvalHub!.cases[0].config,snapshot);
 for(const id of ['admin','officer',ADMIN_PERMISSION]){const invalid=structuredClone(s.approvalHub!.config);invalid.roles.push({id,name:'دور محجوز'});assert.throws(()=>validateApprovalConfig(invalid,s));}
});


test('organizational groups never override a directly assigned role',()=>{
 const s=prepareTrialWorkspace(upgrade(seed())),u=s.users.find(u=>u.approvalRoleId==='planning')!;
 s.groups!.find(g=>g.name==='Admin')!.memberIds.push(u.id);u.role='admin';
 const p=principalFor(s,'planner-id',u.email,'different-owner')!;
 assert.equal(p.role,'officer');assert.equal(userPermissionName(s,u),'قائد فريق التخطيط');
});
