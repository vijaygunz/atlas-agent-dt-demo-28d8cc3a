import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";
import { getApWorkforce } from '@/data/ap-workforce';
import { WorkforceChips } from './workforce-chips';

/** Clickable practitioner name that opens their profile page. */
export function PersonLink({
  id,
  from = "direct",
  className,
  children,
}: {
  id: string;
  from?: string;
  className?: string;
  children: ReactNode;
}) {
  const person=getApWorkforce().find(p=>p.id===id);
  return (
    <>
    <Link
      to="/people/$id"
      params={{ id }}
      search={{ from }}
      onClick={(e) => e.stopPropagation()}
      className={cn("underline-offset-2 hover:text-primary hover:underline", className)}
    >
      {children}
    </Link>
    {person&&<span className="ml-1"><WorkforceChips person={person}/></span>}
    </>
  );
}
