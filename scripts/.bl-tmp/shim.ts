const m=new Map<string,string>();
(globalThis as any).localStorage={getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>m.set(k,String(v)),removeItem:(k:string)=>m.delete(k),clear:()=>m.clear(),key:(i:number)=>[...m.keys()][i]??null,get length(){return m.size}};
(globalThis as any).sessionStorage=(globalThis as any).localStorage;
(globalThis as any).window=globalThis;
