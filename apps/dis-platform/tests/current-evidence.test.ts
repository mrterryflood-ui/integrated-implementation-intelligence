import assert from "node:assert/strict";
import test from "node:test";
import { collectNews, feedLimit, newsFeeds, parseNews } from "../lib/current-evidence";
import { GET } from "../app/api/current-evidence/route";

const clock = Date.UTC(2026, 11, 16);
const row = (day = "Fri, 12/11/2026 - 10:30 ", link = "https://www.nih.gov/news/test", title = "Test &amp; sample") =>
  "<item><title>" + title + "</title><link>" + link + "</link><pubDate>" + day + "</pubDate></item>";
const feed = (items: string) => "<rss version='2.0'><channel>" + items + "</channel></rss>";

test("NIH and FDA item formats preserve local dates, decode titles and upgrade FDA links", () => {
  assert.deepEqual(parseNews(feed(row()+row()), "NIH News Releases", clock),
    [{ title: "Test & sample", href: "https://www.nih.gov/news/test", source: "NIH News Releases", date: "2026-12-11" }]);
  const alert = row("Tue, 15 Dec 2026 00:00:00 EST", "http://www.fda.gov/safety/test", "<![CDATA[Early alert]]>");
  assert.deepEqual(parseNews(feed(alert), "FDA MedWatch", clock),
    [{ title: "Early alert", href: "https://www.fda.gov/safety/test", source: "FDA MedWatch", date: "2026-12-15" }]);
});

test("discard undated, invalid, future, unsafe and oversized inputs", () => {
  const rows = [row(""), row("02/30/2026 - 00:00"), row("01/01/2027 - 00:00"),
    row(undefined, "https://www.nih.gov.example.com/x"), row(undefined, "javascript:alert(1)"),
    row(undefined, "https://example.com@www.nih.gov/x"), row(undefined, undefined, "&lt;script&gt;")];
  for (const xml of [feed(rows.join("")), "<!DOCTYPE rss>" + feed(row()), feed(row()) + " ".repeat(feedLimit)]) {
    assert.deepEqual(parseNews(xml, "NIH News Releases", clock), []);
  }
});

test("bounded feed fetch, partial success, unavailable response and coalesced requests", async (t) => {
  let count = 0;
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    assert.equal(init.redirect, "error");
    assert.ok(Object.values(newsFeeds).some((s) => s === url));
    count++;
    if (count === 1) return new Response(feed(row("01/01/2020 - 10:30")));
    if (count === 2) return new Response(feed(row()) + " ".repeat(feedLimit));
    throw new Error("Synthetic upstream outage");
  });
  const partial = await collectNews();
  assert.equal(partial.items.length, 1);
  assert.deepEqual(partial.unavailable, ["FDA MedWatch"]);
  for (const response of await Promise.all([GET(), GET()])) {
    assert.equal(response.status, 503);
    const data = await response.json() as { unavailable: string[] };
    assert.deepEqual(data.unavailable, Object.keys(newsFeeds));
  }
  await GET();
  assert.equal(count, 4);
});
