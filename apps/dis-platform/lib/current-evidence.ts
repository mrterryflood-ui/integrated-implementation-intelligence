export const newsFeeds = {
  "NIH News Releases": "https://www.nih.gov/news-releases/feed.xml",
  "FDA MedWatch":
    "https://www.fda.gov/about-fda/contact-fda/stay-informed/rss-feeds/medwatch/rss.xml",
} as const;
type Source = keyof typeof newsFeeds;
export type NewsItem = {
  title: string;
  href: string;
  date: string;
  source: Source;
};
export const feedLimit = 512 * 1024;

// Keep the agency's calendar day. NIH omits the zone on item dates.
function publicationDay(raw: string, now: number) {
  const day = raw.replace(/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun),\s+/i, "");
  const numeric =
    /^(\d\d?)\/(\d\d?)\/(\d{4}) - (?:[01]\d|2[0-3]):[0-5]\d$/.exec(day);
  const rss =
    /^(\d\d?) ([A-Z][a-z]{2}) (\d{4}) (?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d (?:EST|EDT|UTC|GMT|[+-]\d{4})$/.exec(
      day,
    );
  if (!numeric && !rss) return "";
  const month = numeric
    ? Number(numeric[1])
    : 1 +
      "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec"
        .split(" ")
        .indexOf(rss![2]);
  const d = Number(numeric ? numeric[2] : rss![1]);
  const year = Number((numeric || rss)![3]);
  const parsed = new Date(Date.UTC(year, month - 1, d));
  if (
    year < 2000 ||
    month < 1 ||
    month > 12 ||
    d < 1 ||
    parsed.getUTCDate() !== d ||
    parsed.getTime() > now
  )
    return "";
  return parsed.toISOString().slice(0, 10);
}

function field(block: string, tag: "title" | "link" | "pubDate") {
  const parts = block.split("<" + tag + ">");
  if (parts.length !== 2) return "";
  const ends = parts[1].split("</" + tag + ">");
  if (ends.length !== 2) return "";
  const value = ends[0].trim();
  if (value.startsWith("<![CDATA[") && value.endsWith("]]>"))
    return value.slice(9, -3).trim();
  const entities: Record<string, string> = {
    amp: "&",
    quot: '"',
    apos: "'",
    lt: "<",
    gt: ">",
  };
  return value.replace(
    /&(amp|quot|apos|lt|gt|#x[0-9a-fA-F]{1,6}|#\d{1,7});/g,
    (_, code: string) => {
      if (entities[code]) return entities[code];
      const n =
        code[1] === "x" ? parseInt(code.slice(2), 16) : Number(code.slice(1));
      return n <= 0x10ffff ? String.fromCodePoint(n) : "\uFFFD";
    },
  );
}

// Only read scalar fields from bounded RSS 2.0. Never resolve DTDs,
// follow feed-provided URLs on the server, or return raw markup.
export function parseNews(
  xml: string,
  source: Source,
  now = Date.now(),
): NewsItem[] {
  if (
    xml.length > feedLimit ||
    !xml.includes("<rss") ||
    !xml.includes("</rss>") ||
    /<!DOCTYPE|<!ENTITY/i.test(xml)
  )
    return [];
  const expected = new URL(newsFeeds[source]).hostname;
  const unique = new Map<string, NewsItem>();
  for (const part of xml.split("<item>", 101).slice(1)) {
    const end = part.indexOf("</item>");
    if (end < 0 || end > 24000) continue;
    const block = part.slice(0, end);
    const title = field(block, "title").replace(/\s+/g, " ").trim();
    const href = field(block, "link");
    const date = publicationDay(field(block, "pubDate"), now);
    if (!date || !title || title.length > 400 || /[<>\p{C}\uFFFD]/u.test(title))
      continue;
    if (
      !/^https?:\/\//i.test(href) ||
      href.length > 1500 ||
      /[\s\\<>\p{C}]/u.test(href)
    )
      continue;
    try {
      const url = new URL(href);
      if (
        url.hostname !== expected ||
        url.port ||
        url.username ||
        url.password ||
        url.pathname === "/"
      )
        continue;
      url.protocol = "https:";
      url.hash = "";
      if (!unique.has(url.href) || unique.get(url.href)!.date < date) {
        unique.set(url.href, { title, href: url.href, source, date });
      }
    } catch {
      continue;
    }
  }
  return Array.from(unique.values())
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 6);
}

export const nihIndex = "https://www.nih.gov/news-events/news-releases";
// Fixed publisher page, only if the XML actually arrived but yielded no usable
// items or the feed timed out. Do not follow redirects or retry access denials.
export function parseNIHIndex(html: string, now = Date.now()): NewsItem[] {
  if (html.length > feedLimit) return [];
  const records = new Map<string, NewsItem>();
  const months =
    "January February March April May June July August September October November December".split(
      " ",
    );
  for (const part of html.split(/<a\s+/i, 600).slice(1)) {
    const end = part.indexOf("</a>");
    if (end < 0 || end > 14000) continue;
    const start = part.indexOf(">");
    if (start < 0 || start > end) continue;
    const path = part
      .slice(0, start)
      .match(
        /(?:^|\s)href=["'](?:https:\/\/www\.nih\.gov)?(\/news-events\/news-releases\/[a-z0-9-]+)["']/i,
      )?.[1];
    if (!path) continue;
    const inner = part.slice(start + 1, end);
    if (/<script|<style|<svg/i.test(inner)) continue;
    const plain = inner
      .replace(/<[^>]{1,900}>/g, " ")
      .replace(/&nbsp;|&#160;/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const stamp =
      /\b(January|February|March|April|May|June|July|August|September|October|November|December) (\d{1,2}), (20\d{2})\b/.exec(
        plain,
      );
    if (!stamp) continue;
    const date = publicationDay(
      months.indexOf(stamp[1]) +
        1 +
        "/" +
        stamp[2] +
        "/" +
        stamp[3] +
        " - 00:00",
      now,
    );
    const title = field(
      "<title>" + plain.slice(0, stamp.index).trim() + "</title>",
      "title",
    );
    if (!date || !title || title.length > 400 || /[<>\p{C}\uFFFD]/u.test(title))
      continue;
    const href = "https://www.nih.gov" + path;
    records.set(href, { title, date, href, source: "NIH News Releases" });
  }
  return [...records.values()]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 6);
}
async function readFeed(source: Source, index = false): Promise<NewsItem[]> {
  const start = Date.now();
  let bytes = 0,
    status = 0,
    stage = "connect";
  const failure = (reason: string) => {
    console.warn(
      "public-news",
      source,
      index ? "index" : "feed",
      reason,
      status,
      bytes,
      Date.now() - start,
    );
    return [] as NewsItem[];
  };
  const timeout = AbortSignal.timeout(index ? 3800 : 10000);
  let fallback = false;
  try {
    const result = await fetch(index ? nihIndex : newsFeeds[source], {
      redirect: "error",
      credentials: "omit",
      cache: "no-store",
      signal: timeout,
      headers: {
        Accept: index
          ? "text/html"
          : "application/rss+xml, application/xml, text/xml, */*;q=0.1",
        "User-Agent": "PanoramaPublicNews/1.0 (+https://www.dynamicintel.io/)",
      },
    });
    status = result.status;
    if (
      !result.ok ||
      !result.body ||
      Number(result.headers.get("content-length")) > feedLimit
    ) {
      await result.body?.cancel();
      return failure(!result.ok ? "http" : "empty-or-large");
    }
    stage = "read";
    const reader = result.body.getReader();
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let text = "";
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > feedLimit) return failure("size");
        text += decoder.decode(value, { stream: true });
      }
      text += decoder.decode();
    } finally {
      await reader.cancel();
    }
    stage = "parse";
    const items = index ? parseNIHIndex(text) : parseNews(text, source);
    if (items.length) return items;
    if (!index && /<rss\b/i.test(text)) fallback = true;
    failure("no-valid-items");
  } catch {
    fallback = timeout.aborted;
    failure(timeout.aborted ? "timeout" : stage);
  }
  if (!index && fallback && source === "NIH News Releases")
    return readFeed(source, true);
  return [];
}

export async function collectNews() {
  const sources = Object.keys(newsFeeds) as Source[];
  const groups = await Promise.all(
    sources.map((source) => readFeed(source).catch(() => [])),
  );
  return {
    items: groups.flat().sort((a, b) => b.date.localeCompare(a.date)),
    checkedAt: new Date().toISOString(),
    unavailable: sources.filter((_, i) => !groups[i].length),
  };
}
