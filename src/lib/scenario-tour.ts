import {driver,type Driver} from 'driver.js';
import 'driver.js/dist/driver.css';
import {GUIDED_SCENARIOS} from '@/data/scenario-tours';
import {signIn} from '@/data/session';
import {setRmUser} from '@/data/rm-viewing';
import {isScenarioSandbox,SCENARIO_MODE_KEY} from '@/data/scenario-mode';
import {endDemoTour} from './demo-tour';
import {translateCopy} from '@/locales/i18n';
import {supportRequests} from '@/data/partner';
import {pricingVersions} from '@/data/pricing-import';
import {getAllHolds} from '@/data/request-store';
import {rfpPursuits} from '@/data/rfp-teams';
import {savedBookingEdits} from '@/data/scheduling-edits';
let active:Driver|null=null;
let cleanup:(()=>void)|undefined;
export function endScenarioTour(){cleanup?.();cleanup=undefined;active?.destroy();active=null;document.body.classList.remove('atlas-scenario-tour');}
export function scenarioElement(selector:string):HTMLElement|null{
 const [kind,...parts]=selector.split(':');const text=parts.join(':');
 if(kind==='button'||kind==='link')return [...document.querySelectorAll<HTMLElement>(kind==='button'?'button':'a')].find(el=>el.getClientRects().length>0&&(el.textContent?.trim().startsWith(text)||el.textContent?.trim().startsWith(String(translateCopy(text)))))??null;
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
 clearDemoStorage();
 if(!startId)sessionStorage.setItem(RESET_TOAST_KEY,'1');
 localStorage.setItem(SCENARIO_MODE_KEY,'1');
 if(startId)localStorage.setItem('atlas-scenario-launch',startId);
 window.location.assign('/dashboard');
}
export async function startScenarioTour(id:string,navigate:(url:string)=>Promise<unknown>,fresh=false){
 const scenario=GUIDED_SCENARIOS.find(s=>s.id===id);if(!scenario)return;
 // Every launch starts from clean scenario data; the reload hands back with fresh=true.
 if(!fresh||!isScenarioSandbox()){resetScenarios(id);return;}
 endScenarioTour();endDemoTour();signIn(scenario.persona);if(scenario.persona==='resource-manager')setRmUser('rm-lisa');
 document.body.classList.add('atlas-scenario-tour');
 let index=0;let busy=false;let completed=false;
 const baseline={pricing:pricingVersions.all().length,holds:getAllHolds().length,rfp:rfpPursuits.all().length,edits:savedBookingEdits.all().length};
 const resultReady=()=>id==='pricing'?pricingVersions.all().length>baseline.pricing:id==='uplift'?getAllHolds().length>baseline.holds:id==='rfp'?rfpPursuits.all().length>baseline.rfp:id==='bid'?supportRequests.all().filter(r=>r.status==='approved').length>=2:savedBookingEdits.all().length>baseline.edits;
 async function show(){
  cleanup?.();cleanup=undefined; const step=scenario?.steps[index];if(!step)return endScenarioTour();
  if(step.persona){signIn(step.persona);if(step.persona==='resource-manager')setRmUser('rm-lisa');}
  if(step.route||index===0)await navigate(step.route??scenario?.route??'/dashboard');
  const started=Date.now();let el=scenarioElement(step.selector);while(!el&&Date.now()-started<6000){await new Promise(r=>setTimeout(r,100));el=scenarioElement(step.selector);}
  if(!active)return;
  completed=!step.gate;
 active.highlight({...(el?{element:el}:{}),popover:{side:'right',align:'start',title:`Step ${index+1} of ${scenario?.steps.length}: ${step.caption}`,description:el?'Complete the highlighted action, then choose Next.': 'Open the named action to continue.',showButtons:['next','close'],nextBtnText:index===scenario?.steps.length-1?'Finish':'Next',onNextClick:()=>{if(!completed)return;const following=scenario?.steps[index+1];if(following?.selector==='[data-scenario="result"]'&&!(id==='bid'&&index===1?supportRequests.all().filter(r=>r.status==='pending').length>=2:resultReady())){const description=document.querySelector('.driver-popover-description');if(description)description.textContent='Finish saving the change before reviewing its result.';return;}void next();}}});
  const eventName=step.gate?.startsWith('change:')?'change':'click';const targetSelector=step.gate?.replace(/^change:/,'');
  const listener=(event:Event)=>{if(!targetSelector||!(event.target instanceof Element))return;const control=event.target.closest('button,a,input,[role="tab"]');const text=control?.textContent?.trim()??'';const [kind,...parts]=targetSelector.split(':');const matches=kind==='button'||kind==='link'?text.startsWith(parts.join(':'))||text.startsWith(String(translateCopy(parts.join(':')))):!!event.target.closest(targetSelector);if(matches)completed=true;};
  if(step.gate){document.addEventListener(eventName,listener,true);cleanup=()=>document.removeEventListener(eventName,listener,true);}
 }
 async function next(){if(busy)return;busy=true;index++;await show();busy=false;}
 active=driver({animate:!window.matchMedia('(prefers-reduced-motion: reduce)').matches,popoverClass:'atlas-tour',allowClose:true,overlayOpacity:0,disableActiveInteraction:false,stagePadding:5,onDestroyed:()=>{cleanup?.();cleanup=undefined;active=null;document.body.classList.remove('atlas-scenario-tour');}});
 await show();
}