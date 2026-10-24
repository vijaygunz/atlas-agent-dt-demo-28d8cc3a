import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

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
  return (
    <Link
      to="/people/$id"
      params={{ id }}
      search={{ from }}
      onClick={(e) => e.stopPropagation()}
      className={cn("underline-offset-2 hover:text-primary hover:underline", className)}
    >
      {children}
    </Link>
  );
}
