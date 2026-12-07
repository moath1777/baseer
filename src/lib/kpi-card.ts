/**
 * KPI card template (بطاقة مؤشر الأداء) configured per KPI level in the strategy builder.
 * Field codes follow «المتطلبات الوظيفية لإنشاء بطاقات مؤشرات الأداء» v0.1 (DEF / CAL / TGT).
 */
export type KpiCardList='levels'|'classifications'|'natures'|'units'|'numberUnits'|'temporal'|'baselineSources';
export type CalcMethod='direct'|'formula'|'composite'|'integration';
export type Frequency='monthly'|'quarterly'|'semiannual'|'annual';
export type Polarity='positive'|'negative'|'dual';
export type Distribution='manual'|'equal'|'fixed'|'workload'|'historical';
export type KpiCardConfig={
 version:1;
 fields:Record<string,{enabled:boolean;required:boolean}>;
 lists:Record<KpiCardList,string[]>;
 methods:Record<CalcMethod,boolean>;
 frequencies:Record<Frequency,boolean>;
 polarities:Record<Polarity,boolean>;
 distributions:Record<Exclude<Distribution,'manual'>,boolean>;
 descriptionMax:number;
 justificationMax:number;
 custom?:KpiCustomField[];
};
export type KpiStage='definition'|'measurement'|'targets';
export type KpiFieldInput='text'|'textarea'|'auto'|'user'|'list'|'date'|'objective'|'method'|'variables'|'formula'|'baseline'|'year'|'targets'|'chart';
/** A field the admin adds to one KPI level's card. Values are stored on the KPI as values['card:<id>']. */
export type KpiCustomType='text'|'textarea'|'number'|'date'|'list';
export type KpiCustomField={id:string;label:string;type:KpiCustomType;stage:KpiStage;required:boolean;options?:string[];help?:string};
export const customTypeLabels:Record<KpiCustomType,string>={text:'نص قصير',textarea:'نص طويل',number:'رقم',date:'تاريخ',list:'قائمة خيارات'};
export const stageLabels:Record<KpiStage,string>={definition:'التعريف والتصنيف',measurement:'القياس والاحتساب',targets:'خط الأساس والمستهدفات'};
export const cardCustomFields=(c?:Partial<KpiCardConfig>):KpiCustomField[]=>Array.isArray(c?.custom)?c.custom:[];
export type KpiFieldDef={code:string;key:string;label:string;stage:KpiStage;input:KpiFieldInput;list?:KpiCardList;locked?:boolean;required:boolean;help:string};

export const kpiWizardSteps:{step:number;title:string;hint:string;stage?:KpiStage}[]=[
 {step:1,title:'التعريف والتصنيف',hint:'تحديد الهوية الأساسية وخصائص المؤشر',stage:'definition'},
 {step:2,title:'القياس والاحتساب',hint:'المعادلة والمتغيرات وقواعد الاحتساب',stage:'measurement'},
 {step:3,title:'البيانات والارتباطات',hint:'الارتباط بالأنظمة والمتغيرات والمبادرات'},
 {step:4,title:'خط الأساس والمستهدفات',hint:'قيمة خط الأساس والمستهدفات الدورية',stage:'targets'},
 {step:5,title:'الحوكمة والمسؤوليات',hint:'الملكية والأدوار ومسار الاعتماد'},
 {step:6,title:'مصادر البيانات والأدلة',hint:'مصادر القياس والأدلة الداعمة'},
 {step:7,title:'إعدادات تقييم الأداء',hint:'آلية التقييم وحساب الأداء والأوزان'},
 {step:8,title:'المراجعة والاعتماد',hint:'معاينة البطاقة وإرسالها للاعتماد'},
];

export const kpiCardFields:KpiFieldDef[]=[
 {code:'DEF-01',key:'name',label:'اسم المؤشر',stage:'definition',input:'text',locked:true,required:true,help:'المسمى الرسمي المختصر. يرفض الفراغ وينبه للأسماء المشابهة.'},
 {code:'DEF-02',key:'code',label:'رمز المؤشر',stage:'definition',input:'auto',locked:true,required:true,help:'يولده النظام ولا يتغير بتغيير الاسم أو المالك.'},
 {code:'DEF-03',key:'description',label:'وصف المؤشر',stage:'definition',input:'textarea',locked:true,required:true,help:'ما يقيسه المؤشر وحدوده وما يُدرج أو يُستبعد.'},
 {code:'DEF-04',key:'owner',label:'مالك المؤشر',stage:'definition',input:'user',locked:true,required:true,help:'المسؤول إداريًا عن الأداء. يُربط بمعرف المستخدم.'},
 {code:'DEF-05',key:'ambassador',label:'سفير الأداء',stage:'definition',input:'user',locked:true,required:true,help:'ينسق القياس ويحدّث النتائج ويرفع الأدلة.'},
 {code:'DEF-06',key:'level',label:'مستوى المؤشر',stage:'definition',input:'list',list:'levels',locked:true,required:true,help:'الطبقة التي يُستخدم فيها المؤشر.'},
 {code:'DEF-07',key:'classification',label:'تصنيف المؤشر',stage:'definition',input:'list',list:'classifications',required:true,help:'موضع ما يقيسه المؤشر في سلسلة النتائج.'},
 {code:'DEF-08',key:'nature',label:'طبيعة المؤشر',stage:'definition',input:'list',list:'natures',required:true,help:'مستقل أو فرعي.'},
 {code:'DEF-09',key:'activation',label:'تاريخ التفعيل',stage:'definition',input:'date',locked:true,required:true,help:'بداية سريان البطاقة: سنة وربع، أو تاريخ يدوي مع عمر المؤشر.'},
 {code:'DEF-10',key:'strategicObjective',label:'الهدف الاستراتيجي المرتبط',stage:'definition',input:'objective',locked:true,required:true,help:'من الأهداف الاستراتيجية لهذه الاستراتيجية فقط.'},
 {code:'DEF-11',key:'operationalObjective',label:'الهدف التشغيلي المرتبط',stage:'definition',input:'objective',required:true,help:'يظهر للمؤشر التشغيلي، ويعرض الأهداف التشغيلية التابعة للهدف الاستراتيجي المختار.'},
 {code:'CAL-01',key:'method',label:'آلية احتساب المؤشر',stage:'measurement',input:'method',locked:true,required:true,help:'إدخال مباشر، معادلة، مؤشرات فرعية، أو تكامل.'},
 {code:'CAL-02',key:'unit',label:'وحدة القياس',stage:'measurement',input:'list',list:'units',locked:true,required:true,help:'عند اختيار «رقم» تظهر وحدات الأرقام.'},
 {code:'CAL-03',key:'frequency',label:'دورية القياس',stage:'measurement',input:'list',locked:true,required:true,help:'تحدد أعمدة المستهدفات ومهام القياس.'},
 {code:'CAL-04',key:'temporal',label:'الطبيعة الزمنية',stage:'measurement',input:'list',list:'temporal',required:true,help:'تراكمي، مستقل، لحظي، أو متوسط.'},
 {code:'CAL-05',key:'polarity',label:'قطبية المؤشر',stage:'measurement',input:'list',locked:true,required:true,help:'أي اتجاه للقيمة يدل على أداء أفضل.'},
 {code:'CAL-06',key:'variables',label:'متغيرات المعادلة',stage:'measurement',input:'variables',locked:true,required:true,help:'تظهر مع الاحتساب الآلي. رمز فريد لكل متغير.'},
 {code:'CAL-07',key:'formula',label:'معادلة المؤشر',stage:'measurement',input:'formula',locked:true,required:true,help:'+ − × ÷ والأقواس والثوابت والمتغيرات المعرفة فقط.'},
 {code:'TGT-01',key:'baseline',label:'قيمة خط الأساس',stage:'targets',input:'baseline',locked:true,required:true,help:'رقم، أو «لا يوجد»، أو «سيحدد بعد أول دورة قياس».'},
 {code:'TGT-02',key:'baselineYear',label:'سنة خط الأساس',stage:'targets',input:'year',required:true,help:'تختفي عند اختيار «لا يوجد».'},
 {code:'TGT-03',key:'baselineSource',label:'مصدر خط الأساس',stage:'targets',input:'list',list:'baselineSources',required:false,help:'اختياري. يختفي عند اختيار «لا يوجد».'},
 {code:'TGT-04',key:'targets',label:'المستهدفات السنوية والدورية',stage:'targets',input:'targets',locked:true,required:true,help:'أعمدة حسب الدورية، مع «إضافة سنة أخرى» وآليات التوزيع.'},
 {code:'TGT-06',key:'justification',label:'مبررات تحديد المستهدفات',stage:'targets',input:'textarea',required:false,help:'نص اختياري يوضح أساس الأرقام.'},
 {code:'TGT-07',key:'chart',label:'الرسم البياني للمستهدفات السنوية',stage:'targets',input:'chart',required:false,help:'للقراءة فقط ويتحدث تلقائيًا.'},
];

export const listLabels:Record<KpiCardList,string>={levels:'مستويات المؤشر',classifications:'تصنيفات المؤشر',natures:'طبيعة المؤشر',units:'وحدات القياس',numberUnits:'وحدات الأرقام',temporal:'الطبيعة الزمنية',baselineSources:'مصادر خط الأساس'};
export const methodLabels:Record<CalcMethod,{title:string;hint:string}>={
 direct:{title:'إدخال القيمة الفعلية مباشرة',hint:'تُدخل النتيجة النهائية في دورة القياس من مصدر موثوق.'},
 formula:{title:'احتساب آلي بناءً على معادلة',hint:'يُدخل السفير قيم المتغيرات ويحسب النظام القيمة الفعلية.'},
 composite:{title:'احتساب من مؤشرات فرعية',hint:'نتيجة المؤشر من نتائج مؤشرات أخرى حسب قاعدة صريحة.'},
 integration:{title:'تكامل مع نظام خارجي',hint:'يستورد النظام النتيجة أو المدخلات من مصدر خارجي.'},
};
export const frequencyLabels:Record<Frequency,string>={monthly:'شهري',quarterly:'ربع سنوي',semiannual:'نصف سنوي',annual:'سنوي'};
export const polarityLabels:Record<Polarity,string>={positive:'موجب (الأعلى أفضل)',negative:'سالب (الأقل أفضل)',dual:'ثنائي القطبية'};
export const distributionLabels:Record<Distribution,{title:string;hint:string}>={
 manual:{title:'إدخال يدوي',hint:'تُكتب المستهدفات المرحلية مباشرة.'},
 equal:{title:'التوزيع المتساوي',hint:'المستهدف المرحلي = المستهدف السنوي ÷ عدد مرات القياس.'},
 fixed:{title:'ثبات المستهدف',hint:'المستهدف المرحلي = المستهدف السنوي.'},
 workload:{title:'حسب دورة الأعمال',hint:'المستهدف المرحلي = المستهدف السنوي × نسبة النشاط الفعلية خلال الفترة.'},
 historical:{title:'بناء على الأداء التاريخي',hint:'مستوى التغير = (المستهدف السنوي − المحقق للعام السابق) ÷ عدد مرات القياس، ويضاف تدريجيًا.'},
};

export function defaultKpiCard():KpiCardConfig{
 return {
  version:1,
  fields:Object.fromEntries(kpiCardFields.map(f=>[f.code,{enabled:true,required:f.required}])),
  lists:{
   levels:['استراتيجي','تشغيلي','وطني'],
   classifications:['استراتيجي','تشغيلي','فرعي','مركب'],
   natures:['مستقل','فرعي'],
   units:['نسبة مئوية (%)','معدل','رقم'],
   numberUnits:['عدد','ساعة','دقيقة','يوم','ريال','درجة'],
   temporal:['تراكمي','مستقل','لحظي (آخر قيمة)','المتوسط'],
   baselineSources:['نتائج القياس المعتمدة','تقرير معتمد من الإدارة المالكة','مصدر خارجي موثق'],
  },
  methods:{direct:true,formula:true,composite:true,integration:true},
  frequencies:{monthly:true,quarterly:true,semiannual:true,annual:true},
  polarities:{positive:true,negative:true,dual:true},
  distributions:{equal:true,fixed:true,workload:true,historical:true},
  descriptionMax:500,
  justificationMax:500,
 };
}
/** Fill gaps from the default so older saved cards keep working when fields are added. */
export function kpiCardOf(card?:Partial<KpiCardConfig>):KpiCardConfig{
 const base=defaultKpiCard();if(!card)return base;
 return {...base,...card,version:1,fields:{...base.fields,...card.fields},lists:{...base.lists,...card.lists},methods:{...base.methods,...card.methods},frequencies:{...base.frequencies,...card.frequencies},polarities:{...base.polarities,...card.polarities},distributions:{...base.distributions,...card.distributions}};
}
export const fieldOn=(c:KpiCardConfig,code:string)=>{const def=kpiCardFields.find(f=>f.code===code);return !!def&&(def.locked||c.fields[code]?.enabled!==false);};
/** Name and code are always mandatory (identity). Every other input can be switched between mandatory and optional. */
export const alwaysRequired=['DEF-01','DEF-02'];
export const fieldRequired=(c:KpiCardConfig,code:string)=>{const def=kpiCardFields.find(f=>f.code===code);if(!def||!fieldOn(c,code)||def.input==='chart')return false;return alwaysRequired.includes(code)||(c.fields[code]?.required??def.required);};

const isBoolMap=(v:unknown,keys:string[])=>!!v&&typeof v==='object'&&Object.entries(v).every(([k,x])=>keys.includes(k)&&typeof x==='boolean');
export function validKpiCard(card:unknown):string|null{
 if(!card||typeof card!=='object')return 'إعدادات بطاقة المؤشر غير صالحة.';
 const c=card as KpiCardConfig;
 if(c.version!==1)return 'إصدار بطاقة المؤشر غير مدعوم.';
 if(!c.fields||typeof c.fields!=='object'||Object.entries(c.fields).some(([k,v])=>!kpiCardFields.some(f=>f.code===k)||!v||typeof v.enabled!=='boolean'||typeof v.required!=='boolean'))return 'حقول بطاقة المؤشر غير صالحة.';
 if(!c.lists||typeof c.lists!=='object')return 'قوائم بطاقة المؤشر غير صالحة.';
 for(const [k,items] of Object.entries(c.lists)){if(!Object.hasOwn(listLabels,k)||!Array.isArray(items)||items.length>60||items.some(v=>typeof v!=='string'||!v.trim()||v.length>80))return 'راجع خيارات قائمة «'+(listLabels[k as KpiCardList]??k)+'».';if(new Set(items.map(v=>v.trim())).size!==items.length)return 'خيار مكرر في «'+listLabels[k as KpiCardList]+'».';}
 if(!isBoolMap(c.methods,Object.keys(methodLabels))||!Object.values(c.methods).some(Boolean))return 'فعّل آلية احتساب واحدة على الأقل.';
 if(!isBoolMap(c.frequencies,Object.keys(frequencyLabels))||!Object.values(c.frequencies).some(Boolean))return 'فعّل دورية قياس واحدة على الأقل.';
 if(!isBoolMap(c.polarities,Object.keys(polarityLabels))||!Object.values(c.polarities).some(Boolean))return 'فعّل قطبية واحدة على الأقل.';
 if(!isBoolMap(c.distributions,['equal','fixed','workload','historical']))return 'آليات توزيع المستهدفات غير صالحة.';
 for(const n of [c.descriptionMax,c.justificationMax])if(!Number.isInteger(n)||n<50||n>5000)return 'حد الأحرف بين 50 و5000.';
 if(c.custom!==undefined){
  if(!Array.isArray(c.custom)||c.custom.length>40)return 'الحقول الإضافية غير صالحة (40 حقلًا كحد أقصى).';
  const names=new Set(kpiCardFields.map(f=>f.label)),ids=new Set<string>();
  for(const f of c.custom){
   if(!f||typeof f.id!=='string'||!/^[A-Za-z0-9-]{1,40}$/.test(f.id)||ids.has(f.id))return 'معرف حقل إضافي غير صالح.';ids.add(f.id);
   const label=typeof f.label==='string'?f.label.trim():'';
   if(!label||label.length>80)return 'اكتب اسم الحقل الإضافي (80 حرفًا كحد أقصى).';
   if(names.has(label))return 'يوجد حقل باسم «'+label+'» في البطاقة.';names.add(label);
   if(!Object.hasOwn(customTypeLabels,f.type)||!Object.hasOwn(stageLabels,f.stage)||typeof f.required!=='boolean')return 'نوع الحقل «'+label+'» أو مرحلته غير صالحة.';
   if(f.type==='list'){const o=f.options;if(!Array.isArray(o)||!o.length||o.length>60||o.some(v=>typeof v!=='string'||!v.trim()||v.length>80)||new Set(o.map(v=>v.trim())).size!==o.length)return 'أضف خيارات صحيحة وغير مكررة للحقل «'+label+'».';}
   if(f.help!==undefined&&(typeof f.help!=='string'||f.help.length>200))return 'وصف الحقل «'+label+'» يتجاوز 200 حرف.';
  }
 }
 return null;
}

/** Period columns for one year according to the measurement frequency. */
export function periodColumns(f:Frequency):{key:string;label:string}[]{
 if(f==='monthly')return ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'].map((label,i)=>({key:'M'+(i+1),label}));
 if(f==='quarterly')return [1,2,3,4].map(i=>({key:'Q'+i,label:'Q'+i}));
 if(f==='semiannual')return [{key:'H1',label:'H1'},{key:'H2',label:'H2'}];
 return [];
}
const round=(v:number)=>Math.round(v*1000)/1000;
/** Interim targets from the annual target. See «منهجية تحديد المستهدفات» (4 mechanisms). */
export function distributeTargets(mechanism:Distribution,annual:number,count:number,opts:{shares?:number[];previous?:number}={}):number[]|null{
 if(!count||!Number.isFinite(annual)||mechanism==='manual')return null;
 if(mechanism==='equal')return Array.from({length:count},()=>round(annual/count));
 if(mechanism==='fixed')return Array.from({length:count},()=>annual);
 if(mechanism==='workload'){const shares=opts.shares??[];if(shares.length!==count||shares.some(s=>!Number.isFinite(s)||s<0))return null;let total=0;return shares.map(s=>{total+=s;return round(annual*total/100);});}
 const previous=opts.previous;if(previous===undefined||!Number.isFinite(previous))return null;
 const step=(annual-previous)/count;return Array.from({length:count},(_,i)=>round(previous+step*(i+1)));
}

/** Safe arithmetic parser: numbers, single-letter variables, + - * / × ÷, parentheses. No code execution. */
export function evaluateKpiFormula(expression:string,vars:Record<string,number>,known?:string[]):{value:number}|{error:string}{
 const src=expression.replace(/×/g,'*').replace(/÷/g,'/').replace(/\s+/g,'');
 if(!src)return {error:'اكتب المعادلة.'};
 const tokens=src.match(/\d+(?:\.\d+)?|[A-Z]|[-+*/()]|./g)??[];
 const bad=tokens.find(t=>!/^(\d+(\.\d+)?|[A-Z]|[-+*/()])$/.test(t));if(bad)return {error:'رمز غير مسموح في المعادلة: '+bad};
 const unknown=tokens.find(t=>/^[A-Z]$/.test(t)&&(known?!known.includes(t):!(t in vars)));if(unknown)return {error:'المتغير '+unknown+' غير معرف.'};
 let i=0;
 const peek=()=>tokens[i];
 function primary():number{const t=tokens[i++];if(t===undefined)throw Error('المعادلة غير مكتملة.');if(t==='('){const v=expr();if(tokens[i++]!==')')throw Error('الأقواس غير متوازنة.');return v;}if(t==='-')return -primary();if(t==='+')return primary();if(/^\d/.test(t))return Number(t);if(/^[A-Z]$/.test(t))return vars[t]??1;throw Error('المعادلة غير مكتملة.');}
 function term():number{let v=primary();while(peek()==='*'||peek()==='/'){const op=tokens[i++],r=primary();v=op==='*'?v*r:v/r;}return v;}
 function expr():number{let v=term();while(peek()==='+'||peek()==='-'){const op=tokens[i++],r=term();v=op==='+'?v+r:v-r;}return v;}
 try{const value=expr();if(i<tokens.length)throw Error(tokens[i]===')'?'الأقواس غير متوازنة.':'المعادلة غير مكتملة.');if(!Number.isFinite(value))return {error:'ناتج المعادلة غير محدود (قسمة على صفر؟).'};return {value};}catch(e){return {error:(e as Error).message};}
}
/** Achievement % compares actual with target by polarity. Actual value and achievement stay separate. */
export function achievement(actual:number,target:number,polarity:Polarity):number|null{
 if(!Number.isFinite(actual)||!Number.isFinite(target))return null;
 if(polarity==='negative')return actual===0?null:round(target/actual*100);
 return target===0?null:round(actual/target*100);
}
