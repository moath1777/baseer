'use client';
import {useState,type FormEvent} from 'react';
import {Panel,Field} from './ui';
import {validatePasswordForm} from '@/lib/trial-mode';
export default function PasswordSettings({trial}:{trial:boolean}){
 const [error,setError]=useState(''),[message,setMessage]=useState('');
 function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();setError('');setMessage('');const f=new FormData(e.currentTarget);try{validatePasswordForm(String(f.get('current')??''),String(f.get('password')??''),String(f.get('confirm')??''));if(!trial)throw new Error('خدمة تغيير كلمة المرور غير مربوطة بجهة تسجيل الدخول حاليًا.');e.currentTarget.reset();setMessage('نجحت تجربة نموذج تغيير كلمة المرور. لم تُغيّر كلمة مرور حساب فعلي.');}catch(e){setError((e as Error).message);}}
 return <Panel title="تغيير كلمة المرور"><form className="password-settings" onSubmit={submit}><p className="form-hint">{trial?'نموذج تجريبي؛ يُفعّل تغيير كلمة المرور عند ربط حسابات النظام.':'تُدار كلمة المرور لدى جهة تسجيل الدخول. خدمة تغييرها غير مربوطة حاليًا.'}</p><Field label="كلمة المرور الحالية"><input required name="current" type="password" autoComplete="current-password"/></Field><Field label="كلمة المرور الجديدة"><input required name="password" type="password" minLength={8} autoComplete="new-password"/></Field><Field label="تأكيد كلمة المرور الجديدة"><input required name="confirm" type="password" minLength={8} autoComplete="new-password"/></Field>{error&&<p role="alert" className="form-error">{error}</p>}{message&&<p role="status" className="form-hint">{message}</p>}<button className="button primary" type="submit">{trial?'تجربة تغيير كلمة المرور':'تغيير كلمة المرور'}</button></form></Panel>;
}
