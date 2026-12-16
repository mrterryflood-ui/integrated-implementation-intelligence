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

async function readFeed(source: Source) {
  const result = await fetch(newsFeeds[source], {
    redirect: "error",
    credentials: "omit",
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
    headers: { Accept: "application/rss+xml, application/xml, text/xml" },
  });
  if (
    !result.ok ||
    !result.body ||
    Number(result.headers.get("content-length")) > feedLimit
  ) {
    await result.body?.cancel();
    return [];
  }
  const reader = result.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0,
    xml = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > feedLimit) return [];
      xml += decoder.decode(value, { stream: true });
    }
    return parseNews(xml + decoder.decode(), source);
  } finally {
    await reader.cancel();
  }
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
