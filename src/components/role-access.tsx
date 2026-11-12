'use client';
import type {AppState} from '@/lib/domain';
import {ADMIN_PERMISSION,roleChoices} from '@/lib/user-roles';

export default function RoleAccess({data}:{data:AppState}){
 const roles=roleChoices(data);
 return <section className="access-section"><div className="section-bar"><h3>وصول الأدوار إلى صفحات الإدارة</h3><span className="badge">{roles.length} صلاحيات</span></div><p className="form-hint">تتزامن هذه القائمة تلقائيًا مع «الأدوار ومسارات الاعتماد» بعد الحفظ. مشرف النظام مسؤول عن صفحات الإدارة، وبقية الأدوار يتاح لها تغيير كلمة المرور من الإعدادات.</p><div className="table-scroll"><table><thead><tr><th>الصلاحية</th><th>الإعدادات العامة</th><th>المخطط</th><th>منشئ الاستراتيجية</th><th>تغيير كلمة المرور</th></tr></thead><tbody>{roles.map(r=>{const admin=r.value===ADMIN_PERMISSION;return <tr key={r.value}><td><strong>{r.label}</strong></td>{['settings','planner','builder'].map(unit=><td key={unit}><span className={'badge '+(admin?'achieved':'neutral')}>{admin?'متاح':'غير متاح'}</span></td>)}<td>متاح</td></tr>;})}</tbody></table></div><p className="form-hint">لإضافة صلاحية أو تغيير اسمها أو حذفها، افتح <a href="#settings/approval-hub">الأدوار ومسارات الاعتماد</a>. المجموعات التنظيمية مستقلة عن الأدوار ولا تمنح صلاحية إدارة النظام.</p></section>;
}
