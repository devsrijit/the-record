import { Link } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";

import { onHashLinkClick, onHomeSectionClick } from "@/lib/scroll";

import { Ring } from "./Ring";

type NavItem = { href: string; label: string };

type SiteHeaderProps = {
  nav: readonly NavItem[];
  /** Extra controls before the primary button, for example the field's pause button. */
  controls?: ReactNode;
};

export function SiteHeader({ nav, controls }: SiteHeaderProps) {
  const [solid, setSolid] = useState(false);

  useEffect(() => {
    const update = () => setSolid(window.scrollY > 24);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  return (
    <header className="site-header" data-solid={solid}>
      <Link to="/" className="logo" aria-label="The Record, home">
        <Ring />
        The Record
      </Link>
      <nav className="site-nav" aria-label="Sections">
        {nav.map((item) => (
          <a key={item.href} href={item.href} onClick={onHashLinkClick}>
            {item.label}
          </a>
        ))}
      </nav>
      <div className="header-end">
        {controls}
        <Link to="/" hash="entries" className="pill white" onClick={onHomeSectionClick("entries")}>
          <span>
            Read the <span className="long">eight </span>entries
          </span>
        </Link>
      </div>
    </header>
  );
}
