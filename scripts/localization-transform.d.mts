import type { Plugin } from 'vite';
export function localizationPlugin():Plugin;
export function translationKey(text:string):string;
export function localizeSource(source:string,filename:string,catalogue?:Record<string,string>):{code:string;catalogue:Record<string,string>};