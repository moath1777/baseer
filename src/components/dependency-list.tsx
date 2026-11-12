'use client';
import {useState} from 'react';
import type {AppState} from '@/lib/domain';
import {dependencyNames,type Dependency} from '@/lib/dependencies';
import {strategyOptionLabel} from '@/lib/strategies';
import SearchField from './search-field';
import Pagination from './pagination';
export default function DependencyList({data,items,onUnlink,busy=false}:{data:AppState;items:Dependency[];onUnlink?:(objectiveId:string)=>void;busy?:boolean}){
 const [query,setQuery]=useState(''),[page,setPage]=useState(1),filtered=items.filter(r=>`${r.name} ${r.id} ${dependencyNames[r.kind]}`.includes(query)),pages=Math.max(1,Math.ceil(filtered.length/10)),current=Math.min(page,pages);
 return <section className="dependency-list"><p className="form-hint">هذه الارتباطات من جميع بيانات الموقع، وتشمل ما تخفيه الفلاتر أو يوجد في «عناصر تحتاج ربط». فك الرابط يبقي العنصر وبياناته محفوظين.</p><SearchField label="البحث في الارتباطات" placeholder="ابحث باسم العنصر أو رمزه…" value={query} onValueChange={v=>{setQuery(v);setPage(1);}}/><div className="table-scroll"><table><thead><tr><th>العنصر المرتبط</th><th>نوع الارتباط</th><th>استراتيجية العنصر</th><th>الإجراء</th></tr></thead><tbody>{filtered.slice((current-1)*10,current*10).map(r=><tr key={r.kind+':'+r.id}><td><strong>{r.name}</strong><small className="subtle" style={{display:'block'}} dir="ltr">{r.id}</small></td><td>{dependencyNames[r.kind]}</td><td>{strategyOptionLabel(data,r.strategyId)}</td><td><div className="dependency-actions">{['objective','subStrategy'].includes(r.kind)&&<a className="button secondary" href={'#planner/objective/'+encodeURIComponent(r.id)}>فتح العنصر</a>}{r.kind==='subStrategy'&&onUnlink&&<button type="button" className="button secondary" disabled={busy} onClick={()=>onUnlink(r.id)}>فك ربط الاستراتيجية الفرعية</button>}</div></td></tr>)}</tbody></table>{!filtered.length&&<p className="form-hint">لا توجد ارتباطات تطابق البحث.</p>}</div><Pagination total={filtered.length} page={current} pages={pages} pageSize={10} onPageChange={setPage} unit="ارتباط"/></section>;
}
