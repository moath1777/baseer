import {ADMIN_PERMISSION,permissionName,migrateUserPermissions} from './user-roles.ts';
import type {AppState,Attachment,KPI} from './domain.ts';
import {measure,performance} from './domain.ts';
import {evaluateFormula,trackingPeriods,isWindowOpen,withModel} from './manual.ts';
import {elementAccess} from './permissions.ts';
import {targetLabel,actualLabel} from './import-display.ts';
export type ApprovalKind='update'|'change'|'plan'|'report';
export const kindNames:Record<ApprovalKind,string>={update:'قيم أداء المؤشرات',change:'طلبات التغيير',plan:'الخطط التصحيحية',report:'اعتماد التقارير'};
export const actionNames={submit:'إعداد وإرسال',approve:'موافقة / رفض',review:'مراجعة / رفض',comment:'مرئيات فقط',final:'اعتماد نهائي / رفض'};
export type ApprovalRole={id:string;name:string;members?:string[];binding?:'members'|'owner'|'officer'};
export type ApprovalStage={id:string;roleId:string;action:keyof typeof actionNames;days:number};
export type ApprovalConfig={version:number;roles:ApprovalRole[];paths:Record<ApprovalKind,ApprovalStage[]>;weekend:number[];holidays:string[]};
export type ApprovalPayload={note:string;attachment?:Attachment;x?:number;y?:number;value?:number;target?:number;changeType?:string;patch?:Record<string,string|number>;title?:string;owner?:string;due?:string;reportIds?:string[];reportRows?:string[][]};
export type ApprovalEvent={id:string;at:string;actor:string;actorName:string;stage:number;action:string;note:string;cycle:number;attachment?:Attachment;payload?:ApprovalPayload};
export type ApprovalCase={id:string;kind:ApprovalKind;kpiId?:string;period:string;title:string;createdBy:string;submitter:string;createdAt:string;status:'draft'|'pending'|'returned'|'approved';stage:number;enteredAt:string;dueAt?:string;reminders:number;cycle:number;config:ApprovalConfig;stages:ApprovalStage[];assignees:string[][];payload:ApprovalPayload;history:ApprovalEvent[]};
export type ApprovalNotice={id:string;caseId:string;at:string;recipients:string[];text:string;readBy:string[]};
export type ApprovalHub={userRoleVersion?:1;config:ApprovalConfig;cases:ApprovalCase[];notices:ApprovalNotice[]};
export type ApprovalActor={userId:string;role:string;name:string};
export type ApprovalCommand={type:'configure'|'start'|'submit'|'decide'|'reassign'|'read';config?:ApprovalConfig;id?:string;kind?:ApprovalKind;kpiId?:string;period?:string;payload?:ApprovalPayload;decision?:'accept'|'reject'|'comment';note?:string;attachment?:Attachment;members?:string[];stage?:number;send?:boolean};
export function defaultApprovalConfig():ApprovalConfig{
 const roles:ApprovalRole[]=[['ambassador','سفير الأداء'],['owner','مالك المؤشر'],['representative','ممثل إدارة الأداء المؤسسي'],['reports','قائد فريق التقارير'],['planning','قائد فريق التخطيط'],['authority','صاحب صلاحية الاعتماد النهائي'],['director','مدير إدارة الأداء المؤسسي']].map(([id,name])=>({id,name}));
 const step=(roleId:string,action:ApprovalStage['action'],days=0):ApprovalStage=>({id:roleId,roleId,action,days});
 return {version:1,roles,weekend:[5,6],holidays:[],paths:{update:[step('ambassador','submit',3),step('owner','approve',2),step('representative','approve',3),step('reports','approve',2),step('director','final',2)],change:[step('ambassador','submit'),step('owner','approve'),step('representative','approve'),step('planning','approve'),step('director','final')],plan:[step('ambassador','submit'),step('owner','approve'),step('representative','review'),step('director','final')],report:[step('representative','submit'),step('reports','review'),step('authority','comment'),step('director','final')]}};
}
export function ensureApprovalHub(s:AppState){s.approvalHub??={config:defaultApprovalConfig(),cases:[],notices:[]};migrateUserPermissions(s);syncApprovalAssignees(s);return s;}
export function businessDue(start:string,days:number,c:Pick<ApprovalConfig,'weekend'|'holidays'>){
 if(!days)return undefined;const d=new Date(new Date(start).getTime()+10800000);let count=0;
 for(let guard=0;count<days&&guard<4000;guard++){d.setUTCDate(d.getUTCDate()+1);if(!c.weekend.includes(d.getUTCDay())&&!c.holidays.includes(d.toISOString().slice(0,10)))count++;}
 if(count<days)throw new Error('تقويم العمل لا يتيح حساب المهلة.');return new Date(d.getTime()-10800000).toISOString();
}
export function roleMembers(s:AppState,config:ApprovalConfig,roleId:string,_k?:KPI){if(!config.roles.some(r=>r.id===roleId))return [];return s.users.filter(u=>u.active!==false&&u.approvalRoleId===roleId).map(u=>u.id);}
/** Refresh only unfinished stages; completed decisions keep their original actors. */
export function syncApprovalAssignees(s:AppState){const h=s.approvalHub;if(!h)return;for(const c of h.cases){if(c.status==='approved')continue;const from=c.status==='pending'?c.stage:0;for(let i=from;i<c.stages.length;i++){const before=c.assignees[i]??[];const ids=roleMembers(s,c.config,c.stages[i].roleId);if(i===0&&c.kind==='report'&&ids.includes(c.createdBy))c.assignees[i]=[c.createdBy];else c.assignees[i]=ids;const added=c.assignees[i].filter(id=>!before.includes(id));if(i===c.stage&&added.length)notify(h,c,added,'وصلت إليك حسب صلاحية حسابك: '+c.title,new Date().toISOString());}if(from===0&&!c.assignees[0].includes(c.submitter))c.submitter=c.assignees[0][0]??'';}}

export function canStartApproval(s:AppState,kind:ApprovalKind,userId:string,role:string,k?:KPI){const c=s.approvalHub?.config;if(!c?.paths[kind]?.[0])return false;if(k&&(!elementAccess(s,userId,role as any,k.id)||kind==='update'&&!!k.children?.length))return false;return roleMembers(s,c,c.paths[kind][0].roleId,k).includes(userId);}
export function reportIndicators(s:AppState,userId:string,role:string){return s.kpis.filter(k=>elementAccess(s,userId,role as any,k.id)).map(k=>k.id);}
export function approvalChangeTypes(s:AppState,k?:KPI){return withModel(s,k?.strategyId).manual!.changeTypes.filter(t=>t.active);}
function validDate(value:unknown):value is string{if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const date=new Date(value+'T00:00:00Z');return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value;}
export function canReadCase(c:ApprovalCase,userId:string,role:string){return role==='admin'||c.createdBy===userId||c.submitter===userId||c.assignees.some(a=>a.includes(userId));}
export function canDecideCase(s:AppState,c:ApprovalCase,userId:string){return c.status==='pending'&&s.users.some(u=>u.id===userId&&u.active!==false)&&c.assignees[c.stage]?.includes(userId)&&s.users.some(u=>u.id===userId&&u.approvalRoleId===c.stages[c.stage].roleId);}
export function canPrepareCase(s:AppState,c:ApprovalCase,userId:string){return ['draft','returned'].includes(c.status)&&c.assignees[0]?.includes(userId)&&s.users.some(u=>u.id===userId&&u.active!==false&&u.approvalRoleId===c.stages[0].roleId);}
export function needsApprovalAction(s:AppState,c:ApprovalCase,userId:string){return canPrepareCase(s,c,userId)||canDecideCase(s,c,userId);}
export function approvalResponsibilities(s:AppState,userId:string){const user=s.users.find(u=>u.id===userId&&u.active!==false),config=s.approvalHub?.config;if(!user||!config)return [];return (Object.keys(kindNames) as ApprovalKind[]).flatMap(kind=>config.paths[kind].flatMap((stage,index)=>stage.roleId===user.approvalRoleId?[{kind,index,stage,next:config.paths[kind][index+1]}]:[]));}
export function canExecutePlan(s:AppState,k:KPI,planId:string,userId:string,role:string){const user=s.users.find(u=>u.id===userId&&u.active!==false),plan=k.correctivePlans?.find(p=>p.id===planId);if(!user||!plan||!elementAccess(s,userId,role as any,k.id))return false;const c=s.approvalHub?.cases.find(c=>c.id===planId&&c.kind==='plan'&&c.status==='approved');return role==='admin'||plan.owner===user.name||c?.submitter===userId;}
export function validateApprovalConfig(c:ApprovalConfig,s:AppState){
 if(!c||!Array.isArray(c.roles)||!c.roles.length||c.roles.length>60||!Array.isArray(c.weekend)||c.weekend.length>6||c.weekend.some(d=>!Number.isInteger(d)||d<0||d>6)||!Array.isArray(c.holidays)||c.holidays.length>500||c.holidays.some(d=>!validDate(d)))throw new Error('راجع الأدوار وتقويم أيام العمل.');
 const ids=new Set(c.roles.map(r=>r.id));if(ids.size!==c.roles.length||new Set(c.roles.map(r=>r.name.trim())).size!==c.roles.length)throw new Error('أسماء الأدوار ومعرفاتها يجب أن تكون فريدة.');
 for(const r of c.roles)if(typeof r.id!=='string'||['admin','officer',ADMIN_PERMISSION].includes(r.id)||typeof r.name!=='string'||r.name.trim()==='مشرف النظام'||!r.id||!r.name.trim()||r.name.length>150||r.members?.length||r.binding&&r.binding!=='members')throw new Error('تُحدد صلاحية المستخدم من بطاقة المستخدم، وليس من تعريف الدور.');
 for(const u of s.users)if(!u.trialActor&&u.approvalRoleId&&!ids.has(u.approvalRoleId))throw new Error('الصلاحية مرتبطة بمستخدمين. غيّر صلاحياتهم من صفحة المستخدمين قبل حذفها.');
 for(const kind of Object.keys(kindNames) as ApprovalKind[]){const stages=c.paths?.[kind];if(!Array.isArray(stages)||stages.length<2||stages.length>15||stages[0].action!=='submit'||stages.at(-1)?.action!=='final'||new Set(stages.map(v=>v.id)).size!==stages.length)throw new Error('كل مسار يبدأ بالإعداد وينتهي بالاعتماد النهائي، ومعرفات المراحل لا تتكرر.');for(const [i,v] of stages.entries())if(!ids.has(v.roleId)||!Object.hasOwn(actionNames,v.action)||!Number.isInteger(v.days)||v.days<0||v.days>60||i>0&&v.action==='submit'||i<stages.length-1&&v.action==='final')throw new Error('راجع دور المرحلة وإجراءها ومدتها (من 0 إلى 60 يوم عمل).');}
 for(const old of s.approvalHub?.cases??[])if(old.status!=='approved'&&old.stages.some(v=>!ids.has(v.roleId)))throw new Error('لا يمكن حذف دور مرتبط بمعاملة جارية. أكمل المعاملات الجارية قبل حذف الدور.');
}
function append(c:ApprovalCase,a:ApprovalActor,action:string,note:string,now:string,attachment?:Attachment){c.history.push({id:crypto.randomUUID(),at:now,actor:a.userId,actorName:a.name,stage:c.stage,action,note,cycle:c.cycle,attachment});}
function notify(h:ApprovalHub,c:ApprovalCase,recipients:string[],text:string,now:string,id=crypto.randomUUID()){const unique=[...new Set(recipients)];if(unique.length&&!h.notices.some(n=>n.id===id))h.notices.push({id,caseId:c.id,at:now,recipients:unique,text,readBy:[]});}
function enter(h:ApprovalHub,c:ApprovalCase,index:number,now:string){c.stage=index;c.enteredAt=now;c.reminders=0;c.dueAt=businessDue(now,c.stages[index].days,c.config);notify(h,c,c.assignees[index],`وصلت إليك معاملة: ${c.title}`,now);}
export function tickApprovals(s:AppState,now=new Date().toISOString()){
 const h=s.approvalHub;if(!h)return false;let changed=false;
 for(const c of h.cases){if(c.status==='approved'||!c.dueAt)continue;let guard=0;
 while(c.dueAt<=now&&guard++<400){const due=c.dueAt,role=permissionName(s,c.stages[c.stage].roleId,c.config.roles.find(r=>r.id===c.stages[c.stage].roleId)?.name??'صلاحية سابقة');const names=c.assignees[c.stage].map(id=>s.users.find(u=>u.id===id)?.name??id).join('، ')||'لم يُسند مستخدم';const k=s.kpis.find(k=>k.id===c.kpiId);const ownerNames=new Set(c.kind==='report'?s.kpis.filter(k=>c.payload.reportIds?.includes(k.id)).map(k=>k.owner):[k?.owner]);const ownerRoles=c.config.roles.filter(r=>r.binding==='owner'||r.id==='owner');const assignedOwners=c.kind==='report'?s.kpis.filter(k=>c.payload.reportIds?.includes(k.id)).flatMap(k=>ownerRoles.flatMap(r=>roleMembers(s,c.config,r.id,k))):c.stages.flatMap((st,i)=>ownerRoles.some(r=>r.id===st.roleId)?c.assignees[i]:[]);const owners=[...s.users.filter(u=>u.active!==false&&ownerNames.has(u.name)).map(u=>u.id),...assignedOwners];const previous=c.stage>0?c.assignees[c.stage-1]:[];c.reminders++;notify(h,c,[...previous,...owners],`تأخر ${names} (${role}) في «${c.title}». تنبيه رقم ${c.reminders}؛ جُددت المهلة دون انتقال المعاملة.`,due,`${c.id}:${c.cycle}:${c.stage}:${c.reminders}`);c.dueAt=businessDue(due,c.stages[c.stage].days,c.config);changed=true;if(!c.dueAt)break;}}
 return changed;
}
function cleanPayload(s:AppState,c:ApprovalCase,p:ApprovalPayload,a:ApprovalActor):ApprovalPayload{
 if(p?.attachment&&(!p.attachment.name||typeof p.attachment.data!=='string'||!(/^(data:(application\/pdf|image\/png|image\/jpeg|text\/plain);base64,|\/api\/files\/[a-f0-9]{64}$)/.test(p.attachment.data))))throw new Error('المرفق غير صالح.');
 if(!p||typeof p.note!=='string'||!p.note.trim()||p.note.length>5000)throw new Error('أضف ملاحظات أو مبررات الإرسال (حتى 5000 حرف).');const k=s.kpis.find(k=>k.id===c.kpiId);const result:ApprovalPayload={note:p.note.trim(),attachment:p.attachment};
 if(c.kind==='update'){if(!k||!trackingPeriods(k).includes(c.period)||!isWindowOpen(withModel(s,k.strategyId),c.period))throw new Error('فترة قياس غير صالحة أو مقفلة.');const value=k.expression?evaluateFormula(k.expression,{X:p.x!,Y:p.y??0,actual:p.x!,target:k.targets?.[c.period]??k.target,baseline:k.baseline}):measure(p.x!,p.y??0,k.formula);if(!Number.isFinite(value)||value<0)throw new Error('قيمة القياس غير صالحة.');result.x=p.x;result.y=p.y;result.value=value;result.target=k.targets?.[c.period]??(k.imported?0:k.target);}
 if(c.kind==='change'){const t=approvalChangeTypes(s,k).find(t=>t.id===p.changeType);const patch=p.patch??{};if(!t||!Object.keys(patch).length||Object.keys(patch).some(key=>!t.fields.includes(key)||!['target','baseline','owner','officer','name','description'].includes(key)))throw new Error('حقول طلب التغيير غير مسموحة.');for(const [key,v] of Object.entries(patch))if(['target','baseline'].includes(key)?typeof v!=='number'||!Number.isFinite(v)||v<0:typeof v!=='string'||!v.trim()||v.length>2000)throw new Error('قيمة التغيير غير صالحة.');result.changeType=t.id;result.patch=structuredClone(patch);}
 if(c.kind==='plan'){if(!p.title?.trim()||!p.owner?.trim()||!validDate(p.due))throw new Error('أكمل وصف الخطة والمسؤول وموعد التنفيذ.');result.title=p.title;result.owner=p.owner;result.due=p.due;}
 if(c.kind==='report'){if(!/^\d{4}-(Y|Q[1-4]|H[12]|M(0[1-9]|1[0-2]))$/.test(c.period))throw new Error('اختر فترة التقرير.');const ids=[...new Set(p.reportIds??[])];if(!ids.length||ids.length>1000||ids.some(id=>!s.kpis.some(k=>k.id===id)||!elementAccess(s,a.userId,a.role as any,id)))throw new Error('مؤشرات التقرير غير متاحة لك.');result.reportIds=ids;result.reportRows=ids.map(id=>{const k=s.kpis.find(k=>k.id===id)!;return [k.imported?.officialCode||k.id,k.name,k.sector,targetLabel(k,c.period),actualLabel(k,c.period),performance(k,c.period,s.settings.cap,s.kpis)?.toFixed(1)??'—'];});}
 return result;
}
function applyApproved(s:AppState,c:ApprovalCase,now:string){const k=s.kpis.find(k=>k.id===c.kpiId),p=c.payload;
 if(c.kind==='update'&&k){k.readings=[...k.readings.filter(r=>r.period!==c.period),{period:c.period,value:p.value!,target:p.target??0,note:p.note,date:now,attachment:p.attachment}];}
 if(c.kind==='change'&&k){Object.assign(k,p.patch);if(p.patch?.target!==undefined){k.targets={...k.targets,[c.period]:Number(p.patch.target)};}}
 if(c.kind==='plan'&&k){k.correctivePlans??=[];k.correctivePlans.unshift({id:c.id,title:p.title!,owner:p.owner!,due:p.due!,status:'open'});}
}
export function approvalCommand(input:AppState,command:ApprovalCommand,actor:ApprovalActor,now=new Date().toISOString()):AppState{
 const s=ensureApprovalHub(structuredClone(input)),h=s.approvalHub!;if(!s.users.some(u=>u.id===actor.userId&&u.active!==false))throw new Error('المستخدم غير نشط.');tickApprovals(s,now);
 if(command.type==='configure'){if(actor.role!=='admin')throw new Error('إدارة الأدوار والمسارات متاحة للمشرف فقط.');validateApprovalConfig(command.config!,s);h.config=structuredClone(command.config!);h.config.roles=h.config.roles.map(r=>({id:r.id,name:r.name.trim()}));h.config.version=(input.approvalHub?.config.version??0)+1;return s;}
 if(command.type==='read'){for(const n of h.notices)if((!command.id||n.id===command.id)&&n.recipients.includes(actor.userId)&&!n.readBy.includes(actor.userId))n.readBy.push(actor.userId);return s;}
 let c=h.cases.find(c=>c.id===command.id);
 if(command.type==='start'){
 const kind=command.kind!;if(!Object.hasOwn(kindNames,kind))throw new Error('نوع المعاملة غير صالح.');const k=kind==='report'?undefined:s.kpis.find(k=>k.id===command.kpiId);
 if(!command.period||kind==='report'&&!/^\d{4}-(Y|Q[1-4]|H[12]|M(0[1-9]|1[0-2]))$/.test(command.period)||kind!=='report'&&k&&!trackingPeriods(k).includes(command.period))throw new Error('اختر فترة قياس صالحة.');
 if(kind!=='report'&&(!k||!elementAccess(s,actor.userId,actor.role as any,k.id)))throw new Error('المؤشر غير متاح.');if(!canStartApproval(s,kind,actor.userId,actor.role,k))throw new Error('إنشاء المعاملة غير مسند إلى دورك.');const config=structuredClone(h.config),stages=config.paths[kind],assignees=stages.map(st=>roleMembers(s,config,st.roleId,k));
 const reportIds=kind==='report'?[...new Set(command.payload?.reportIds??reportIndicators(s,actor.userId,actor.role))]:undefined;
 if(reportIds){const allowed=new Set(reportIndicators(s,actor.userId,actor.role));if(!reportIds.length||reportIds.length>1000||reportIds.some(id=>!allowed.has(id)))throw new Error('مؤشرات التقرير غير متاحة لك.');assignees[0]=[actor.userId];}
 if(h.cases.some(v=>v.kind===kind&&v.kpiId===k?.id&&v.period===command.period&&v.status!=='approved'&&(kind!=='report'||v.createdBy===actor.userId&&(!v.payload.reportIds||JSON.stringify([...v.payload.reportIds].sort())===JSON.stringify([...reportIds!].sort())))))throw new Error('توجد معاملة مماثلة جارية. افتحها وأكملها.');
 c={id:crypto.randomUUID(),kind,kpiId:k?.id,period:command.period??'',title:kindNames[kind]+' — '+(k?.name??command.period??''),createdBy:actor.userId,submitter:assignees[0][0],createdAt:now,status:'draft',stage:0,enteredAt:now,reminders:0,cycle:1,config,stages,assignees,payload:{note:'',...(reportIds?{reportIds}:{})},history:[]};h.cases.push(c);enter(h,c,0,now);append(c,actor,'start','بدء المعاملة وبدء مهلة الإعداد',now);if(!command.send)return s;
 }
 if(!c)throw new Error('المعاملة غير موجودة.');
 if(command.type==='reassign')throw new Error('الصلاحية ثابتة في بطاقة المستخدم. عدّلها من المستخدمين والمجموعات.');
 if(command.type==='submit'||command.type==='start'){
 if(!canPrepareCase(s,c,actor.userId))throw new Error('التعديل وإعادة الإرسال متاحان لمُعدّ المعاملة فقط.');if(c.assignees.some(ids=>!ids.some(id=>s.users.some(u=>u.id===id&&u.active!==false))))throw new Error('توجد مرحلة بلا مستخدم نشط. على المشرف تحديد صلاحيات المستخدمين أولًا.');
 c.payload=cleanPayload(s,c,command.payload!,actor);if(c.status==='returned')c.cycle++;append(c,actor,'submit',c.payload.note,now,c.payload.attachment);c.history.at(-1)!.payload=structuredClone(c.payload);c.submitter=actor.userId;c.status='pending';enter(h,c,1,now);return s;
 }
 if(command.type!=='decide'||!canDecideCase(s,c,actor.userId))throw new Error('الإجراء متاح للمسؤول عن المرحلة الحالية فقط.');
 const action=c.stages[c.stage].action,decision=command.decision;if(action==='comment'?decision!=='comment':!['accept','reject'].includes(decision??''))throw new Error('هذا الدور مخول بإجراء مختلف. مرحلة المرئيات لا تملك موافقة أو رفض.');if(!command.note?.trim())throw new Error('أضف مرئياتك أو سبب الرفض.');append(c,actor,decision!,command.note,now,command.attachment);
 if(decision==='reject'){c.status='returned';enter(h,c,0,now);notify(h,c,[c.submitter],`أُعيدت للتعديل: ${c.title} — ${command.note}`,now);return s;}
 if(c.stage===c.stages.length-1){c.status='approved';c.dueAt=undefined;applyApproved(s,c,now);notify(h,c,[c.submitter,...c.assignees.flat()],`اعتماد نهائي: ${c.title}`,now);}else enter(h,c,c.stage+1,now);return s;
}
