import {jsx as reactJsx,jsxs as reactJsxs,Fragment} from 'react/jsx-runtime';
import {t} from './index';
export {Fragment};
export type {JSX} from 'react/jsx-runtime';
export function translatedProps(type:unknown,props:any){if(!props)return props;const next={...props};if(type==='option'&&next.value===undefined){if(typeof next.children==='string')next.value=next.children;else if(Array.isArray(next.children)&&next.children.every((v:unknown)=>typeof v==='string'||typeof v==='number'))next.value=next.children.join('');}const translate=(v:unknown):unknown=>typeof v==='string'?t(v):Array.isArray(v)?v.map(translate):v;next.children=translate(props.children);for(const key of ['placeholder','aria-label','title','label','subtitle','text','hint'])if(typeof next[key]==='string')next[key]=t(next[key]);return next;}
export const jsx:typeof reactJsx=(type,props,key)=>reactJsx(type,translatedProps(type,props),key);
export const jsxs:typeof reactJsxs=(type,props,key)=>reactJsxs(type,translatedProps(type,props),key);
