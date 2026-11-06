import { beforeEach, describe, expect, it } from 'vitest';
import { parseRelativeWindow } from '../relative-dates';
import { getAvailabilityForecast } from '../profile';
import { parseTalentQuery, runTalentSearch } from '../talent-search';
import { allocations, practitioners } from '../seed';
import { classifyRfpWindow } from '../rfp-availability';
import { canViewRfpName, saveRfpTeam, deliverRfpDigests, rfpPursuits, rfpWatches } from '../rfp-teams';
import { pursuitHoldsFor, teamFor } from '../pursuit-holds';
import { notifications } from '../collab';
import { drilldowns } from '../capability-query';
import { signIn } from '../session';
import { weekAt, weeks } from '../calendar';
const now = new Date('2026-11-06T10:00:00Z');
beforeEach(()=>{signIn('engagement-manager');rfpPursuits.set([]);rfpWatches.set([]);notifications.set([]);drilldowns.set([]);});
describe('RFP forecast rules',()=>{
  it('converts in 4 months to Monday 1 March 2027',()=>{expect(parseRelativeWindow('Who is available in about 4 months for an RFP?',now)?.startDate).toBe('2027-03-01');});
  it('converts from March to next March without a year',()=>{expect(parseRelativeWindow('available from March',now)?.startDate).toBe('2027-03-01');});
  it('uses Q2 next FY beginning September 2027 for a June financial year',()=>{expect(parseRelativeWindow('Q2 next FY',now)?.startDate).toBe('2027-08-30');});
  it('retains eight weeks and 50 percent',()=>{expect(parseRelativeWindow('in 4 months for 8 weeks at 50%',now)).toMatchObject({weeks:8,percent:50,startDate:'2027-03-01'});});
  it('does not clamp dates outside the forecast into week 52',()=>{expect(parseRelativeWindow('in 24 months',now)?.outsideForecast).toBe(true);});
  it('returns 52 weeks and Low confidence without confirmed long-range work',()=>{const p=practitioners[0];if(!p)throw Error('Missing person');const f=getAvailabilityForecast(p.id);expect(f).toHaveLength(52);expect(f[51]?.confidence).toBe('low');expect(f[51]?.confidenceReason).toContain('pipeline and expected roll-offs');});
  it('groups soft-booking as Possible but confirmed work blocks a free window',()=>{
    const p=runTalentSearch(parseTalentQuery('available in 4 months for 8 weeks at 50%').filters,undefined,5000).results[0]?.practitioner;
    if(!p)throw Error('No candidates');const from=17;
    const a={id:'rfp-rule-booking',practitionerId:p.id,engagementId:'E-001',startWeek:from,endWeek:from+7,percent:100,status:'soft-hold' as const};
    allocations.push(a);try{expect(classifyRfpWindow(p.id,from,8,50)).toBe('Possible');allocations[allocations.length-1]={...a,status:'confirmed'};expect(classifyRfpWindow(p.id,from,8,50)).toBeNull();}finally{allocations.splice(allocations.findIndex(x=>x.id===a.id),1);}
  });
  it('groups confirmed roll-offs before the window',()=>{const filters=parseTalentQuery('available in 4 months for 8 weeks at 50%').filters;const r=runTalentSearch(filters,undefined,5000).results.find(r=>r.availabilityGroup!=='Possible');if(!r||filters.availableFromWeek===null)throw Error('No candidate');const a={id:'rfp-rolloff',practitionerId:r.practitioner.id,engagementId:'E-001',startWeek:0,endWeek:filters.availableFromWeek-1,percent:100,status:'confirmed' as const};allocations.push(a);try{expect(classifyRfpWindow(r.practitioner.id,filters.availableFromWeek,8,50)).toBe('Rolling off before the window');}finally{allocations.splice(allocations.findIndex(x=>x.id===a.id),1);}});
  it('pipeline below 60 is Possible; 60 is not treated as low probability',()=>{const p=practitioners[0];if(!p)throw Error('No person');const f=getAvailabilityForecast(p.id).map(w=>({...w,status:'free' as const,onLeave:false,allocatedPct:0,availablePct:100,pipelineProbabilities:w.week===51?[59]:[],availability:{...w.availability,workingDays:5,freeDays:5}}));expect(classifyRfpWindow(p.id,51,1,50,f)).toBe('Possible');f[51]={...f[51] as typeof f[number],pipelineProbabilities:[60]};expect(classifyRfpWindow(p.id,51,1,50,f)).toBeNull();});
  it('indicative teams create no holds; weekly digest warns EM once per week',()=>{
    const filters=parseTalentQuery('available in 4 months for 8 weeks at 50%').filters;
    const candidate=runTalentSearch(filters,undefined,5000).results[0];if(!candidate)throw Error('No candidate');
    const before=allocations.length;const holds=pursuitHoldsFor(candidate.practitioner.id).length;
    const p=saveRfpTeam('Test RFP','Fictional Client',[candidate.practitioner.id],filters);
    expect(teamFor(p.id)[0]).toMatchObject({mode:'indicative',hold:false,percent:50});expect(allocations).toHaveLength(before);expect(pursuitHoldsFor(candidate.practitioner.id)).toHaveLength(holds);
    const booking={id:'rfp-new-booking',practitionerId:candidate.practitioner.id,engagementId:'E-001',startWeek:1,endWeek:4,status:'confirmed' as const,percent:100};
    allocations.push(booking);try{expect(deliverRfpDigests(new Date(weeks[0]?.startDate??now))).toBe(1);expect(notifications.all().find(n=>n.to==='engagement-manager')?.body).toContain('became booked');expect(deliverRfpDigests(new Date(weeks[0]?.startDate??now))).toBe(0);expect(deliverRfpDigests(new Date(weekAt(1).startDate))).toBe(1);}finally{allocations.splice(allocations.findIndex(a=>a.id===booking.id),1);}
  });
  it('Pursuit Lead names require per-capability approval',()=>{expect(canViewRfpName('Cloud','pursuit-lead')).toBe(false);drilldowns.set([{id:'approved',capability:'Cloud',pursuitId:'RFP-test',reason:'RFP',status:'approved',createdAt:now.toISOString()}]);expect(canViewRfpName('Cloud','pursuit-lead')).toBe(true);expect(canViewRfpName('Cyber','pursuit-lead')).toBe(false);});
});