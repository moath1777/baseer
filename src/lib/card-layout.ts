import type {AppState} from './domain.ts';
import type {ElementType} from './advanced.ts';

export type CardLayout = {title:string[]; body:string[]};
const labels:Record<string,string> = {
 name:'الاسم', english:'الاسم بالإنجليزية', owner:'المالك', description:'الوصف',
 department:'الإدارة', stakeholders:'أصحاب المصلحة', pillar:'المحور / القطاع',
 type:'تصنيف الهدف', weight:'الوزن', sector:'القطاع', indicatorType:'نوع المؤشر',
 officer:'مسؤول التحديث', baseline:'خط الأساس', target:'المستهدف', unit:'وحدة القياس',
 frequency:'دورية القياس', polarity:'القطبية', source:'مصدر البيانات', start:'تاريخ البداية',
 end:'تاريخ النهاية', value:'المحتوى', parent:'العنصر الرئيسي', id:'المعرّف'
};
export type CardField={id:string;name:string;type:string;visible:boolean;element?:string};
export function existingCardFields(data:AppState,strategyId:string){
 const m=data.manual;if(!m)return [];
 const modelId=m.strategies.find(s=>s.id===strategyId)?.modelId??'default';
 const fields=modelId===(m.modelId??'default')?m.fields:m.models?.find(model=>model.id===modelId)?.fields??m.fields;
 return fields.filter(f=>f.visible);
}
export function cardFields(kind:ElementType) {
 const common=['name','id','parent'];
 if(['vision','mission','values'].includes(kind))return [...common,'value','english','owner','description'];
 if(kind==='objective')return [...common,'type','owner','description','english','pillar','department','stakeholders','weight'];
 if(kind==='kpi')return [...common,'owner','officer','description','indicatorType','baseline','target','unit','frequency','polarity','sector','department','source','start','weight'];
 if(kind==='initiative')return [...common,'owner','sector','description','start','end','weight'];
 return [...common,'english','owner','sector','description','weight'];
}
export const fieldLabel=(key:string,fields:CardField[]=[])=>key.startsWith('custom:')?fields.find(f=>f.id===key.slice(7))?.name??'حقل مؤرشف':labels[key]??key;
export function defaultLayout(kind:ElementType):CardLayout{
 return {title:['name'],body:['vision','mission','values'].includes(kind)?['value']:['owner','description']};
}
export function validCard(kind:ElementType,layout:CardLayout) {
 if(!layout||!Array.isArray(layout.title)||!layout.title.length||!Array.isArray(layout.body))return false;
 const keys=[...layout.title,...layout.body];
 return new Set(keys).size===keys.length&&keys.every(k=>typeof k==='string'&&(cardFields(kind).includes(k)||/^custom:.{1,150}$/.test(k)));
}
export function fieldText(key:string,row:Record<string,unknown>,parentName?:string,fields:CardField[]=[]){
 if(key.startsWith('custom:')){
  const id=key.slice(7),field=fields.find(f=>f.id===id),raw=(row.values as Record<string,string>|undefined)?.[id];
  if(!field||raw==null||raw==='')return '—';
  if(field.type==='مرفقات'){try{return JSON.parse(raw).map((a:{name:string})=>a.name).join('، ')||'—';}catch{return '—';}}
  return String(raw);
 }
 const value=key==='parent'?parentName:key==='value'?row.value??row.description:key==='indicatorType'?row.indicatorType??row.kind:row[key];
 if(value==null||value==='')return '—';
 if(key==='polarity')return ({positive:'إيجابية',negative:'سلبية',dual:'مزدوجة',unspecified:'غير محددة'} as Record<string,string>)[String(value)]??String(value);
 return Array.isArray(value)?value.join('، '):String(value);
}

