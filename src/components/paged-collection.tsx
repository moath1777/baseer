'use client';
import {useRef,useState,type ReactNode} from 'react';
import Pagination from './pagination';

/** Filtering and sorting reset the page; updating a record keeps the current page. */
export default function PagedCollection<T extends {id:string}>({items,pageSize=12,unit='نتيجة',children}:{items:T[];pageSize?:number;unit?:string;children:(items:T[])=>ReactNode}){
 const signature=JSON.stringify([pageSize,items.map(item=>item.id)]);
 const [selection,setSelection]=useState({signature,page:1});
 const container=useRef<HTMLDivElement>(null);
 const pages=Math.max(1,Math.ceil(items.length/pageSize));
 const page=selection.signature===signature?Math.min(selection.page,pages):1;
 return <div ref={container} className="paged-collection">
  {children(items.slice((page-1)*pageSize,page*pageSize))}
  {items.length>pageSize&&<Pagination page={page} pages={pages} total={items.length} pageSize={pageSize} unit={unit} onPageChange={next=>{
   setSelection({signature,page:next});
   container.current?.scrollIntoView({block:'start',behavior:'instant'});
  }}/>}
 </div>;
}
