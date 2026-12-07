'use client';
import {useState} from 'react';
import {Pencil} from 'lucide-react';
type Content={vision:string;mission:string;values:string[]};
type Kind=keyof Content;
const titles:Record<Kind,{title:string;hint:string}>={
 vision:{title:'الرؤية',hint:'اكتب الرؤية'},
 mission:{title:'الرسالة',hint:'اكتب الرسالة'},
 values:{title:'القيم',hint:'قيمة في كل سطر'},
};
/** Vision, mission and values: fixed statements of the strategy. Only their text is editable; they are not levels in the drawing. */
export default function StrategyConstants({content,busy,onSave}:{content:Content;busy:boolean;onSave:(next:Content)=>Promise<boolean>}){
 const [editing,setEditing]=useState<Kind|''>(''),[text,setText]=useState('');
 function open(kind:Kind){setEditing(kind);setText(kind==='values'?content.values.join('\n'):content[kind]);}
 async function save(){if(!editing)return;const next={...content,[editing]:editing==='values'?text.split(/\n|،/).map(v=>v.trim()).filter(Boolean):text.trim()};if(await onSave(next))setEditing('');}
 return <section className="strategy-constants" aria-label="ثوابت الاستراتيجية"><div className="strategy-constants-head"><h3>ثوابت الاستراتيجية</h3><p className="form-hint">الرؤية والرسالة والقيم ثابتة لكل استراتيجية وخارج الهيكل. يُعدّل نصها فقط، ويُحفظ مباشرة دون اعتماد الرسم.</p></div>
 <div className="strategy-constants-grid">{(['vision','mission','values'] as const).map(kind=><article key={kind} className={'constant-card'+(editing===kind?' editing':'')}>
  <header><strong>{titles[kind].title}</strong>{editing!==kind&&<button type="button" className="icon-button" disabled={busy||!!editing} aria-label={'تعديل '+titles[kind].title} onClick={()=>open(kind)}><Pencil size={15}/></button>}</header>
  {editing===kind?<form onSubmit={e=>{e.preventDefault();void save();}}><textarea aria-label={titles[kind].title} autoFocus rows={kind==='values'?5:4} maxLength={2000} placeholder={titles[kind].hint} value={text} onChange={e=>setText(e.target.value)}/><div className="heading-actions"><button type="submit" className="button primary" disabled={busy}>{busy?'جارٍ الحفظ…':'حفظ'}</button><button type="button" className="button secondary" disabled={busy} onClick={()=>setEditing('')}>إلغاء</button></div></form>
  :kind==='values'?(content.values.length?<ul className="constant-values">{content.values.map(v=><li key={v}>{v}</li>)}</ul>:<p className="subtle">لم تُحدد القيم بعد.</p>)
  :<p className={content[kind]?'':'subtle'}>{content[kind]||'لم تُحدد '+titles[kind].title+' بعد.'}</p>}
 </article>)}</div></section>;
}
