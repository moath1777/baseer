/**
 * Mandatory / optional input rules per drawing level, set in «إدارة البطاقات».
 * KPI levels use their KPI card (field codes DEF/CAL/TGT); other levels use node.inputRules.
 * Only the name stays mandatory: a record without a name cannot be listed or searched.
 */
import type {AppState} from './domain.ts';
import type {Graph,ElementType} from './advanced.ts';
import {cardCustomFields,fieldRequired,kpiCardOf} from './kpi-card.ts';

type Level=Graph['nodes'][number];
export type CustomInput={id:string;name:string;required?:boolean;element?:string;calculation?:string;type?:string};
export type InputField={key:string;label:string;required:boolean;locked?:boolean;custom?:boolean};
const base:Record<string,string>={name:'الاسم',english:'الاسم بالإنجليزية',owner:'المالك',description:'الوصف',pillar:'المحور / القطاع',department:'الإدارة',stakeholders:'أصحاب المصلحة',weight:'الوزن',sector:'القطاع',start:'تاريخ البداية',end:'تاريخ النهاية',participants:'المشاركون'};
/** Built-in inputs of each record form, with today's behaviour as the default. */
const builtIn:Record<'objective'|'initiative'|'element',[string,boolean][]>={
 objective:[['name',true],['english',false],['owner',false],['description',false],['pillar',false],['department',false],['stakeholders',false]],
 initiative:[['name',true],['owner',true],['sector',false],['description',false],['participants',false],['start',true],['end',true]],
 element:[['name',true],['english',false],['owner',true],['sector',false],['description',false]],
};
const group=(t:ElementType)=>t==='objective'?'objective':t==='initiative'?'initiative':'element';
/** KPI form inputs mapped to the KPI card field codes. */
export const kpiInputCodes:Record<string,string>={name:'DEF-01',description:'DEF-03',owner:'DEF-04',officer:'DEF-05',kind:'DEF-06',start:'DEF-09',objective:'DEF-10',unit:'CAL-02',frequency:'CAL-03',cumulative:'CAL-04',polarity:'CAL-05',expression:'CAL-07',baseline:'TGT-01',source:'TGT-03',target:'TGT-04'};

export function inputFields(level:Pick<Level,'type'|'inputRules'>,custom:CustomInput[]=[]):InputField[]{
 if(level.type==='kpi')return [];
 const rules=level.inputRules??{};
 return [
  ...builtIn[group(level.type)].map(([key,def])=>({key,label:base[key],locked:key==='name',required:key==='name'||(rules[key]??def)})),
  ...custom.filter(f=>(!f.element||f.element===level.type)&&!f.calculation&&f.type!=='API').map(f=>({key:'custom:'+f.id,label:f.name,custom:true,required:rules['custom:'+f.id]??!!f.required})),
 ];
}
/** Is this input mandatory for records at this level? `fallback` keeps the form's old behaviour when no level is known. */
export function isRequired(level:Pick<Level,'type'|'inputRules'|'kpiCard'>|undefined,key:string,fallback=false){
 if(!level)return fallback;
 if(key==='name')return true;
 // A KPI level follows its KPI card once the card has been configured; until then the form keeps its old rules.
 if(level.type==='kpi'){if(key.startsWith('card:'))return !!cardCustomFields(level.kpiCard).find(f=>'card:'+f.id===key)?.required;const code=kpiInputCodes[key];return code&&level.kpiCard?fieldRequired(kpiCardOf(level.kpiCard),code):fallback;}
 const rule=level.inputRules?.[key];if(rule!==undefined)return rule;
 const def=builtIn[group(level.type)].find(([k])=>k===key);return def?def[1]:fallback;
}
export function validInputRules(rules:unknown){return rules===undefined||!!rules&&typeof rules==='object'&&!Array.isArray(rules)&&Object.keys(rules).length<=200&&Object.entries(rules).every(([k,v])=>typeof v==='boolean'&&k.length<=160&&k!=='name');}

const blank=(v:unknown)=>v==null||(typeof v==='string'&&!v.trim())||(Array.isArray(v)&&!v.length);
function valueOf(kind:ElementType,row:any,key:string){
 if(key.startsWith('custom:'))return row.values?.[key.slice(7)];
 if(key.startsWith('card:'))return row.values?.[key];
 if(kind==='kpi'&&key==='objective')return row.objective||row.modelParentId;
 if(kind==='kpi'&&key==='target')return row.target||Object.keys(row.targets??{}).length?1:'';
 if(kind==='kpi'&&key==='expression')return row.formula==='direct'?'direct':row.expression;
 return row[key];
}
/**
 * Fields a record is missing under the rules the admin set explicitly in «إدارة البطاقات».
 * Defaults stay a form concern, so imports and other data paths keep working. Imported records are never blocked.
 */
export function missingInputs(level:Level|undefined,kind:ElementType,row:any,custom:CustomInput[]=[]){
 if(!level||row?.imported||level.type==='kpi'&&!level.kpiCard)return [];
 const card=level.type==='kpi'?cardCustomFields(level.kpiCard):[];
 const keys=level.type==='kpi'?[...Object.keys(kpiInputCodes),...card.map(f=>'card:'+f.id)]:Object.entries(level.inputRules??{}).filter(([,required])=>required).map(([key])=>key);
 const label=(k:string)=>k.startsWith('card:')?card.find(f=>'card:'+f.id===k)?.label??k:level.type==='kpi'?({name:'اسم المؤشر',description:'وصف المؤشر',owner:'مالك المؤشر',officer:'سفير الأداء / مسؤول التحديث',kind:'مستوى المؤشر',start:'تاريخ التفعيل',objective:'الهدف المرتبط',unit:'وحدة القياس',frequency:'دورية القياس',cumulative:'الطبيعة الزمنية',polarity:'قطبية المؤشر',expression:'معادلة المؤشر',baseline:'خط الأساس',source:'مصدر خط الأساس',target:'المستهدفات'} as Record<string,string>)[k]??k:inputFields(level,custom).find(f=>f.key===k)?.label??k;
 return keys.filter(k=>isRequired(level,k)&&blank(valueOf(kind,row,k))).map(label);
}
/** Custom field definitions of the model used by a strategy. */
export function customFieldsFor(s:AppState,strategyId:string){const m=s.manual;if(!m)return [];const modelId=m.strategies.find(v=>v.id===strategyId)?.modelId??'default';const fields=modelId===(m.modelId??'default')?m.fields:m.models?.find(v=>v.id===modelId)?.fields??m.fields;return (fields??[]) as CustomInput[];}
