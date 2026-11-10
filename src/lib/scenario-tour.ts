import {driver,type Driver} from 'driver.js';
import 'driver.js/dist/driver.css';
import {createElement} from 'react';
import {createRoot,type Root} from 'react-dom/client';
import {Button} from '@/components/ui/button';
import {GUIDED_SCENARIOS} from '@/data/scenario-tours';
import {signIn,getPersona} from '@/data/session';
import {setRmUser,getViewingSelection,rmUsers} from '@/data/rm-viewing';
import {isScenarioSandbox,SCENARIO_MODE_KEY} from '@/data/scenario-mode';
import {endDemoTour} from './demo-tour';
import {translateCopy} from '@/locales/i18n';
import {supportRequests,partnerMetrics} from '@/data/partner';
import {auditEvents} from '@/data/seed';
import {pricingVersions} from '@/data/pricing-import';
import {getAllHolds} from '@/data/request-store';
import {rfpPursuits} from '@/data/rfp-teams';
import {savedBookingEdits} from '@/data/scheduling-edits';
import {keepScenarioVisible} from './scenario-visibility';
let active:Driver|null=null;
let cleanup:(()=>void)|undefined;
let restore:(()=>void)|undefined;
export function endScenarioTour(){cleanup?.();cleanup=undefined;const current=active;active=null;current?.destroy();restore?.();restore=undefined;document.body.classList.remove('atlas-scenario-tour');}
export function scenarioElement(selector:string):HTMLElement|null{
 const [kind,...parts]=selector.split(':');const text=parts.join(':');
 if(kind==='button'||kind==='link')return [...document.querySelectorAll<HTMLElement>(kind==='button'?'button':'a')].find(el=>el.getClientRects().length>0&&!el.closest('.driver-popover')&&(el.textContent?.trim().startsWith(text)||el.textContent?.trim().startsWith(String(translateCopy(text)))))??null;
 return [...document.querySelectorAll<HTMLElement>(selector)].find(el=>el.getClientRects().length>0&&!el.hasAttribute('disabled'))??null;
}
/** Keys kept by a demo reset: the signed-in session and each user's language choices. */
export const RESET_KEEP=['atlas-session','atlas-language-choices'];
export const RESET_TOAST_KEY='atlas-demo-reset-toast';
export function clearDemoStorage(store:Pick<Storage,'removeItem'|'key'|'length'>=localStorage){
 const keys:string[]=[];for(let i=0;i<store.length;i++){const k=store.key(i);if(k&&k.startsWith('atlas-')&&!RESET_KEEP.includes(k))keys.push(k);}
 keys.forEach(k=>store.removeItem(k));
}
export function resetScenarios(startId?:string){
 endScenarioTour();endDemoTour();
 if(startId)sessionStorage.setItem('atlas-tour-origin',JSON.stringify({persona:getPersona()?.id,rm:getViewingSelection().userId}));
 clearDemoStorage();
 if(!startId)sessionStorage.setItem(RESET_TOAST_KEY,'1');
 localStorage.setItem(SCENARIO_MODE_KEY,'1');
 if(startId)localStorage.setItem('atlas-scenario-launch',startId);
 window.location.assign('/dashboard');
}
export async function startScenarioTour(id:string,navigate:(url:string)=>Promise<unknown>,fresh=false){
 const scenario=GUIDED_SCENARIOS.find(s=>s.id===id);if(!scenario)return;
 if(!fresh||!isScenarioSandbox()){resetScenarios(id);return;}
 endScenarioTour();endDemoTour();
 const savedOrigin=sessionStorage.getItem('atlas-tour-origin');sessionStorage.removeItem('atlas-tour-origin');
 const origin=savedOrigin?JSON.parse(savedOrigin):{persona:getPersona()?.id,rm:getViewingSelection().userId};
 restore=()=>{if(origin.persona)signIn(origin.persona);if(origin.rm)setRmUser(origin.rm);};
 signIn(scenario.persona);if(scenario.persona==='resource-manager')setRmUser('rm-lisa');
 document.body.classList.add('atlas-scenario-tour');
 let index=0,busy=false,completed=false,generation=0;
 const baseline={pricing:pricingVersions.all().length,holds:getAllHolds().length,rfp:rfpPursuits.all().length,edits:savedBookingEdits.all().length,support:new Set(supportRequests.all().map(r=>r.id)),audit:auditEvents.map(e=>e.id),bench:partnerMetrics().benchNext};
 localStorage.setItem('atlas-scenario-review',JSON.stringify({id,baseline:baseline.audit,benchBefore:baseline.bench}));
 const requests=()=>supportRequests.all().filter(r=>!baseline.support.has(r.id));
 const resultReady=()=>id==='pricing'?pricingVersions.all().length>baseline.pricing:id==='uplift'?getAllHolds().length>baseline.holds:id==='rfp'?rfpPursuits.all().length>baseline.rfp:id==='bid'?requests().length>=2&&requests().every(r=>r.status==='approved'):savedBookingEdits.all().length>baseline.edits;
 async function move(delta:number){if(busy)return;busy=true;index=Math.max(0,index+delta);try{await show();}finally{busy=false;}}
 async function show(){
  cleanup?.();cleanup=undefined;const token=++generation;const step=scenario?.steps[index];if(!step)return endScenarioTour();
  const persona=[...scenario.steps.slice(0,index+1)].reverse().find(s=>s.persona)?.persona??scenario.persona;
  signIn(persona);if(persona==='resource-manager'){const pending=requests().find(r=>r.status==='pending')??requests()[0];setRmUser(rmUsers.find(u=>u.name===pending?.rmName)?.id??'rm-lisa');}
  let route=[...scenario.steps.slice(0,index+1)].reverse().find(s=>s.route)?.route??scenario.route;
  await navigate(route);
  // Await the new persona's render before querying a target, bounded to three seconds.
  await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
  let el=scenarioElement(step.selector);const started=Date.now();while(!el&&Date.now()-started<3000&&active&&token===generation){await new Promise(r=>setTimeout(r,75));el=scenarioElement(step.selector);}
  if(!active||token!==generation)return;
  el?.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
  if(step.selector==='[data-scenario="audit-entry"]'&&el instanceof HTMLDetailsElement)el.open=true;
  completed=!step.gate;
  const final=index===scenario.steps.length-1;
  let root:Root|undefined,interval:number|undefined,stopVisibility:(()=>void)|undefined,acted=false,queued=false;
  const gateReady=()=>step.ready==='pending-support'?requests().length>=2:step.ready==='approved-support'?requests().length>=2&&requests().every(r=>r.status==='approved'):['pricing','uplift','rfp'].includes(id)&&index===scenario.steps.length-3?resultReady():step.gate==='[data-scenario="tray-save"]'?resultReady():!!scenarioElement(scenario.steps[index+1]?.selector??step.selector);
  const render=()=>{const persona=getPersona();const rm=step.persona==='resource-manager'?rmUsers.find(u=>u.id===getViewingSelection().userId):null;
   root?.render(createElement('div',{className:'space-y-2'},
    createElement('p',{role:'status',className:'text-xs font-medium'},`Now viewing as ${rm?.name??persona?.name} (${persona?.role})`),
    !el?createElement('p',{className:'text-xs'},`Couldn't find ${step.caption}. Open it for me`):null,
    !el?createElement(Button,{size:'sm',variant:'outline',onClick:()=>void navigate(route).then(()=>show())},'Open it for me'):null,
    createElement('div',{className:'flex flex-wrap gap-2'},
     createElement(Button,{size:'sm',variant:'outline',disabled:index===0,onClick:()=>void move(-1)},'Back'),
     createElement(Button,{size:'sm',variant:'outline',onClick:endScenarioTour},'Exit'),
     createElement(Button,{size:'sm',disabled:!!el&&!completed,onClick:()=>final?endScenarioTour():void move(1)},final?'Finish':'Next'),
     final?createElement(Button,{size:'sm',variant:'outline',onClick:()=>{const following=GUIDED_SCENARIOS[(GUIDED_SCENARIOS.findIndex(s=>s.id===id)+1)%GUIDED_SCENARIOS.length];endScenarioTour();if(following)void startScenarioTour(following.id,navigate);}},'Next scenario'):null)));
  };
  const anchor=el&&el.getBoundingClientRect().height>250?el.querySelector<HTMLElement>('h2,h3,label,th')??el:el;
  active.highlight({...(anchor?{element:anchor}:{}),popover:{side:'right',align:'start',title:`Step ${index+1} of ${scenario.steps.length}: ${step.caption}`,description:final?'This is the audit record for what you just did':step.gate?'Complete the highlighted action to continue automatically.':'Choose Next to continue.',showButtons:[],onPopoverRender:popover=>{
   const controls=document.createElement('div');popover.wrapper.appendChild(controls);root=createRoot(controls);render();
   if(anchor)stopVisibility=keepScenarioVisible(anchor,popover.wrapper,()=>active?.refresh());
  }}});
  const eventName=step.gate?.startsWith('change:')?'change':'click';const targetSelector=step.gate?.replace(/^change:/,'');
  const listener=(event:Event)=>{if(!targetSelector||!(event.target instanceof Element)||event.target.closest('.driver-popover'))return;const control=event.target.closest('button,a,input,[role="tab"]');const text=control?.textContent?.trim()??'';const [kind,...parts]=targetSelector.split(':');const matches=kind==='button'||kind==='link'?text.startsWith(parts.join(':'))||text.startsWith(String(translateCopy(parts.join(':')))):!!event.target.closest(targetSelector);if(matches)acted=true;};
  if(step.gate){document.addEventListener(eventName,listener,true);interval=window.setInterval(()=>{if(!acted||queued||token!==generation||!gateReady())return;completed=true;queued=true;render();window.setTimeout(()=>{if(token===generation&&active)void move(1);},350);},120);}
  cleanup=()=>{stopVisibility?.();document.removeEventListener(eventName,listener,true);if(interval)window.clearInterval(interval);root?.unmount();};
 }
 active=driver({animate:!window.matchMedia('(prefers-reduced-motion: reduce)').matches,popoverClass:'atlas-tour',allowClose:true,overlayOpacity:0,disableActiveInteraction:false,stagePadding:5,onDestroyed:()=>{cleanup?.();cleanup=undefined;active=null;generation++;restore?.();restore=undefined;document.body.classList.remove('atlas-scenario-tour');}});
 await show();
}
