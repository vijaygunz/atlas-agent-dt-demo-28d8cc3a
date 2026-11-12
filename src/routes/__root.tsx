import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  retainSearchParams,
  useRouterState,
  useNavigate,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { getPersona, landingForProfile, useSession } from '@/data/session';
import { redirect } from '@tanstack/react-router';
import { LanguageProvider } from '@/components/language-provider';
import { Toaster } from '@/components/ui/sonner';

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { parseGlobalFilters,setGlobalFilters,type GlobalFilters } from '@/data/rm-global-filters';

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  beforeLoad:({location})=>{if(typeof window==='undefined')return;const viewer=getPersona();if(viewer?.profileId?.startsWith('sea-')&&location.pathname!=='/'&&!location.pathname.startsWith('/sea/')&&!['/sea','/sea-dashboard','/sea-overview'].includes(location.pathname))throw redirect({to:landingForProfile(viewer.profileId),replace:true});},
  validateSearch: (search:Record<string,unknown>):{rmFilters?:GlobalFilters} => { const rmFilters=search['rmFilters']===undefined?undefined:parseGlobalFilters(search['rmFilters']);return rmFilters===undefined?{}:{rmFilters}; },
  search: {middlewares:[retainSearchParams(['rmFilters'])]},
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Atlas Resourcing" },
      { name: "description", content: "Agentic resource scheduling for professional-services practices." },
      { name: "author", content: "Atlas Resourcing" },
      { property: "og:title", content: "Atlas Resourcing" },
      { property: "og:description", content: "Agentic resource scheduling for professional-services practices." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:site", content: "@Lovable" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Noto+Sans:wght@400;500;600&family=Noto+Sans+JP:wght@400;500;600&family=Noto+Sans+KR:wght@400;500;600&family=Noto+Sans+SC:wght@400;500;600&family=Noto+Sans+TC:wght@400;500;600&family=Noto+Sans+Thai:wght@400;500;600&display=swap' },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        {import.meta.env.DEV && <script dangerouslySetInnerHTML={{__html:'window.$RefreshReg$ ||= function(){}; window.$RefreshSig$ ||= function(){return function(type){return type}};'}} />}
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const session=useSession(),viewer=typeof window==='undefined'?session:getPersona(),navigate=useNavigate();
  const pathname=useRouterState({select:s=>s.location.pathname});
  const blocked=!!viewer?.profileId?.startsWith('sea-')&&pathname!=='/'&&!pathname.startsWith('/sea/');
  useEffect(()=>{if(blocked&&viewer?.profileId)void navigate({to:landingForProfile(viewer.profileId),replace:true});},[blocked,viewer?.profileId,navigate]);
  const {rmFilters}=Route.useSearch();
  useEffect(()=>{setGlobalFilters(rmFilters??{});},[JSON.stringify(rmFilters)]);

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <LanguageProvider>{blocked?null:<Outlet />}<Toaster /></LanguageProvider>
    </QueryClientProvider>
  );
}
