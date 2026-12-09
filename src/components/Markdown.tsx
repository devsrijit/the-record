import type { Root } from "hast";
import { toJsxRuntime, type Components } from "hast-util-to-jsx-runtime";
import type { ReactNode } from "react";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";

import { FigureSlot } from "@/figures/FigureSlot";
import { onHashLinkClick } from "@/lib/scroll";

/** Element names the content pipeline emits beyond plain HTML. */
type RecordComponents = Partial<Components> & {
  "record-figure": typeof FigureSlot;
};

const components: RecordComponents = {
  "record-figure": FigureSlot,
  table: ({ children }) => (
    <div className="table-wrap">
      <table>{children}</table>
    </div>
  ),
  a: ({ href, children }) => {
    const external = typeof href === "string" && /^https?:/.test(href);
    return (
      <a
        href={href}
        {...(external ? { rel: "noreferrer" } : {})}
        {...(href?.startsWith("#") ? { onClick: onHashLinkClick } : {})}
      >
        {children}
      </a>
    );
  },
};

/** Renders a body that the build compiled from Markdown. */
export function Markdown({ tree }: { tree: Root }): ReactNode {
  return toJsxRuntime(tree, { Fragment, jsx, jsxs, components: components as Partial<Components> });
}
