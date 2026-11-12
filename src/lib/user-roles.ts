import type {AppState,Role} from './domain.ts';
type User=AppState['users'][number];
export const ADMIN_PERMISSION='__admin';
/** The only catalogue for current permissions. Groups are independent membership lists. */
export function roleChoices(s:AppState){return [{value:ADMIN_PERMISSION,label:'مشرف النظام'},...(s.approvalHub?.config.roles??[]).map(r=>({value:r.id,label:r.name}))];}
export function permissionName(s:AppState,id:string,fallback='صلاحية سابقة'){return roleChoices(s).find(r=>r.value===id)?.label??fallback;}
export function roleDeletionBlockers(s:AppState,id:string,config=s.approvalHub?.config){
 const reasons:string[]=[];
 if(id===ADMIN_PERMISSION)reasons.push('مشرف النظام صلاحية أساسية لا يمكن حذفها.');
 if(s.users.some(u=>!u.trialActor&&u.approvalRoleId===id))reasons.push('غيّر صلاحية المستخدمين المرتبطين بها من بطاقاتهم قبل الحذف.');
 if(config&&Object.values(config.paths).some(path=>path.some(stage=>stage.roleId===id)))reasons.push('استبدل الصلاحية في مراحل المسارات قبل حذفها.');
 if(s.approvalHub?.cases.some(c=>c.status!=='approved'&&c.stages.some(st=>st.roleId===id)))reasons.push('أكمل المعاملات الجارية المرتبطة بالصلاحية قبل حذفها.');
 return reasons;
}

export function userPermission(s:AppState,u:User){return u.approvalRoleId||(u.role==='admin'?ADMIN_PERMISSION:'');}
export function userPermissionName(s:AppState,u:User){const id=userPermission(s,u);return permissionName(s,id,'غير محددة');}
/** Migrate explicit legacy memberships once; ambiguous memberships require an admin choice. */
export function migrateUserPermissions(s:AppState){const h=s.approvalHub;if(!h||h.userRoleVersion===1)return false;
 for(const u of s.users){if(u.approvalRoleId!==undefined)continue;if(u.role===undefined&&s.groups?.some(g=>g.active&&g.name==='Admin'&&g.memberIds.includes(u.id)))u.role='admin';const roles=h.config.roles.filter(r=>r.members?.includes(u.id));if(roles.length===1)u.approvalRoleId=roles[0].id;}
 h.config.roles=h.config.roles.map(r=>({id:r.id,name:r.name}));h.userRoleVersion=1;return true;
}
export function validateUserPermissions(s:AppState){for(const u of s.users)if(u.approvalRoleId!==undefined&&(typeof u.approvalRoleId!=='string'||!s.approvalHub?.config.roles.some(r=>r.id===u.approvalRoleId)))throw new Error('اختر صلاحية موجودة من قائمة الصلاحيات لكل مستخدم.');}
export function saveUserPermission(s:AppState,user:User,permission:string,groupIds:string[]){
 if(permission&&permission!==ADMIN_PERMISSION&&!s.approvalHub?.config.roles.some(r=>r.id===permission))throw new Error('الصلاحية المختارة غير موجودة.');
 const approvalRoleId=permission&&permission!==ADMIN_PERMISSION?permission:undefined;
 const role:Role=permission===ADMIN_PERMISSION?'admin':approvalRoleId==='owner'?'owner':'officer';
 const saved:User={...user,approvalRoleId,role};const next=structuredClone(s);
 next.users=next.users.some(u=>u.id===saved.id)?next.users.map(u=>u.id===saved.id?saved:u):[...next.users,saved];
 next.groups=next.groups?.map(g=>{const selected=g.name==='Admin'?permission===ADMIN_PERMISSION:groupIds.includes(g.id);return {...g,memberIds:selected?[...new Set([...g.memberIds,saved.id])]:g.memberIds.filter(id=>id!==saved.id)};});
 validateUserPermissions(next);return next;
}
