import { useState } from 'react';
import { Database, Loader2, PlayCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { getSeaDataSize, setSeaDataSize, SEA_DATA_SIZES, type SeaDataSize } from '@/data/sea-seed';

/** SEA "Data size" choice. Same fixed seed in both sizes; switching rebuilds all SEA data, so the page reloads behind a loading state. */
export function SeaDataSizeSetting({ compact = false }: { compact?: boolean }) {
  const current = getSeaDataSize(), [switching, setSwitching] = useState<SeaDataSize | null>(null);
  const choose = (v: string) => {
    const size = v as SeaDataSize;
    if (size === current || switching) return;
    setSwitching(size);
    // Let the loading state paint before the reload starts rebuilding data.
    window.setTimeout(() => setSeaDataSize(size), 400);
  };
  return <div className="space-y-2" aria-busy={!!switching}>
    {!compact && <h2 className="font-semibold">Data size</h2>}
    <p className="text-xs text-muted-foreground">Demo keeps every baseline person, project and edge case. Scale test loads the full 3,000-person set from the same seed.</p>
    <RadioGroup value={switching ?? current} onValueChange={choose} aria-label="Data size" className="flex flex-wrap gap-4">
      {SEA_DATA_SIZES.map(s => <div key={s.id} className="flex items-center gap-2"><RadioGroupItem id={`sea-size-${s.id}`} value={s.id} disabled={!!switching} /><Label htmlFor={`sea-size-${s.id}`}>{s.label}</Label></div>)}
    </RadioGroup>
    {switching && <p role="status" className="flex items-center gap-2 text-sm"><Loader2 className="size-4 animate-spin" />Loading {SEA_DATA_SIZES.find(s => s.id === switching)?.label}…</p>}
    {switching && <div className="fixed inset-0 z-[100] grid place-items-center bg-background/80" role="status" aria-live="polite"><div className="flex items-center gap-2 rounded-md border border-border bg-card p-4 text-sm shadow"><Database className="size-4" /><Loader2 className="size-4 animate-spin" />Loading SEA data · {SEA_DATA_SIZES.find(s => s.id === switching)?.label}</div></div>}
  </div>;
}

/** SEA Demo mode menu: the data size switch lives here as well as in SEA Admin. */
export function SeaDemoMode() {
  return <Popover><PopoverTrigger asChild><Button variant="outline" size="sm" className="gap-1.5"><PlayCircle className="size-4" /><span className="hidden md:inline">Demo mode</span></Button></PopoverTrigger>
    <PopoverContent align="end" className="w-80 space-y-2"><p className="text-sm font-medium">Data size</p><SeaDataSizeSetting compact /></PopoverContent></Popover>;
}
