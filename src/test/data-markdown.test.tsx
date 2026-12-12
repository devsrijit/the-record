import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Markdown, TextLinks } from "@/explorer/markdown";

const html = (text: string) => renderToStaticMarkup(<Markdown text={text} />);

describe("light Markdown in assistant turns", () => {
  it("renders bold, italic, inline code, lists and line breaks", () => {
    const out = html(
      "The nearest is **San Diego International Airport**.\nSee _below_ and `SAN`.\n\n- one\n- two *now*\n\n3. three\n4. four",
    );
    expect(out).toContain("<strong>San Diego International Airport</strong>");
    expect(out).toContain("<em>below</em>");
    expect(out).toContain("<code>SAN</code>");
    expect(out).toContain("<br/>");
    expect(out).toContain("<ul><li>one</li><li>two <em>now</em></li></ul>");
    expect(out).toContain('<ol start="3"><li>three</li><li>four</li></ol>');
    expect(out).not.toContain("**");
  });

  it("shows markup in a turn as text, never as HTML", () => {
    const out = html('<script>alert(1)</script> and <img src=x onerror="alert(2)">');
    expect(out).not.toContain("<script>");
    expect(out).not.toContain("<img");
    expect(out).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
  });

  it("renders safe person links and leaves executable links literal", () => {
    const out = renderToStaticMarkup(
      <TextLinks text="See [airport](https://example.com/airport) and [bad](javascript:alert(1))" />,
    );
    expect(out).toContain('href="https://example.com/airport"');
    expect(out).not.toContain('href="javascript:');
    expect(out).toContain("[bad](javascript:alert(1))");
  });

  it("leaves underscores inside words alone", () => {
    expect(html("call get_balance_now")).toBe("<div><p>call get_balance_now</p></div>");
  });
});
