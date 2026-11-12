import type {AppState,Role} from './domain.ts';
import {ensureApprovalHub} from './approval-hub.ts';
import {ADMIN_PERMISSION} from './user-roles.ts';
export {ADMIN_PERMISSION};
export const TRIAL_KEY='basir-role-trial-workspace-v1';
export const TRIAL_ROLE_KEY='basir-role-trial-permission-v1';
export function trialChoices(s:AppState){return [{value:ADMIN_PERMISSION,label:'مشرف النظام'},...(s.approvalHub?.config.roles??[]).map(r=>({value:r.id,label:r.name}))];}
export function trialIdentity(s:AppState,permission:string){const choice=trialChoices(s).find(r=>r.value===permission);if(!choice)throw new Error('اختر صلاحية موجودة.');return {id:'TRIAL-'+permission,name:choice.label,role:(permission===ADMIN_PERMISSION?'admin':permission==='owner'?'owner':'officer') as Role,approvalRoleId:permission===ADMIN_PERMISSION?undefined:permission};}
/** Browser-only simulation. Never send this workspace or its actors to shared storage. */
export function prepareTrialWorkspace(input:AppState):AppState{
 const s=structuredClone(input),wasTrial=s.trialMode===true;s.trialMode=true;
 if(!wasTrial){s.users=[];s.audit=[];}else s.users=s.users.filter(u=>!u.trialActor);
 if(!s.approvalHub)ensureApprovalHub(s);
 for(const option of trialChoices(s)){const a=trialIdentity(s,option.value);s.users.push({...a,email:'trial-'+encodeURIComponent(option.value)+'@example.invalid',group:'',active:true,trialActor:true});}
 const ids=new Set(s.users.map(u=>u.id));for(const g of s.groups??[]){g.memberIds=g.memberIds.filter(id=>ids.has(id));if(g.name==='Admin'&&!g.memberIds.includes('TRIAL-'+ADMIN_PERMISSION))g.memberIds.push('TRIAL-'+ADMIN_PERMISSION);}
 ensureApprovalHub(s);return s;
}
export function mayOpenPage(page:string,role:Role){return !['planner','builder'].includes(page)||role==='admin';}
export function settingsView(role:Role){return role==='admin'?'administration':'password';}
export function validatePasswordForm(current:string,next:string,confirm:string){if(!current)throw new Error('أدخل كلمة المرور الحالية.');if(next.length<8)throw new Error('كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.');if(next===current)throw new Error('اختر كلمة مرور جديدة تختلف عن الحالية.');if(next!==confirm)throw new Error('تأكيد كلمة المرور غير مطابق.');}
