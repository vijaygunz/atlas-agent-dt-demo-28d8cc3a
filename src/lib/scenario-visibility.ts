/** Keep a tour's action and message separate, including nested scrolling dialogs. */
export function keepScenarioVisible(target:HTMLElement, message:HTMLElement, refresh:()=>void){
 let frame=0,stopped=false;
 const position=()=>{
  frame=0;if(stopped||!target.isConnected||!message.isConnected)return;
  let rect=target.getBoundingClientRect();
  // scrollIntoView does not account for sticky headers or clipped modal content.
  for(let parent=target.parentElement;parent;parent=parent.parentElement){
   const style=getComputedStyle(parent);
   if(!/(auto|scroll)/.test(style.overflowY)||parent.scrollHeight<=parent.clientHeight)continue;
   const box=parent.getBoundingClientRect(),top=Math.max(12,box.top)+16,bottom=Math.min(innerHeight-12,box.bottom)-16;
   if(rect.top<top||rect.bottom>bottom){parent.scrollTop+=rect.top-(top+Math.max(0,(bottom-top-rect.height)/2));rect=target.getBoundingClientRect();refresh();}
  }
  const width=message.offsetWidth,height=message.offsetHeight,gap=12;
  const right=Math.max(gap,innerWidth-width-gap),bottom=Math.max(gap,innerHeight-height-gap);
  const clamp=(value:number,max:number)=>Math.max(gap,Math.min(value,max));
  const candidates=[
   {x:clamp(rect.right+gap,right),y:clamp(rect.top,bottom)},
   {x:clamp(rect.left-width-gap,right),y:clamp(rect.top,bottom)},
   {x:clamp(rect.left,right),y:clamp(rect.top-height-gap,bottom)},
   {x:clamp(rect.left,right),y:clamp(rect.bottom+gap,bottom)},
   {x:gap,y:gap},{x:right,y:gap},{x:gap,y:bottom},{x:right,y:bottom},
  ];
  // Prefer clear space outside the open form, not merely beside its current input.
  const form=target.closest('[role="dialog"],[role="alertdialog"]');
  const protectedRects=[rect,...form?[form.getBoundingClientRect()]:[]];
  const overlap=({x,y}:{x:number;y:number})=>protectedRects.reduce((sum,r,i)=>sum+(i===0?1000:1)*Math.max(0,Math.min(x+width,r.right+gap)-Math.max(x,r.left-gap))*Math.max(0,Math.min(y+height,r.bottom+gap)-Math.max(y,r.top-gap)),0);
  const best=candidates.find(p=>overlap(p)===0)??candidates.reduce((a,b)=>overlap(a)<overlap(b)?a:b);
  message.style.setProperty('--scenario-left',`${best.x}px`);
  message.style.setProperty('--scenario-top',`${best.y}px`);
 };
 const queue=()=>{if(!frame&&!stopped)frame=requestAnimationFrame(position);};
 const observer=new ResizeObserver(queue);observer.observe(target);observer.observe(message);
 document.addEventListener('scroll',queue,true);window.addEventListener('resize',queue);
 // React controls and animated sheets settle after driver creates the popover.
 const interval=window.setInterval(queue,200);queue();
 return ()=>{stopped=true;cancelAnimationFrame(frame);clearInterval(interval);observer.disconnect();document.removeEventListener('scroll',queue,true);window.removeEventListener('resize',queue);};
}