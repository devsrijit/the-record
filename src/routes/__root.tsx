import {
  HeadContent,
  Link,
  Outlet,
  Scripts,
  createRootRoute,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import { reportLovableError } from "@/lib/lovable-error-reporting";
import { SITE } from "@/site";
import appCss from "@/styles/app.css?url";

export const Route = createRootRoute({
  head: () => ({
    // Each page sets its own title, description and preview tags. These are the shared ones.
    meta: [
      { charSet: "utf-8" },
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
        type: "text/plain",
        href: "/llms.txt",
        title: "Guide for language models",
      },
    ],
  }),
  shellComponent: RootShell,
  component: Outlet,
  notFoundComponent: NotFound,
  errorComponent: ErrorPage,
});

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
