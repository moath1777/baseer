'use client';
import type {AppState} from '@/lib/domain';
import {actionNames,approvalResponsibilities,kindNames,needsApprovalAction,type ApprovalKind} from '@/lib/approval-hub';
import {permissionName,userPermission,ADMIN_PERMISSION} from '@/lib/user-roles';

export default function ApprovalRoleGuide({data,actorId,role}:{data:AppState;actorId:string;role:string}){
 const config=data.approvalHub?.config,user=data.users.find(u=>u.id===actorId);if(!config||!user)return null;
 const responsibilities=approvalResponsibilities(data,actorId),pending=data.approvalHub!.cases.filter(c=>needsApprovalAction(data,c,actorId)).length;
 return <section className="approval-role-guide" aria-label="مسؤوليات الصلاحية الحالية"><div className="section-bar"><div><small>صلاحيتك الحالية</small><h3>{permissionName(data,userPermission(data,user))}</h3></div><span className="badge partial">{pending} بانتظار إجرائك</span></div>
 {role==='admin'?<p>تدير الصلاحيات وترتيب المراحل ومددها. قرارات الاعتماد ينفذها المسؤول عن المرحلة الحالية.</p>:responsibilities.length?<div className="role-responsibilities">{responsibilities.map(({kind,index,stage,next})=><article key={kind+index}><strong>{kindNames[kind]}</strong><span>{actionNames[stage.action]}</span><small>{next?'بعد إجرائك تنتقل إلى '+permissionName(data,next.roleId):'تكتمل المعاملة بعد اعتمادك النهائي'}</small></article>)}</div>:<p>لم يُسند إلى هذه الصلاحية إجراء في مسارات الاعتماد الحالية.</p>}
 <p className="form-hint">تظهر المعاملة لدى المسؤول عن مرحلتها الحالية. الرفض يعيدها إلى المُعدّ، وإعادة الإرسال تبدأ المراجعة من جديد. مرحلة المرئيات تسمح بإضافة الملاحظات وإحالة المعاملة فقط.</p>
 <details><summary>عرض مصفوفة الصلاحيات ومسارات الاعتماد</summary><div className="table-scroll"><table><thead><tr><th>الصلاحية</th>{(Object.keys(kindNames) as ApprovalKind[]).map(k=><th key={k}>{kindNames[k]}</th>)}</tr></thead><tbody>{config.roles.map(r=><tr key={r.id} className={user.approvalRoleId===r.id?'current-role-row':''}><th>{r.name}</th>{(Object.keys(kindNames) as ApprovalKind[]).map(k=><td key={k}>{config.paths[k].filter(st=>st.roleId===r.id).map((st,i)=><span className="role-matrix-action" key={i}>{actionNames[st.action]}</span>)}{!config.paths[k].some(st=>st.roleId===r.id)&&'—'}</td>)}</tr>)}</tbody></table></div><p className="form-hint">{permissionName(data,ADMIN_PERMISSION)} يدير المصفوفة، وتبقى قرارات المعاملات لأدوارها المسندة. تعكس هذه المصفوفة إعدادات المشرف الحالية؛ تحتفظ المعاملات القائمة بمسارها وقت الإنشاء.</p></details>
 </section>;
}
