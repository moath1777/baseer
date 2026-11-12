import {workflowSteps} from './manual.ts';
import type { AppState } from './domain';
export type UserGroup = { id:string; name:string; active:boolean; memberIds:string[] };
export const defaultGroupNames=['Admin','Performance team','Performance team Directors','Strategic Team Directors','Sector Vice President','Strategic Vice President',"Minister’s Deputy",'Strategic Team','Ambassador','ملاك المؤشرات'];
export function migrateGroups(s:AppState):AppState {
 if(s.groups)return s;
 const groups:UserGroup[]=defaultGroupNames.map((name,i)=>({id:`GRP-${i+1}`,name,active:true,memberIds:[]}));
 for(const u of s.users){const alias:Record<string,string>={'المشرفون':'Admin','سفراء الأداء':'Ambassador'};const name=alias[u.group]??u.group;if(!name)continue;let group=groups.find(g=>g.name===name);if(!group){group={id:`GRP-${groups.length+1}`,name,active:true,memberIds:[]};groups.push(group);}group.memberIds.push(u.id);}
 return {...s,groups};
}
export function saveGroup(s:AppState,group:UserGroup):AppState {
 const name=group.name.trim();if(!name)throw new Error('أدخل اسم المجموعة.');
 const groups=s.groups??[];if(groups.some(g=>g.id!==group.id&&g.name.trim().toLocaleLowerCase()===name.toLocaleLowerCase()))throw new Error('اسم المجموعة مستخدم بالفعل. اختر اسمًا مميزًا.');
 const clean={...group,name,memberIds:[...new Set(group.memberIds)].filter(id=>s.users.some(u=>u.id===id))};
 return {...s,groups:groups.some(g=>g.id===group.id)?groups.map(g=>g.id===group.id?clean:g):[...groups,clean]};
}
export function deleteGroup(s:AppState,id:string):AppState{
 const models=s.manual?.models??[];
 const workflows=[...(s.manual?[s.manual.workflow]:[]),...models.flatMap(m=>m.configuration?.workflow?[m.configuration.workflow]:[]),...s.requests.filter(r=>r.status==='pending'&&r.workflow).map(r=>r.workflow!)];
 if(workflows.some(workflow=>workflowSteps({...s,manual:{...s.manual!,workflow}}).some(step=>step.groupId===id)))throw new Error('المجموعة مستخدمة في مسار موافقات. أعد إسناد المسار قبل حذفها.');
 const next=structuredClone(s);next.groups=(next.groups??[]).filter(g=>g.id!==id);
 const m=next.manual;if(m){
  m.access={settings:m.access.settings.filter(g=>g!==id),builder:m.access.builder.filter(g=>g!==id)};
  if(m.elementAccess)delete m.elementAccess[id];
  for(const advanced of [m.advanced,...(m.models??[]).map(model=>model.advanced)])if(advanced?.permissions)for(const key of Object.keys(advanced.permissions))advanced.permissions[key]=advanced.permissions[key].filter(g=>g!==id);
 }
 return next;
}
export function deleteUser(s:AppState,id:string):AppState{return {...s,users:s.users.filter(u=>u.id!==id),groups:(s.groups??[]).map(g=>({...g,memberIds:g.memberIds.filter(m=>m!==id)}))};}
