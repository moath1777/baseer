import translations from '../en.json';
export type Language='ar'|'en';
let language:Language='ar';let terms:Record<string,string>={};
const dictionary:Record<string,string>={...translations,'مشرف النظام':'Administrator','مالك المؤشر':'KPI owner','مسؤول التحديث':'Update champion','مؤشرات الأداء الرئيسية – المستوى الأول (مركب)':'Composite level 1 KPIs','مؤشرات الأداء الرئيسية – المستوى الثاني':'Level 2 KPIs','مؤشر تشغيلي':'Operational KPI','النتائج':'Results','مؤشر مستوى أول':'Level 1 KPI','رؤية':'Vision','رسالة':'Mission','قيم':'Values','مجال تركيز':'Focus area','هدف':'Objective','إدارة':'Department','نتيجة رئيسية':'Key result','وحدة مخصصة':'Custom unit','يناير':'January','فبراير':'February','مارس':'March','أبريل':'April','مايو':'May','يونيو':'June','يوليو':'July','أغسطس':'August','سبتمبر':'September','أكتوبر':'October','نوفمبر':'November','ديسمبر':'December','التحول الرقمي':'Digital transformation','الموارد البشرية':'Human resources','التميز المؤسسي':'Institutional excellence','الخدمات المشتركة':'Shared services','تجاوز SLA':'SLA exceeded','اللغة الافتراضية':'Default language','استيراد نسخة احتياطية':'Import backup','تصدير نسخة احتياطية':'Export backup','استيراد الحفظ السابق من هذا الجهاز':'Import previous data from this device','صلاحية استخدام النموذج':'Model access permission','اسم العنصر باللغة الإنجليزية':'Element name in English','تكرار العنصر':'Allow multiple instances','مصدر متكامل':'Integrated source'};
export function setLanguage(value:Language){language=value;if(typeof document!=='undefined'){document.documentElement.lang=value;document.documentElement.dir=value==='ar'?'rtl':'ltr';}}
export function currentLanguage(){return language;}
export function bilingualTerms(entries:{name:string;english?:string}[]){terms=Object.fromEntries(entries.filter(v=>v.english).map(v=>[v.name,v.english!]));}
export function t(value:string):string{
 if(language==='ar')return value;const trimmed=value.trim(),translated=terms[trimmed]??dictionary[trimmed];if(translated)return value.replace(trimmed,translated);
 if(trimmed.includes(' › '))return trimmed.split(' › ').map(t).join(' › ');if(trimmed.includes(' · '))return trimmed.split(' · ').map(t).join(' · ');const changed=/^(\d+) تغييرات$/.exec(trimmed);if(changed)return changed[1]+' changes';const operations=/^(\d+) عملية$/.exec(trimmed);if(operations)return operations[1]+' events';
 const quarter=/^الربع (الأول|الثاني|الثالث|الرابع) (\d{4})$/.exec(trimmed);if(quarter)return 'Q'+(['الأول','الثاني','الثالث','الرابع'].indexOf(quarter[1])+1)+' '+quarter[2];
 if(/^سنوي \d{4}$/.test(trimmed))return 'Annual '+trimmed.slice(-4);
 const count=/^(\d+) مؤشر يطابق اختيارك$/.exec(trimmed);if(count)return count[1]+' matching indicators';
 if(trimmed.startsWith('وزن '))return 'Weight '+t(trimmed.slice(4));
 if(trimmed.startsWith('تعديل '))return 'Edit '+t(trimmed.slice(6));
 if(trimmed.startsWith('حذف '))return 'Delete '+t(trimmed.slice(4));
 for(const month of ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'])if(trimmed.startsWith(month+' '))return dictionary[month]+trimmed.slice(month.length);
 return value;
}
