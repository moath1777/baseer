'use client';
import {useRef} from 'react';
import {Search,X} from 'lucide-react';

type Props={value:string;onValueChange:(value:string)=>void;label:string;placeholder:string;className?:string};
export default function SearchField({value,onValueChange,label,placeholder,className=''}:Props){
 const input=useRef<HTMLInputElement>(null);
 const clear=()=>{onValueChange('');input.current?.focus();};
 return <div className={'search-field control-search '+className} data-search-field><Search size={18} aria-hidden="true"/><input ref={input} type="search" aria-label={label} placeholder={placeholder} value={value} autoComplete="off" enterKeyHint="search" onChange={e=>onValueChange(e.target.value)} onKeyDown={e=>{if(e.key==='Escape'&&value){e.preventDefault();e.stopPropagation();clear();}}}/>{value&&<button type="button" className="search-clear" aria-label="مسح البحث" title="مسح البحث" onClick={clear}><X size={15} aria-hidden="true"/></button>}</div>;
}
