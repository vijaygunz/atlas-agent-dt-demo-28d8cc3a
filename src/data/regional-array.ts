import { getActiveRegion } from '@/config/regions';
/** Stable array reference with separate AP/SEA backing stores, including writes. */
export function regionalArray<T>(ap:T[],sea:()=>T[]):T[]{
  return new Proxy(ap,{
    get(target,key){const source=getActiveRegion()==='SEA'?sea():target;const value=Reflect.get(source,key);return typeof value==='function'?value.bind(source):value;},
    set(target,key,value){return Reflect.set(getActiveRegion()==='SEA'?sea():target,key,value);},
    deleteProperty(target,key){return Reflect.deleteProperty(getActiveRegion()==='SEA'?sea():target,key);},
  });
}