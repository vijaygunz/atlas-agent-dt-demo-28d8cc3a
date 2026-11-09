import { Link } from '@tanstack/react-router';
import { CalendarRange } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getSeaData } from '@/data/sea-seed';
import { getPersona } from '@/data/session';
import { formatNumber } from '@/locales/i18n';
export function SeaDashboard(){
  const data=getSeaData();
  const current=data.allocations.filter(a=>a.startWeek<=0&&a.endWeek>=0);
  const booked=new Set(current.map(a=>a.practitionerId));
  const totals=new Map<string,number>();current.forEach(a=>totals.set(a.practitionerId,(totals.get(a.practitionerId)??0)+(a.hoursPerWeek??0)));
  const metrics=[['Active people',data.practitioners.length],['Engagements',data.engagements.length],['No bookings this week',data.practitioners.filter(p=>!booked.has(p.id)).length],['Over 40 booked hours',[...totals.values()].filter(h=>h>40).length]] as const;
  return <div className="space-y-6"><div><h2 className="text-2xl font-semibold">{getPersona()?.name}</h2><p className="mt-1 text-sm text-muted-foreground">SEA · Singapore, Malaysia, Indonesia, Thailand, Vietnam, Philippines</p></div><div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{metrics.map(([label,value])=><div key={label} className="border-b border-border py-4"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 text-3xl font-semibold">{formatNumber(value)}</p></div>)}</div><Button asChild><Link to="/rm/$tab" params={{tab:'scheduling'}}><CalendarRange className="size-4"/>Scheduling</Link></Button><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b border-border"><th className="py-3">Country</th><th>Active people</th><th>Engagements</th></tr></thead><tbody>{[...new Set(data.practitioners.map(p=>p.country))].map(country=><tr key={country} className="border-b border-border"><td className="py-3">{country}</td><td>{formatNumber(data.practitioners.filter(p=>p.country===country).length)}</td><td>{formatNumber(data.engagements.filter(e=>e.country===country).length)}</td></tr>)}</tbody></table></div></div>;
}