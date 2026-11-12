'use client';
import type {AppState} from '@/lib/domain';
import {trialChoices} from '@/lib/trial-mode';
export default function TrialRoleSelect({data,value,onChange}:{data:AppState;value:string;onChange:(value:string)=>void}){return <select className="role-select" aria-label="اختيار صلاحية التجربة" value={value} onChange={e=>onChange(e.target.value)}>{trialChoices(data).map(r=><option value={r.value} key={r.value}>{r.label}</option>)}</select>;}
