import { useEffect, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem } from '@/components/ui/dropdown-menu';
import { useSession } from '@/data/session';

export function usePresentationPreference<T>(name: string, fallback: T) {
  const user = useSession()?.id ?? 'first-run';
  const key = `atlas-presentation-${user}-${name}`;
  const [value, setValue] = useState<T>(fallback);
  useEffect(() => {
    const read = () => { try { const saved = localStorage.getItem(key); setValue(saved === null ? fallback : JSON.parse(saved)); } catch { setValue(fallback); } };
    read();
    window.addEventListener('atlas-presentation-change', read);
    return () => window.removeEventListener('atlas-presentation-change', read);
  }, [key]);
  return [value, (next: T) => { setValue(next); localStorage.setItem(key, JSON.stringify(next)); window.dispatchEvent(new Event('atlas-presentation-change')); }] as const;
}

export function DensitySettings({ value, onChange }: { value: string; onChange: (value: 'compact' | 'comfortable') => void }) {
  return <><DropdownMenuLabel>Density</DropdownMenuLabel><DropdownMenuRadioGroup value={value} onValueChange={v => onChange(v === 'comfortable' ? 'comfortable' : 'compact')}><DropdownMenuRadioItem value="compact">Compact</DropdownMenuRadioItem><DropdownMenuRadioItem value="comfortable">Comfortable</DropdownMenuRadioItem></DropdownMenuRadioGroup></>;
}

export function CollapsibleDashboardSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  const [collapsed, setCollapsed] = usePresentationPreference(`section-${id}`, false);
  return <section className="min-w-0 dashboard-section"><Button variant="ghost" size="sm" className="mb-1 max-w-full justify-start" aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)}>{collapsed ? <ChevronRight className="size-3.5 shrink-0" /> : <ChevronDown className="size-3.5 shrink-0" />}<span className="min-w-0 truncate">{title}</span></Button>{!collapsed && children}</section>;
}