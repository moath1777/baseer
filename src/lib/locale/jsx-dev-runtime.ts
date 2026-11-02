import {jsxDEV as reactJsxDEV,Fragment} from 'react/jsx-dev-runtime';
import {translatedProps} from './jsx-runtime';
export {Fragment};
export type {JSX} from 'react/jsx-dev-runtime';
export const jsxDEV:typeof reactJsxDEV=(type,props,key,isStaticChildren,source,self)=>reactJsxDEV(type,translatedProps(type,props),key,isStaticChildren,source,self);
