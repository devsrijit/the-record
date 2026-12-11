import { EntryList } from "@/components/EntryList";
import { Markdown } from "@/components/Markdown";
import { NumArrow } from "@/components/NumArrow";
import { Rail } from "@/components/Rail";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import type { EntryDoc } from "@/content/schema";
import { SITE } from "@/site";

export function EntryPage({ doc }: { doc: EntryDoc }) {
  const { meta, tree, headings } = doc;
  const sections = headings.filter((h) => h.depth === 2);
  const { headline } = meta;

  return (
    <>
      <SiteHeader nav={sections.slice(0, 5).map((h) => ({ href: `#${h.id}`, label: h.text }))} />
      <main id="main" className="entry-page">
        <article>
          <header className="entry-head">
            <span className="track">
              {meta.kind === "finetune" ? "Fine-tuning entry" : "Speed entry"}
            </span>
            <h1>{meta.title}</h1>
            <p className="facts-line">
              <b>{SITE.author.name}</b> ·{" "}
              {meta.kind === "finetune" ? (
                <>
                  <span className="clause">
                    base model <b>{meta.model}</b>
                  </span>{" "}
                  ·{" "}
                  <span className="clause">
                    trained and measured with <b>Halo {SITE.halo.version}</b>
                  </span>
                </>
              ) : (
                <>
                  <span className="clause">
                    a change to <b>Halo {SITE.halo.version}</b>,
                  </span>{" "}
                  <span className="clause">
                    measured on <b>{meta.model}</b>
                  </span>
                </>
              )}
            </p>
            <div className="headline" data-kind={meta.kind} aria-hidden="true">
              {headline.from !== undefined && (
                <>
                  <span className="from">{headline.from}</span>
                  <NumArrow length={0.34} />
                </>
              )}
              <span className="to">{headline.to}</span>
            </div>
            <p className="headline-label">
              <span className="sr-only">
                {headline.from !== undefined
                  ? `${headline.from} to ${headline.to}: `
                  : `${headline.to}: `}
              </span>
              {headline.label}
            </p>
          </header>

          <div className="entry-body prose">
            <Markdown tree={tree} />
          </div>

          <p className="agent-note">
            Reading this with an agent? The same writeup is plain Markdown at{" "}
            <a href={`/${meta.slug}.md`}>/{meta.slug}.md</a>, and every entry is listed in{" "}
            <a href="/llms.txt">/llms.txt</a>.
          </p>
        </article>

        <section className="entry-more" aria-labelledby="more-title">
          <h2 id="more-title">All eight entries</h2>
          <EntryList current={meta.slug} />
        </section>
      </main>
      <SiteFooter current={meta.slug} />
      <Rail items={sections.map((h) => ({ id: h.id, label: h.text }))} />
    </>
  );
}
