import {
  HeadContent,
  Link,
  Outlet,
  Scripts,
  createRootRoute,
  useRouter,
  useRouterState,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";

import { reportLovableError } from "@/lib/lovable-error-reporting";
import { SITE } from "@/site";
import { installPaging } from "@/lib/paging";
import appCss from "@/styles/app.css?url";

// Agentation: a feedback toolbar for design review. Only in a development build, and only when
// the page is opened on this machine: Lovable's preview and a shared tunnel never show it.
const Agentation = import.meta.env.DEV
  ? lazy(() => import("agentation").then((m) => ({ default: m.Agentation })))
  : null;

function DevFeedback() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname));
  }, []);
  if (!Agentation || !ready) return null;
  return (
    <Suspense fallback={null}>
      <Agentation endpoint="http://localhost:4747" />
    </Suspense>
  );
}

export const Route = createRootRoute({
  head: () => ({
    // Each page sets its own title, description and preview tags. These are the shared ones.
    meta: [
      { charSet: "utf-8" },
      // A fallback for pages without their own title (the 404 page). Page titles replace it.
      { title: `Page not found · ${SITE.name}` },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { name: "theme-color", content: "#000000" },
      { name: "color-scheme", content: "dark" },
      { name: "author", content: SITE.author.name },
      { property: "og:site_name", content: SITE.name },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      {
        rel: "alternate",
        type: "application/atom+xml",
        title: "The Record",
        href: "/feed.xml",
      },
      {
        rel: "alternate",
        type: "text/plain",
        href: "/llms.txt",
        title: "Guide for language models",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFound,
  errorComponent: ErrorPage,
});

/**
 * After a client-side page change, move keyboard focus to the new page's heading and announce
 * it, as a full page load would. The first render is a real page load, so it is left alone.
 */
function RootComponent() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const first = useRef(true);
  const [announcement, setAnnouncement] = useState("");

  // Space and Page Down stop where no figure or table is cut in half.
  useEffect(() => installPaging(), []);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const heading = document.querySelector<HTMLElement>("main h1");
    if (!heading) return;
    heading.setAttribute("tabindex", "-1");
    heading.focus({ preventScroll: true });
    setAnnouncement(heading.textContent ?? "");
  }, [pathname]);

  return (
    <>
      <Outlet />
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
    </>
  );
}

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <a className="skip" href="#main">
          Skip to the content
        </a>
        {children}
        <DevFeedback />
        <Scripts />
      </body>
    </html>
  );
}

function NotFound() {
  return (
    <main id="main" className="status-page">
      <p className="status-code num">404</p>
      <h1>This page isn't on the record.</h1>
      <p>The address may have a typo, or the page moved.</p>
      <div className="cta">
        <Link to="/" className="pill white">
          Go to the start
        </Link>
        <a href="/llms.txt" className="pill ghost">
          See every page
        </a>
      </div>
    </main>
  );
}

function ErrorPage({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  useEffect(() => {
    console.error(error);
    reportLovableError(error, { boundary: "root_error_component" });
  }, [error]);

  return (
    <main id="main" className="status-page">
      <h1>This page didn't load.</h1>
      <p>Something failed while it was drawn. Try again, or start from the top.</p>
      <div className="cta">
        <button
          type="button"
          className="pill white"
          onClick={() => {
            void router.invalidate();
            reset();
          }}
        >
          Try again
        </button>
        <Link to="/" className="pill ghost">
          Go to the start
        </Link>
      </div>
    </main>
  );
}
