'use client';
import {useMemo,useState,type FormEvent} from 'react';
import {Check,Plus,Trash2,X,Info} from 'lucide-react';
import type {AppState} from '@/lib/domain';
import type {DesignRecord} from '@/lib/strategy-design';
import {
 kpiCardFields,kpiWizardSteps,listLabels,methodLabels,frequencyLabels,polarityLabels,distributionLabels,
 fieldOn,fieldRequired,alwaysRequired,validKpiCard,periodColumns,distributeTargets,evaluateKpiFormula,cardCustomFields,customTypeLabels,stageLabels,
 type KpiCardConfig,type KpiCustomField,type KpiCustomType,type KpiCardList,type KpiStage,type CalcMethod,type Frequency,type Polarity,type Distribution,
} from '@/lib/kpi-card';

const stageTitles:Record<KpiStage,string>={definition:'المرحلة 1 — التعريف والتصنيف',measurement:'المرحلة 2 — القياس والاحتساب',targets:'المرحلة 4 — خط الأساس والمستهدفات'};

/* ───────────── Settings: which fields show, which are mandatory, and the option lists ───────────── */
export function KpiCardSettings({config,busy,onChange}:{config:KpiCardConfig;busy:boolean;onChange:(next:KpiCardConfig)=>Promise<unknown>}){
 const [error,setError]=useState(''),[adding,setAdding]=useState<Partial<Record<KpiCardList,string>>>({}),[newType,setNewType]=useState<KpiCustomType>('text'),[removing,setRemoving]=useState('');
 async function apply(next:KpiCardConfig){const problem=validKpiCard(next);if(problem){setError(problem);return false;}setError('');await onChange(next);return true;}
 const custom=cardCustomFields(config),setCustom=(next:KpiCustomField[])=>apply({...config,custom:next});
 async function addField(e:FormEvent<HTMLFormElement>){e.preventDefault();const form=e.currentTarget,f=new FormData(form),val=(k:string)=>String(f.get(k)??'').trim();
  const field:KpiCustomField={id:'F-'+crypto.randomUUID().slice(0,8),label:val('label'),type:newType,stage:val('stage') as KpiStage,required:f.get('required')==='on',...(newType==='list'?{options:[...new Set(val('options').split(/[،,\n]/).map(v=>v.trim()).filter(Boolean))]}:{}),...(val('help')?{help:val('help')}:{})};
  if(await setCustom([...custom,field])){form.reset();setNewType('text');}}
 const setField=(code:string,patch:Partial<{enabled:boolean;required:boolean}>)=>apply({...config,fields:{...config.fields,[code]:{...config.fields[code],...patch}}});
 function toggle<K extends 'methods'|'frequencies'|'polarities'|'distributions'>(group:K,key:string,on:boolean){void apply({...config,[group]:{...config[group],[key]:on}});}
 return <div className="kpi-card-settings">
  <p className="form-hint">هذه بطاقة تعريف مؤشر الأداء لهذا المستوى، وفق «المتطلبات الوظيفية لإنشاء بطاقات مؤشرات الأداء». يمكن جعل أي حقل إلزاميًا أو اختياريًا (عدا الاسم والرمز)، وإخفاء الحقول غير الأساسية. تُحفظ في مسودة الرسم وتُطبق بعد الاعتماد.</p>
  {error&&<p role="alert" className="form-error">{error}</p>}
  {(Object.keys(stageTitles) as KpiStage[]).map(stage=><fieldset key={stage} disabled={busy}><legend>{stageTitles[stage]}</legend><div className="table-scroll"><table className="kpi-field-table"><thead><tr><th>الرمز</th><th>الحقل</th><th>في البطاقة</th><th>الإدخال</th></tr></thead><tbody>
   {kpiCardFields.filter(f=>f.stage===stage).map(f=>{const on=fieldOn(config,f.code);return <tr key={f.code}><td dir="ltr"><code>{f.code}</code></td><td><strong>{f.label}</strong><small className="subtle">{f.help}</small></td>
    <td>{f.locked?<span className="badge achieved">أساسي</span>:<input type="checkbox" aria-label={'إظهار '+f.label} checked={on} onChange={e=>void setField(f.code,{enabled:e.target.checked})}/>}</td>
    <td>{alwaysRequired.includes(f.code)?<span className="subtle">{f.input==='auto'?'تلقائي':'دائمًا'}</span>:f.input==='chart'?<span className="subtle">للقراءة فقط</span>:<RequiredSwitch label={f.label} disabled={!on} checked={fieldRequired(config,f.code)} onChange={v=>void setField(f.code,{enabled:on,required:v})}/>}</td></tr>;})}
   {custom.filter(f=>f.stage===stage).map(f=><tr key={f.id} className="kpi-custom-row"><td><span className="badge partial">مضاف</span></td><td><strong>{f.label}</strong><small className="subtle">{customTypeLabels[f.type]}{f.type==='list'?': '+(f.options??[]).join('، '):''}{f.help?' — '+f.help:''}</small></td>
    <td>{removing===f.id?<span className="kpi-confirm"><button type="button" className="text-button danger" onClick={()=>{setRemoving('');void setCustom(custom.filter(x=>x.id!==f.id));}}>تأكيد الحذف</button><button type="button" className="text-button" onClick={()=>setRemoving('')}>إلغاء</button></span>:<button type="button" className="icon-button delete-icon" aria-label={'حذف الحقل '+f.label} title="حذف الحقل من البطاقة" onClick={()=>setRemoving(f.id)}><Trash2 size={15}/></button>}</td>
    <td><RequiredSwitch label={f.label} checked={f.required} onChange={v=>void setCustom(custom.map(x=>x.id===f.id?{...x,required:v}:x))}/></td></tr>)}
  </tbody></table></div></fieldset>)}
  <fieldset disabled={busy} className="kpi-add-field"><legend>إضافة حقل إلى البطاقة</legend><p className="form-hint">الحقول المعلّمة «أساسي» ثابتة في كل بطاقة مؤشر ولا تُحذف. أضف هنا حقولًا خاصة بهذا المستوى؛ تظهر بعد اعتماد الرسم في نموذج إدخال المؤشر (تبويب «الحقول الإضافية») وفي بطاقته. حذف الحقل لا يمسح القيم المحفوظة سابقًا في المؤشرات.</p>
   <form className="kpi-add-form" onSubmit={addField}><label>اسم الحقل<input name="label" required maxLength={80} placeholder="مثال: الجهة المستفيدة"/></label><label>نوع الإدخال<select value={newType} onChange={e=>setNewType(e.target.value as KpiCustomType)}>{(Object.keys(customTypeLabels) as KpiCustomType[]).map(t=><option key={t} value={t}>{customTypeLabels[t]}</option>)}</select></label><label>المرحلة<select name="stage" defaultValue="definition">{(Object.keys(stageLabels) as KpiStage[]).map(st=><option key={st} value={st}>{stageLabels[st]}</option>)}</select></label>{newType==='list'&&<label className="wide">الخيارات (افصل بينها بفاصلة)<input name="options" required placeholder="خيار أول، خيار ثانٍ"/></label>}<label className="wide">وصف مختصر (اختياري)<input name="help" maxLength={200} placeholder="يظهر تحت الحقل لتوضيح المطلوب"/></label><label className="checkbox-field"><input type="checkbox" name="required"/> إدخال إلزامي</label><button className="button primary" type="submit"><Plus size={15}/> إضافة الحقل</button></form>
  </fieldset>
  <fieldset disabled={busy}><legend>خيارات الاحتساب والقياس</legend>
   <div className="kpi-toggle-group"><strong>آليات الاحتساب المتاحة (CAL-01)</strong>{(Object.keys(methodLabels) as CalcMethod[]).map(k=><label key={k}><input type="checkbox" checked={config.methods[k]} onChange={e=>toggle('methods',k,e.target.checked)}/> {methodLabels[k].title}</label>)}</div>
   <div className="kpi-toggle-group"><strong>دوريات القياس (CAL-03)</strong>{(Object.keys(frequencyLabels) as Frequency[]).map(k=><label key={k}><input type="checkbox" checked={config.frequencies[k]} onChange={e=>toggle('frequencies',k,e.target.checked)}/> {frequencyLabels[k]}</label>)}</div>
   <div className="kpi-toggle-group"><strong>القطبية (CAL-05)</strong>{(Object.keys(polarityLabels) as Polarity[]).map(k=><label key={k}><input type="checkbox" checked={config.polarities[k]} onChange={e=>toggle('polarities',k,e.target.checked)}/> {polarityLabels[k]}</label>)}</div>
   <div className="kpi-toggle-group"><strong>آليات توزيع المستهدفات المرحلية (TGT-04)</strong>{(['equal','fixed','workload','historical'] as const).map(k=><label key={k}><input type="checkbox" checked={config.distributions[k]} onChange={e=>toggle('distributions',k,e.target.checked)}/> {distributionLabels[k].title}</label>)}</div>
   <div className="form-grid"><label>حد أحرف وصف المؤشر<input type="number" min={50} max={5000} defaultValue={config.descriptionMax} key={'d'+config.descriptionMax} onBlur={e=>{const v=Number(e.target.value);if(v!==config.descriptionMax)void apply({...config,descriptionMax:v});}}/></label><label>حد أحرف مبررات المستهدفات<input type="number" min={50} max={5000} defaultValue={config.justificationMax} key={'j'+config.justificationMax} onBlur={e=>{const v=Number(e.target.value);if(v!==config.justificationMax)void apply({...config,justificationMax:v});}}/></label></div>
  </fieldset>
  <fieldset disabled={busy}><legend>قوائم الخيارات</legend><p className="form-hint">الخيارات التي تظهر في القوائم المنسدلة لبطاقة المؤشر. أضف خيارًا أو احذفه؛ تبقى القائمة بخيار واحد على الأقل.</p><div className="kpi-lists">{(Object.keys(listLabels) as KpiCardList[]).map(list=>{const items=config.lists[list],min=list==='baselineSources'?0:1;return <section key={list} className="kpi-list" aria-label={listLabels[list]}>
   <header><strong>{listLabels[list]}</strong><span className="kpi-list-count">{items.length}</span></header>
   {list==='numberUnits'&&<small className="subtle">تظهر عند اختيار «رقم» في وحدة القياس.</small>}
   {items.length?<ul>{items.map(item=><li key={item}><span>{item}</span><button type="button" aria-label={'حذف '+item} title={items.length<=min?'تبقى القائمة بخيار واحد على الأقل':'حذف'} disabled={items.length<=min} onClick={()=>void apply({...config,lists:{...config.lists,[list]:items.filter(v=>v!==item)}})}><X size={12}/></button></li>)}</ul>:<p className="subtle">لا توجد خيارات.</p>}
   <form onSubmit={e=>{e.preventDefault();const v=(adding[list]??'').trim();if(!v)return;if(items.includes(v)){setError('الخيار موجود في القائمة.');return;}setAdding({...adding,[list]:''});void apply({...config,lists:{...config.lists,[list]:[...items,v]}});}}><input aria-label={'خيار جديد في '+listLabels[list]} maxLength={80} placeholder="أضف خيارًا…" value={adding[list]??''} onChange={e=>setAdding({...adding,[list]:e.target.value})}/><button type="submit" disabled={!(adding[list]??'').trim()} aria-label={'إضافة إلى '+listLabels[list]}><Plus size={15}/> إضافة</button></form></section>;})}</div></fieldset>
 </div>;
}

/* ───────────── Preview: the KPI creation wizard exactly as users will fill it ───────────── */
type Variable={symbol:string;name:string;unit:string};
type YearRow={year:number;annual:string;periods:Record<string,string>};
type Draft={
 name:string;description:string;owner:string;ambassador:string;level:string;classification:string;nature:string;
 activationMode:'quarter'|'date';activationYear:string;activationQuarter:string;activationDate:string;lifeValue:string;lifeUnit:'quarters'|'years';
 strategicObjective:string;operationalObjective:string;
 method:CalcMethod|'';unit:string;numberUnit:string;frequency:Frequency|'';temporal:string;polarity:Polarity|'';
 variables:Variable[];formula:string;tests:Record<string,string>;directSource:string;
 compositeRule:'weighted'|'average'|'sum';compositeBasis:'achievement'|'actual';components:{id:string;weight:string}[];
 integrationSystem:string;integrationField:string;integrationSync:string;
 baselineMode:'value'|'none'|'later'|'';baseline:string;baselineYear:string;baselineSource:string;
 years:YearRow[];distribution:Distribution;shares:Record<string,string>;justification:string;
};
const thisYear=new Date().getFullYear();
const emptyDraft=():Draft=>({name:'',description:'',owner:'',ambassador:'',level:'',classification:'',nature:'',activationMode:'quarter',activationYear:String(thisYear+1),activationQuarter:'Q1',activationDate:'',lifeValue:'',lifeUnit:'years',strategicObjective:'',operationalObjective:'',method:'',unit:'',numberUnit:'',frequency:'',temporal:'',polarity:'',variables:[{symbol:'A',name:'',unit:''},{symbol:'B',name:'',unit:''}],formula:'',tests:{},directSource:'',compositeRule:'weighted',compositeBasis:'achievement',components:[],integrationSystem:'',integrationField:'',integrationSync:'يومي',baselineMode:'',baseline:'',baselineYear:String(thisYear),baselineSource:'',years:[],distribution:'manual',shares:{},justification:''});
const num=(v:string)=>v.trim()!==''&&Number.isFinite(Number(v));

export function KpiCardPreview({config,data,strategyId,records,levelName}:{config:KpiCardConfig;data:AppState;strategyId:string;records:DesignRecord[];levelName:string}){
 const [cv,setCv]=useState<Record<string,string>>({}),[d,setD]=useState<Draft>(emptyDraft),[step,setStep]=useState(1),[done,setDone]=useState<number[]>([]),[errors,setErrors]=useState<Record<string,string>>({}),[note,setNote]=useState('');
 const set=(patch:Partial<Draft>)=>{setD(v=>({...v,...patch}));setNote('');};
 const users=data.users.filter(u=>u.active!==false);
 const code=useMemo(()=>'KPI-'+String(data.kpis.length+1).padStart(4,'0'),[data.kpis.length]);
 const objectives=records.filter(r=>r.kind==='objective');
 const byId=new Map(objectives.map(r=>[r.id,r]));
 const ancestors=(id:string)=>{const out:string[]=[];let r=byId.get(id),guard=0;while(r?.parentId&&guard++<20){out.push(r.parentId);r=byId.get(r.parentId);}return out;};
 const strategic=objectives.filter(r=>(r.row.type??'هدف استراتيجي')==='هدف استراتيجي');
 const operational=objectives.filter(r=>r.row.type==='هدف تشغيلي'&&(!d.strategicObjective||ancestors(r.id).includes(d.strategicObjective)));
 const showOperational=fieldOn(config,'DEF-11')&&d.level==='تشغيلي';
 const unitSymbol=d.unit.includes('%')?'%':d.unit==='رقم'?d.numberUnit:d.unit;
 const columns=d.frequency?periodColumns(d.frequency):[];
 const strategyKpis=data.kpis.filter(k=>(k.strategyId??'STR-1')===strategyId);

 function validate(s:number):Record<string,string>{
  const e:Record<string,string>={},need=(code:string,key:string,value:string,msg='هذا الحقل إلزامي.')=>{if(fieldRequired(config,code)&&!value.trim())e[key]=msg;};
  if(s===1){
   need('DEF-01','name',d.name,'اكتب اسم المؤشر.');
   if(d.name.trim()&&data.kpis.some(k=>k.name.trim()===d.name.trim()))e.nameWarn='يوجد مؤشر بالاسم نفسه. التشابه مسموح بين وحدات مختلفة.';
   need('DEF-03','description',d.description,'اكتب وصف المؤشر.');if(d.description.length>config.descriptionMax)e.description='تجاوز الوصف '+config.descriptionMax+' حرف.';
   need('DEF-04','owner',d.owner,'اختر مالك المؤشر.');need('DEF-05','ambassador',d.ambassador,'اختر سفير الأداء.');
   need('DEF-06','level',d.level);if(fieldOn(config,'DEF-07'))need('DEF-07','classification',d.classification);if(fieldOn(config,'DEF-08'))need('DEF-08','nature',d.nature);
   if(!fieldRequired(config,'DEF-09')){}else if(d.activationMode==='quarter'){if(!num(d.activationYear))e.activation='اختر سنة وربع التفعيل.';}else{if(!d.activationDate)e.activation='اختر تاريخ التفعيل.';else if(!num(d.lifeValue)||Number(d.lifeValue)<=0)e.activation='حدد عمر المؤشر بالأرباع أو السنوات.';}
   need('DEF-10','strategicObjective',d.strategicObjective,'اختر الهدف الاستراتيجي المرتبط.');
   if(showOperational)need('DEF-11','operationalObjective',d.operationalObjective,'المؤشر التشغيلي يحتاج هدفًا تشغيليًا.');
   if(d.operationalObjective&&!operational.some(o=>o.id===d.operationalObjective))e.operationalObjective='الهدف التشغيلي لا يتبع الهدف الاستراتيجي المختار. أعد تحديده.';
  }
  if(s===2){
   if(fieldRequired(config,'CAL-01')&&!d.method)e.method='اختر آلية احتساب المؤشر.';
   if(fieldRequired(config,'CAL-02')&&!d.unit)e.unit='اختر وحدة القياس.';else if(d.unit==='رقم'&&!d.numberUnit)e.unit='اختر نوع الرقم.';
   if(fieldRequired(config,'CAL-03')&&!d.frequency)e.frequency='اختر دورية القياس.';
   if(fieldOn(config,'CAL-04'))need('CAL-04','temporal',d.temporal,'اختر الطبيعة الزمنية.');
   if(fieldRequired(config,'CAL-05')&&!d.polarity)e.polarity='اختر قطبية المؤشر.';
   if(d.method==='formula'){
    const symbols=d.variables.map(v=>v.symbol);
    if(fieldRequired(config,'CAL-06')&&!d.variables.length)e.variables='أضف متغيرًا واحدًا على الأقل.';
    else if(d.variables.some(v=>!v.name.trim()))e.variables='اكتب اسم كل متغير.';
    else if(new Set(symbols).size!==symbols.length)e.variables='رمز المتغير مكرر.';
    if(fieldRequired(config,'CAL-07')||d.formula.trim()){const r=evaluateKpiFormula(d.formula,{},symbols);if('error' in r)e.formula=r.error;}
   }
   if(d.method==='direct'&&!d.directSource.trim())e.directSource='اذكر مصدر النتيجة ومنهجية احتسابها.';
   if(d.method==='composite'){if(!d.components.length)e.components='اختر مؤشرًا فرعيًا واحدًا على الأقل.';else if(d.compositeRule==='weighted'){const total=d.components.reduce((t,c)=>t+(Number(c.weight)||0),0);if(Math.abs(total-100)>0.001)e.components='مجموع الأوزان يجب أن يساوي 100% (الحالي '+total+'%).';}}
   if(d.method==='integration'&&(!d.integrationSystem.trim()||!d.integrationField.trim()))e.integration='حدد النظام المصدر والحقل المستورد.';
  }
  if(s===4){
   if(fieldRequired(config,'TGT-01')&&!d.baselineMode)e.baseline='اختر قيمة خط الأساس أو «لا يوجد» أو «سيحدد بعد أول دورة قياس».';
   else if(d.baselineMode==='value'&&!num(d.baseline))e.baseline='اكتب قيمة رقمية لخط الأساس.';
   if(d.baselineMode!=='none'&&fieldOn(config,'TGT-02'))need('TGT-02','baselineYear',d.baselineYear,'اختر سنة خط الأساس.');
   if(d.baselineMode!=='none'&&fieldOn(config,'TGT-03'))need('TGT-03','baselineSource',d.baselineSource,'اختر مصدر خط الأساس.');
   if(!fieldRequired(config,'TGT-04')&&!d.years.length){}
   else if(!d.frequency)e.targets='حدد دورية القياس في المرحلة 2 أولًا.';
   else if(!d.years.length)e.targets='أضف سنة واحدة على الأقل.';
   else if(d.years.some(y=>!num(y.annual)||columns.some(c=>!num(y.periods[c.key]??''))))e.targets='أكمل المستهدف السنوي وكل مستهدف مرحلي مستحق. الفارغ لا يعامل كصفر.';
   if(fieldOn(config,'TGT-06')){need('TGT-06','justification',d.justification,'اكتب مبررات تحديد المستهدفات.');if(d.justification.length>config.justificationMax)e.justification='تجاوزت المبررات '+config.justificationMax+' حرف.';}
  }
  const stage=kpiWizardSteps.find(w=>w.step===s)?.stage;for(const f of cardCustomFields(config))if(f.stage===stage&&f.required&&!(cv[f.id]??'').trim())e['card:'+f.id]='هذا الحقل إلزامي.';
  return e;
 }
 function next(){const e=validate(step),blocking=Object.keys(e).filter(k=>!k.endsWith('Warn'));setErrors(e);if(blocking.length)return;setDone(v=>[...new Set([...v,step])]);setStep(Math.min(8,step+1));}
 function goto(s:number){if(s<=step||done.includes(s-1)||s===step+1&&!kpiWizardSteps.find(w=>w.step===step)?.stage){setErrors({});setStep(s);}}
 const err=(k:string)=>errors[k]?<small className="form-error" role="alert">{errors[k]}</small>:null;
 const req=(code:string)=>fieldRequired(config,code)?<span className="req" aria-hidden="true">*</span>:null;
 const current=kpiWizardSteps.find(w=>w.step===step)!;

 function addYear(){const years=d.years.map(y=>y.year),start=years.length?Math.max(...years)+1:d.activationMode==='quarter'&&num(d.activationYear)?Number(d.activationYear):d.activationDate?new Date(d.activationDate).getFullYear():thisYear+1;set({years:[...d.years,{year:start,annual:'',periods:{}}]});}
 function applyDistribution(){if(d.distribution==='manual')return;const shares=columns.map(c=>Number(d.shares[c.key]));if(d.distribution==='workload'&&Math.abs(shares.reduce((a,b)=>a+(b||0),0)-100)>0.001){setErrors({targets:'مجموع نسب النشاط للفترات يجب أن يساوي 100%.'});return;}
  const years=d.years.map((y,i)=>{if(!num(y.annual))return y;const previous=i?Number(d.years[i-1].annual):d.baselineMode==='value'&&num(d.baseline)?Number(d.baseline):undefined;const values=distributeTargets(d.distribution,Number(y.annual),columns.length,{shares,previous});return values?{...y,periods:Object.fromEntries(columns.map((c,k)=>[c.key,String(values[k])]))}:y;});
  set({years});setErrors({});}

 return <section className="kpi-wizard" dir="rtl">
  <header className="kpi-wizard-head"><div><h3>إنشاء مؤشر أداء جديد</h3><p className="subtle">إعداد بطاقة المؤشر وتحديد خصائصه الأساسية وربطه بالاستراتيجية والتنفيذ — مستوى «{levelName}».</p></div><span className="badge partial">معاينة — لا تُحفظ البيانات</span></header>
  <ol className="kpi-stepper">{kpiWizardSteps.map(w=><li key={w.step} className={(w.step===step?'current ':'')+(done.includes(w.step)?'done ':'')+(w.stage?'':'undocumented')}><button type="button" onClick={()=>goto(w.step)} aria-current={w.step===step?'step':undefined}><span className="kpi-step-dot">{done.includes(w.step)?<Check size={14}/>:w.step}</span><span>{w.title}</span></button></li>)}</ol>
  <div className="kpi-progress" aria-label={'التقدم '+done.length+' من 8'}><span style={{width:(done.length/8*100)+'%'}}/></div>
  <div className="kpi-step-card"><div className="kpi-step-title"><div><h4>{current.title}</h4><p className="subtle">{current.hint}</p></div><span className="badge">الخطوة {step} من 8</span></div>

  {step===1&&<div className="kpi-grid">
   <label className="span-2"><span className="kpi-label">اسم المؤشر {req('DEF-01')}</span><input value={d.name} maxLength={200} placeholder="أدخل اسم المؤشر" onChange={e=>set({name:e.target.value})}/>{err('name')}{errors.nameWarn&&<small className="form-hint">{errors.nameWarn}</small>}</label>
   <label><span className="kpi-label">رمز المؤشر {req('DEF-02')} <span title="يولده النظام ولا يتغير بتغيير الاسم أو المالك"><Info size={13}/></span></span><input value={code} readOnly dir="ltr"/></label>
   <label className="span-3"><span className="kpi-label">وصف المؤشر {req('DEF-03')}</span><textarea rows={3} value={d.description} placeholder="اشرح ماذا يقيس المؤشر وحدود قياسه…" onChange={e=>set({description:e.target.value})}/><small className="subtle" dir="ltr">{d.description.length} / {config.descriptionMax}</small>{err('description')}</label>
   <label><span className="kpi-label">مالك المؤشر {req('DEF-04')}</span><select value={d.owner} onChange={e=>set({owner:e.target.value})}><option value="">اختر مالك المؤشر</option>{users.map(u=><option key={u.id} value={u.id}>{u.name}{u.group?' — '+u.group:''}</option>)}</select>{err('owner')}</label>
   <label><span className="kpi-label">سفير الأداء {req('DEF-05')}</span><select value={d.ambassador} onChange={e=>set({ambassador:e.target.value})}><option value="">اختر سفير الأداء</option>{users.map(u=><option key={u.id} value={u.id}>{u.name}{u.group?' — '+u.group:''}</option>)}</select>{err('ambassador')}</label>
   <label><span className="kpi-label">مستوى المؤشر {req('DEF-06')}</span><select value={d.level} onChange={e=>set({level:e.target.value,operationalObjective:e.target.value==='تشغيلي'?d.operationalObjective:''})}><option value="">اختر مستوى المؤشر</option>{config.lists.levels.map(v=><option key={v}>{v}</option>)}</select>{err('level')}</label>
   {fieldOn(config,'DEF-07')&&<label><span className="kpi-label">تصنيف المؤشر {req('DEF-07')}</span><select value={d.classification} onChange={e=>set({classification:e.target.value})}><option value="">اختر تصنيف المؤشر</option>{config.lists.classifications.map(v=><option key={v}>{v}</option>)}</select>{err('classification')}</label>}
   {fieldOn(config,'DEF-08')&&<label><span className="kpi-label">طبيعة المؤشر {req('DEF-08')}</span><select value={d.nature} onChange={e=>set({nature:e.target.value})}><option value="">اختر طبيعة المؤشر</option>{config.lists.natures.map(v=><option key={v}>{v}</option>)}</select>{err('nature')}</label>}
   <div className="span-3 kpi-activation"><span className="kpi-label">تاريخ التفعيل {req('DEF-09')}</span><div className="kpi-segment" role="radiogroup" aria-label="طريقة تحديد التفعيل"><label><input type="radio" checked={d.activationMode==='quarter'} onChange={()=>set({activationMode:'quarter'})}/> السنة والربع</label><label><input type="radio" checked={d.activationMode==='date'} onChange={()=>set({activationMode:'date'})}/> تاريخ يدوي وعمر المؤشر</label></div>
    {d.activationMode==='quarter'?<div className="kpi-inline"><select aria-label="ربع التفعيل" value={d.activationQuarter} onChange={e=>set({activationQuarter:e.target.value})}>{['Q1','Q2','Q3','Q4'].map(q=><option key={q}>{q}</option>)}</select><input aria-label="سنة التفعيل" type="number" min={2000} max={2100} value={d.activationYear} onChange={e=>set({activationYear:e.target.value})}/></div>
    :<div className="kpi-inline"><input aria-label="تاريخ التفعيل" type="date" value={d.activationDate} onChange={e=>set({activationDate:e.target.value})}/><input aria-label="عمر المؤشر" type="number" min={1} placeholder="عمر المؤشر" value={d.lifeValue} onChange={e=>set({lifeValue:e.target.value})}/><select aria-label="وحدة عمر المؤشر" value={d.lifeUnit} onChange={e=>set({lifeUnit:e.target.value as Draft['lifeUnit']})}><option value="years">سنوات</option><option value="quarters">أرباع</option></select></div>}{err('activation')}</div>
   <label className={showOperational?'':'span-2'}><span className="kpi-label">الهدف الاستراتيجي المرتبط {req('DEF-10')}</span><select value={d.strategicObjective} onChange={e=>set({strategicObjective:e.target.value,operationalObjective:''})}><option value="">اختر الهدف الاستراتيجي المرتبط</option>{strategic.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select>{!strategic.length&&<small className="subtle">لا توجد أهداف استراتيجية في هذه الاستراتيجية بعد.</small>}{err('strategicObjective')}</label>
   {showOperational&&<label className="span-2"><span className="kpi-label">الهدف التشغيلي المرتبط {req('DEF-11')}</span><select value={d.operationalObjective} disabled={!d.strategicObjective} onChange={e=>set({operationalObjective:e.target.value})}><option value="">{d.strategicObjective?'اختر الهدف التشغيلي المرتبط':'اختر الهدف الاستراتيجي أولًا'}</option>{operational.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select>{d.strategicObjective&&!operational.length&&<small className="subtle">لا توجد أهداف تشغيلية تابعة لهذا الهدف.</small>}{err('operationalObjective')}</label>}
  </div>}

  {step===2&&<div className="kpi-grid">
   <div className="span-3"><span className="kpi-label">آلية احتساب المؤشر {req('CAL-01')}</span><div className="kpi-methods" role="radiogroup" aria-label="آلية احتساب المؤشر">{(Object.keys(methodLabels) as CalcMethod[]).filter(m=>config.methods[m]).map(m=><label key={m} className={d.method===m?'selected':''}><input type="radio" name="kpi-method" checked={d.method===m} onChange={()=>set({method:m})}/><strong>{methodLabels[m].title}</strong><small>{methodLabels[m].hint}</small></label>)}</div>{err('method')}</div>
   <label><span className="kpi-label">وحدة القياس {req('CAL-02')}</span><select value={d.unit} onChange={e=>set({unit:e.target.value,numberUnit:''})}><option value="">اختر الوحدة</option>{config.lists.units.map(v=><option key={v}>{v}</option>)}</select>{d.unit==='رقم'&&<select aria-label="نوع الرقم" value={d.numberUnit} onChange={e=>set({numberUnit:e.target.value})}><option value="">اختر نوع الرقم</option>{config.lists.numberUnits.map(v=><option key={v}>{v}</option>)}</select>}{err('unit')}</label>
   <label><span className="kpi-label">دورية القياس {req('CAL-03')}</span><select value={d.frequency} onChange={e=>set({frequency:e.target.value as Frequency,years:d.years.map(y=>({...y,periods:{}})),shares:{}})}><option value="">اختر الدورية</option>{(Object.keys(frequencyLabels) as Frequency[]).filter(f=>config.frequencies[f]).map(f=><option key={f} value={f}>{frequencyLabels[f]}</option>)}</select>{err('frequency')}</label>
   {fieldOn(config,'CAL-04')&&<label><span className="kpi-label">الطبيعة الزمنية {req('CAL-04')}</span><select value={d.temporal} onChange={e=>set({temporal:e.target.value})}><option value="">اختر</option>{config.lists.temporal.map(v=><option key={v}>{v}</option>)}</select>{err('temporal')}</label>}
   <label><span className="kpi-label">قطبية المؤشر {req('CAL-05')}</span><select value={d.polarity} onChange={e=>set({polarity:e.target.value as Polarity})}><option value="">اختر القطبية</option>{(Object.keys(polarityLabels) as Polarity[]).filter(p=>config.polarities[p]).map(p=><option key={p} value={p}>{polarityLabels[p]}</option>)}</select>{err('polarity')}</label>

   {d.method==='formula'&&<div className="span-3 kpi-formula">
    <div><h5>متغيرات المعادلة {req('CAL-06')}</h5><p className="subtle">المتغيرات المستخدمة في معادلة المؤشر وتعريفها. يُدخل السفير قيمها في كل دورة قياس.</p>
     <table className="kpi-vars"><thead><tr><th>الرمز</th><th>اسم المتغير</th><th>الوحدة</th><th>قيمة تجريبية</th><th>الإجراءات</th></tr></thead><tbody>{d.variables.map((v,i)=><tr key={v.symbol}><td><button type="button" className="kpi-symbol" title="إدراج في المعادلة" onClick={()=>set({formula:d.formula+v.symbol})}>{v.symbol}</button></td><td><input aria-label={'اسم المتغير '+v.symbol} value={v.name} placeholder="اسم المتغير" onChange={e=>set({variables:d.variables.map((x,k)=>k===i?{...x,name:e.target.value}:x)})}/></td><td><input aria-label={'وحدة المتغير '+v.symbol} value={v.unit} placeholder="موظف" onChange={e=>set({variables:d.variables.map((x,k)=>k===i?{...x,unit:e.target.value}:x)})}/></td><td><input aria-label={'قيمة تجريبية '+v.symbol} type="number" step="any" dir="ltr" value={d.tests[v.symbol]??''} onChange={e=>set({tests:{...d.tests,[v.symbol]:e.target.value}})}/></td><td><button type="button" className="icon-button delete-icon" aria-label={'حذف المتغير '+v.symbol} disabled={new RegExp(v.symbol).test(d.formula)} title={new RegExp(v.symbol).test(d.formula)?'عدّل المعادلة قبل حذف متغير مستخدم':''} onClick={()=>set({variables:d.variables.filter((_,k)=>k!==i)})}><Trash2 size={15}/></button></td></tr>)}</tbody></table>
     <button type="button" className="button secondary" disabled={d.variables.length>=26} onClick={()=>{const used=new Set(d.variables.map(v=>v.symbol)),symbol='ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').find(c=>!used.has(c))!;set({variables:[...d.variables,{symbol,name:'',unit:''}]});}}><Plus size={14}/> إضافة متغير جديد</button>{err('variables')}</div>
    <div className="kpi-formula-box"><h5>معادلة المؤشر {req('CAL-07')}</h5><input dir="ltr" className="kpi-formula-input" aria-label="معادلة المؤشر" placeholder="(A / B) × 100" value={d.formula} onChange={e=>set({formula:e.target.value.toUpperCase()})}/><div className="kpi-ops">{['+','−','×','÷','(',')'].map(op=><button key={op} type="button" onClick={()=>set({formula:d.formula+(op==='−'?'-':op)})}>{op}</button>)}<button type="button" onClick={()=>set({formula:''})}>مسح</button></div>{err('formula')}
     {(()=>{if(!d.formula.trim())return null;const vars=Object.fromEntries(d.variables.map(v=>[v.symbol,Number(d.tests[v.symbol])]));const ready=d.variables.every(v=>!new RegExp(v.symbol).test(d.formula)||num(d.tests[v.symbol]??''));const r=evaluateKpiFormula(d.formula,vars,d.variables.map(v=>v.symbol));return 'error' in r?null:ready?<p className="kpi-result">القيمة الفعلية التجريبية: <strong dir="ltr">{Math.round(r.value*100)/100}{unitSymbol==='%'?'%':' '+unitSymbol}</strong></p>:<p className="subtle">المعادلة صالحة. أدخل قيمًا تجريبية للمتغيرات لاختبارها.</p>;})()}
     <p className="form-hint"><Info size={13}/> سيتم احتساب القيمة الفعلية تلقائيًا بعد إدخال قيم المتغيرات أثناء دورة القياس.</p></div>
   </div>}
   {d.method==='direct'&&<label className="span-3">مصدر النتيجة ومنهجية احتسابها<textarea rows={2} value={d.directSource} placeholder="مثال: نتيجة استبيان الرضا السنوي المعتمد من الإدارة المالكة" onChange={e=>set({directSource:e.target.value})}/>{err('directSource')}</label>}
   {d.method==='composite'&&<div className="span-3 kpi-composite"><div className="kpi-inline"><label>قاعدة الاحتساب<select value={d.compositeRule} onChange={e=>set({compositeRule:e.target.value as Draft['compositeRule']})}><option value="weighted">متوسط موزون</option><option value="average">متوسط</option><option value="sum">مجموع</option></select></label><label>أساس الاحتساب<select value={d.compositeBasis} onChange={e=>set({compositeBasis:e.target.value as Draft['compositeBasis']})}><option value="achievement">نسب تحقيق المستهدفات</option><option value="actual">القيم الفعلية المتجانسة</option></select></label></div>
    {strategyKpis.length?<ul className="kpi-components">{strategyKpis.slice(0,40).map(k=>{const c=d.components.find(x=>x.id===k.id);return <li key={k.id}><label><input type="checkbox" checked={!!c} onChange={e=>set({components:e.target.checked?[...d.components,{id:k.id,weight:''}]:d.components.filter(x=>x.id!==k.id)})}/> {k.name} <small dir="ltr" className="subtle">{k.id}</small></label>{c&&d.compositeRule==='weighted'&&<input aria-label={'وزن '+k.name} type="number" min={0} max={100} step="any" placeholder="الوزن %" value={c.weight} onChange={e=>set({components:d.components.map(x=>x.id===k.id?{...x,weight:e.target.value}:x)})}/>}</li>;})}</ul>:<p className="subtle">لا توجد مؤشرات في هذه الاستراتيجية لاختيارها كمؤشرات فرعية.</p>}
    <small className="subtle">يُمنع الربط بالنفس والحلقات. لا تجمع نسب وأعداد وأيام كقيم متجانسة.</small>{err('components')}</div>}
   {d.method==='integration'&&<div className="span-3 kpi-inline"><label>النظام المصدر<input value={d.integrationSystem} placeholder="مثال: نظام الموارد البشرية" onChange={e=>set({integrationSystem:e.target.value})}/></label><label>الحقل أو النتيجة المستوردة<input value={d.integrationField} onChange={e=>set({integrationField:e.target.value})}/></label><label>توقيت المزامنة<select value={d.integrationSync} onChange={e=>set({integrationSync:e.target.value})}>{['يومي','أسبوعي','شهري','عند فتح دورة القياس'].map(v=><option key={v}>{v}</option>)}</select></label>{err('integration')}<small className="subtle span-3">لا تُخزن بيانات الدخول في البطاقة. عند فشل التكامل تبقى آخر نتيجة معتمدة ولا تُعوض القيمة بصفر.</small></div>}
  </div>}

  {step===4&&<div className="kpi-targets">
   <div className="kpi-grid">
    <label><span className="kpi-label">قيمة خط الأساس {req('TGT-01')}</span><select value={d.baselineMode} onChange={e=>set({baselineMode:e.target.value as Draft['baselineMode']})}><option value="">اختر</option><option value="value">قيمة خط الأساس (رقم)</option><option value="none">لا يوجد</option><option value="later">سيحدد بعد أول دورة قياس</option></select>{d.baselineMode==='value'&&<span className="kpi-unit-input"><input aria-label="قيمة خط الأساس" type="number" step="any" dir="ltr" value={d.baseline} onChange={e=>set({baseline:e.target.value})}/><b>{unitSymbol}</b></span>}{err('baseline')}</label>
    {d.baselineMode!=='none'&&fieldOn(config,'TGT-02')&&<label><span className="kpi-label">سنة خط الأساس {req('TGT-02')}</span><input type="number" min={2000} max={2100} value={d.baselineYear} onChange={e=>set({baselineYear:e.target.value})}/>{err('baselineYear')}</label>}
    {d.baselineMode!=='none'&&fieldOn(config,'TGT-03')&&<label><span className="kpi-label">مصدر خط الأساس {req('TGT-03')}</span><select value={d.baselineSource} onChange={e=>set({baselineSource:e.target.value})}><option value="">{fieldRequired(config,'TGT-03')?'اختر المصدر':'اختياري'}</option>{config.lists.baselineSources.map(v=><option key={v}>{v}</option>)}</select>{err('baselineSource')}</label>}
   </div>
   <div className="kpi-targets-layout"><div>
    <h5>المستهدفات السنوية والدورية {req('TGT-04')}</h5>
    {!d.frequency?<p className="form-error">حدد دورية القياس في المرحلة 2 أولًا.</p>:<>
    <div className="kpi-inline kpi-distribution"><label>آلية تحديد المستهدفات المرحلية<select value={d.distribution} onChange={e=>set({distribution:e.target.value as Distribution})}>{(['manual','equal','fixed','workload','historical'] as Distribution[]).filter(k=>k==='manual'||config.distributions[k as Exclude<Distribution,'manual'>]).map(k=><option key={k} value={k}>{distributionLabels[k].title}</option>)}</select></label>{d.distribution!=='manual'&&columns.length>0&&<button type="button" className="button secondary" onClick={applyDistribution}>تطبيق على المستهدفات</button>}</div>
    {d.distribution!=='manual'&&<small className="subtle">{distributionLabels[d.distribution].hint}{d.distribution==='historical'?' (المحقق السابق: خط الأساس للسنة الأولى، ثم مستهدف السنة السابقة.)':''}</small>}
    {d.distribution==='workload'&&columns.length>0&&<div className="kpi-shares">{columns.map(c=><label key={c.key}>{c.label} %<input type="number" min={0} max={100} step="any" value={d.shares[c.key]??''} onChange={e=>set({shares:{...d.shares,[c.key]:e.target.value}})}/></label>)}</div>}
    <div className="table-scroll"><table className="kpi-target-table"><thead><tr><th>السنة</th>{columns.map(c=><th key={c.key}>{c.label}</th>)}<th>السنوي</th><th><span className="sr-only">إجراءات</span></th></tr></thead><tbody>{d.years.map((y,i)=><tr key={y.year}><th>{y.year}</th>{columns.map(c=><td key={c.key}><span className="kpi-unit-input"><input aria-label={y.year+' '+c.label} type="number" step="any" dir="ltr" className={(y.periods[c.key]??'')===''?'missing':''} value={y.periods[c.key]??''} onChange={e=>set({years:d.years.map((r,k)=>k===i?{...r,periods:{...r.periods,[c.key]:e.target.value}}:r)})}/><b>{unitSymbol}</b></span></td>)}<td className="annual"><span className="kpi-unit-input"><input aria-label={'المستهدف السنوي '+y.year} type="number" step="any" dir="ltr" value={y.annual} onChange={e=>set({years:d.years.map((r,k)=>k===i?{...r,annual:e.target.value}:r)})}/><b>{unitSymbol}</b></span></td><td><button type="button" className="icon-button delete-icon" aria-label={'إزالة سنة '+y.year} onClick={()=>set({years:d.years.filter((_,k)=>k!==i)})}><Trash2 size={15}/></button></td></tr>)}</tbody></table></div>
    <button type="button" className="button secondary" onClick={addYear}><Plus size={14}/> إضافة سنة أخرى</button></>}
    {err('targets')}
    {fieldOn(config,'TGT-06')&&<label className="kpi-justification"><span className="kpi-label">مبررات تحديد المستهدفات {req('TGT-06')}</span><textarea rows={3} value={d.justification} placeholder="مثال: وفق الأداء التاريخي والطاقة الاستيعابية والخطط المستقبلية" onChange={e=>set({justification:e.target.value})}/><small className="subtle" dir="ltr">{d.justification.length} / {config.justificationMax}</small>{err('justification')}</label>}
   </div>
   {fieldOn(config,'TGT-07')&&<TargetChart baseline={d.baselineMode==='value'&&num(d.baseline)?{year:Number(d.baselineYear)||thisYear,value:Number(d.baseline)}:undefined} years={d.years.filter(y=>num(y.annual)).map(y=>({year:y.year,value:Number(y.annual)}))} unit={unitSymbol}/>}
   </div>
  </div>}

  {current.stage&&cardCustomFields(config).some(f=>f.stage===current.stage)&&<div className="kpi-grid kpi-custom-fields"><h5 className="span-3">حقول إضافية لمستوى «{levelName}»</h5>{cardCustomFields(config).filter(f=>f.stage===current.stage).map(f=><label key={f.id} className={f.type==='textarea'?'span-3':''}><span className="kpi-label">{f.label} {f.required&&<span className="req" aria-hidden="true">*</span>}</span><CardCustomControl field={f} value={cv[f.id]??''} onChange={v=>{setCv(x=>({...x,[f.id]:v}));setNote('');}}/>{f.help&&<small className="subtle">{f.help}</small>}{err('card:'+f.id)}</label>)}</div>}
  {!current.stage&&<div className="kpi-undocumented"><p>مرحلة «{current.title}» تظهر في قائمة التنقل فقط وليست موثقة بصريًا في ملف المتطلبات بعد.</p><small className="subtle">{current.hint}. ستُضاف حقولها بعد اعتماد تصميمها من إدارة الأداء.</small></div>}

  {note&&<p role="status" className="form-hint">{note}</p>}
  <footer className="kpi-wizard-foot"><button type="button" className="button secondary" onClick={()=>setNote('حفظ كمسودة: في البطاقة الفعلية تُحفظ الحالة حتى مع نقص الحقول. هذه معاينة فقط.')}>حفظ كمسودة</button><span/>{step>1&&<button type="button" className="button secondary" onClick={()=>{setErrors({});setStep(step-1);}}>السابق</button>}{step<8?<button type="button" className="button primary" onClick={next}>التالي</button>:<button type="button" className="button primary" onClick={()=>{setD(emptyDraft());setCv({});setDone([]);setStep(1);setErrors({});}}>إعادة المعاينة</button>}</footer>
  </div>
 </section>;
}

/** TGT-07: read-only line chart. Empty values are gaps, never zeros; the axis follows the data, not 0–100. */
function TargetChart({baseline,years,unit}:{baseline?:{year:number;value:number};years:{year:number;value:number}[];unit:string}){
 const points=[...(baseline?[{...baseline,base:true}]:[]),...years.map(y=>({...y,base:false}))].sort((a,b)=>a.year-b.year||(a.base?-1:1));
 const W=360,H=230,P={l:44,r:16,t:20,b:38};
 if(!points.length)return <div className="kpi-chart"><h5>المستهدف السنوي</h5><p className="subtle">يظهر الرسم بعد إدخال خط الأساس أو مستهدف سنوي.</p></div>;
 const values=points.map(p=>p.value),lo=Math.min(0,...values),raw=(Math.max(...values)-lo)/4||1,mag=10**Math.floor(Math.log10(raw)),step=[1,2,2.5,5,10].map(m=>m*mag).find(v=>v>=raw)!,hi=lo+step*4,span=hi-lo;
 const x=(i:number)=>P.l+(points.length===1?(W-P.l-P.r)/2:i*(W-P.l-P.r)/(points.length-1)),y=(v:number)=>P.t+(1-(v-lo)/span)*(H-P.t-P.b);
 const ticks=Array.from({length:5},(_,i)=>lo+span*i/4),fmt=(v:number)=>(Math.round(v*10)/10)+(unit==='%'?'%':'');
 return <div className="kpi-chart"><h5>المستهدف السنوي</h5><svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="رسم المستهدفات السنوية" style={{direction:'ltr'}}>
  {ticks.map(t=><g key={t}><line x1={P.l} x2={W-P.r} y1={y(t)} y2={y(t)} stroke="#e6ebe7"/><text x={P.l-6} y={y(t)+4} textAnchor="end" fontSize="10" fill="#829087">{fmt(t)}</text></g>)}
  <polyline fill="none" stroke="#11694f" strokeWidth="2.5" points={points.map((p,i)=>x(i)+','+y(p.value)).join(' ')}/>
  {points.map((p,i)=><g key={p.year+String(p.base)}><circle cx={x(i)} cy={y(p.value)} r="4.5" fill="#fff" stroke={p.base?'#c5aa6d':'#11694f'} strokeWidth="2.5"/><text x={x(i)} y={y(p.value)-10} textAnchor="middle" fontSize="11" fontWeight="600" fill="#123f35">{fmt(p.value)}</text><text x={x(i)} y={H-P.b+16} textAnchor="middle" fontSize="11" fill="#263c34">{p.year}</text>{p.base&&<text x={x(i)} y={H-P.b+30} textAnchor="middle" fontSize="9" fill="#829087">(خط الأساس)</text>}</g>)}
 </svg></div>;
}

/** Mandatory / optional switch used throughout «إدارة البطاقات». */
export function RequiredSwitch({label,checked,disabled,onChange}:{label:string;checked:boolean;disabled?:boolean;onChange:(required:boolean)=>void}){
 return <span className="required-switch" role="radiogroup" aria-label={"إدخال "+label}><button type="button" role="radio" aria-checked={checked} disabled={disabled} onClick={()=>!checked&&onChange(true)}>إلزامي</button><button type="button" role="radio" aria-checked={!checked} disabled={disabled} onClick={()=>checked&&onChange(false)}>اختياري</button></span>;
}

/** Input for a field the admin added to a KPI card: controlled in the preview, plain form input in the KPI editor. */
export function CardCustomControl({field:f,name,value,defaultValue,required,onChange}:{field:KpiCustomField;name?:string;value?:string;defaultValue?:string;required?:boolean;onChange?:(v:string)=>void}){
 const common={name,required,'aria-label':f.label,...(value!==undefined?{value,onChange:(e:{target:{value:string}})=>onChange?.(e.target.value)}:{defaultValue})};
 if(f.type==='textarea')return <textarea rows={3} maxLength={2000} {...common}/>;
 if(f.type==='list')return <select {...common}><option value="">اختر</option>{(f.options??[]).map(o=><option key={o}>{o}</option>)}</select>;
 return <input type={f.type==='number'?'number':f.type==='date'?'date':'text'} step={f.type==='number'?'any':undefined} maxLength={f.type==='text'?300:undefined} {...common}/>;
}
