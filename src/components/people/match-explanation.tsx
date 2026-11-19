import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { projectLabel, type ExperienceProject } from '@/data/search-experience';

export function MatchExplanation({why, projects, personId, sea = false}: {why: string; projects: ExperienceProject[]; personId: string; sea?: boolean}) {
  const [expanded, setExpanded] = useState(false);
  return <div className="min-w-0 space-y-1 text-xs">
    <p className={expanded ? 'break-words' : 'line-clamp-2 break-words'}><span className="font-medium">Why this person: </span>{why}</p>
    <Button size="sm" variant="link" className="h-6 px-0 text-xs" aria-expanded={expanded} onClick={() => setExpanded(x => !x)}>{expanded ? 'Less' : 'More'}</Button>
    {expanded && <ul className="space-y-2">{projects.map(p => <li key={p.anchor}>{sea ? <Link to="/sea/people/$id" params={{id:personId}} hash={p.anchor} className="text-primary underline">{projectLabel(p)}</Link> : <Link to="/people/$id" params={{id:personId}} search={{from:'talent'}} hash={p.anchor} className="text-primary underline">{projectLabel(p)}</Link>}</li>)}{!projects.length && <li className="text-muted-foreground">No matching past projects recorded.</li>}</ul>}
  </div>;
}