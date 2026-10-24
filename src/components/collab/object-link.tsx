import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { parseKey } from "@/data/collab";

/** Deep link to the object a thread or notification belongs to. */
export function ObjectLink({ objKey, children, className, onClick }: { objKey: string; children: ReactNode; className?: string; onClick?: () => void }) {
  const { kind, id } = parseKey(objKey);
  const common = { className, onClick };
  switch (kind) {
    case "request":
      return <Link to="/shortlists" search={{ request: id }} {...common}>{children}</Link>;
    case "hold":
      return <Link to="/holds" {...common}>{children}</Link>;
    case "approval":
      return <Link to="/approvals" {...common}>{children}</Link>;
    case "pursuit":
      return <Link to="/pursuit-team" search={{ p: id }} {...common}>{children}</Link>;
    case "query":
      return <Link to="/response-packs" {...common}>{children}</Link>;
    case "pack":
      return <Link to="/response-packs" search={{ pack: id }} {...common}>{children}</Link>;
    default:
      return <span className={className}>{children}</span>;
  }
}
