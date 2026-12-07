const TRACKING_PARAMS = /^(utm_\w+|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid|igshid|ref_src|_hsenc|_hsmi)$/i;
const SUPPORTED_PROTOCOLS = new Set(["http:", "https:", "ftp:"]);

export type UrlCheck =
  | { ok: true; url: string; domain: string; key: string }
  | { ok: false; reason: string };

/** Turns user input into a canonical absolute URL, or explains why it can't. */
export function normalizeUrl(input: string): UrlCheck {
  let raw = input.trim();
  if (!raw) return { ok: false, reason: "Enter a URL." };
  if (/\s/.test(raw)) return { ok: false, reason: "URLs can't contain spaces." };

  if (raw.startsWith("//")) raw = `https:${raw}`;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(raw)) raw = `https://${raw}`;

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return { ok: false, reason: "That doesn't look like a valid URL." };
  }
  if (!SUPPORTED_PROTOCOLS.has(parsed.protocol)) {
    return { ok: false, reason: "Only http, https and ftp links can be saved." };
  }
  const host = parsed.hostname;
  const isIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith("[");
  if (!host || (!host.includes(".") && host !== "localhost" && !isIp)) {
    return { ok: false, reason: "Add a full domain, like example.com." };
  }

  parsed.hostname = host.toLowerCase();
  const url = parsed.toString();
  return { ok: true, url, domain: domainOf(url), key: urlKey(url) };
}

/** Comparison key: ignores scheme, www, trailing slash, hash and tracking params. */
export function urlKey(url: string): string {
  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase().replace(/^www\./, "");
    const port = u.port && u.port !== "80" && u.port !== "443" ? `:${u.port}` : "";
    let path = u.pathname.replace(/\/+$/, "");
    if (path === "/") path = "";
    const params = [...u.searchParams.entries()]
      .filter(([k]) => !TRACKING_PARAMS.test(k))
      .sort(([a], [b]) => a.localeCompare(b));
    const search = params.length ? `?${new URLSearchParams(params).toString()}` : "";
    return `${host}${port}${path}${search}`;
  } catch {
    return url.trim().toLowerCase();
  }
}

export function domainOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}

export function faviconUrl(domain: string, size = 64): string {
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=${size}`;
}

const SITE_NAMES: Record<string, string> = {
  "github.com": "GitHub",
  "youtube.com": "YouTube",
  "news.ycombinator.com": "Hacker News",
  "ycombinator.com": "Y Combinator",
  "linkedin.com": "LinkedIn",
  "x.com": "X",
  "twitter.com": "X",
  "openai.com": "OpenAI",
  "chatgpt.com": "ChatGPT",
  "huggingface.co": "Hugging Face",
  "notion.so": "Notion",
  "figma.com": "Figma",
  "linear.app": "Linear",
  "stackoverflow.com": "Stack Overflow",
  "producthunt.com": "Product Hunt",
  "arxiv.org": "arXiv",
  "hbr.org": "Harvard Business Review",
  "developer.mozilla.org": "MDN",
  "nextjs.org": "Next.js",
  "a16z.com": "a16z",
  "techcrunch.com": "TechCrunch",
};

/** Human-readable site name from a domain: "news.ycombinator.com" → "Hacker News". */
export function siteName(domain: string): string {
  if (SITE_NAMES[domain]) return SITE_NAMES[domain];
  const parts = domain.split(".");
  const secondLevel = new Set(["co", "com", "org", "net", "ac", "gov", "edu"]);
  let core = parts.length >= 2 ? parts[parts.length - 2] : parts[0];
  if (parts.length >= 3 && secondLevel.has(core)) core = parts[parts.length - 3];
  if (!core) return domain;
  return core.charAt(0).toUpperCase() + core.slice(1);
}

function humanize(segment: string): string {
  const decoded = (() => {
    try {
      return decodeURIComponent(segment);
    } catch {
      return segment;
    }
  })();
  const words = decoded
    .replace(/\.(html?|php|aspx?|pdf)$/i, "")
    .replace(/[-_+]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!words || /^[0-9a-f]{8,}$/i.test(words) || /^\d+$/.test(words)) return "";
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Best-effort title from the URL alone (no network access is available). */
export function titleFromUrl(url: string): string {
  try {
    const u = new URL(url);
    const domain = domainOf(url);
    const site = siteName(domain);
    const segments = u.pathname.split("/").filter(Boolean);

    if (domain === "github.com" && segments.length >= 2) {
      return `${segments[0]}/${segments[1]}`;
    }
    for (let i = segments.length - 1; i >= 0; i--) {
      const h = humanize(segments[i]);
      if (h && h.length > 1) return `${h} – ${site}`;
    }
    return site;
  } catch {
    return url;
  }
}

const ARTICLE_DOMAINS = [
  "medium.com",
  "substack.com",
  "dev.to",
  "hashnode.dev",
  "arxiv.org",
  "hbr.org",
  "nytimes.com",
  "theverge.com",
  "techcrunch.com",
  "stratechery.com",
  "paulgraham.com",
  "a16z.com",
  "every.to",
  "lennysnewsletter.com",
];
const ARTICLE_PATH =
  /\/(blog|blogs|article|articles|post|posts|news|story|stories|essays?|guides?|research|reports?|papers?|insights|p)\//i;

/** Heuristic: is this probably something to read later? */
export function looksLikeArticle(url: string): boolean {
  try {
    const u = new URL(url);
    const domain = domainOf(url);
    if (ARTICLE_DOMAINS.some((d) => domain === d || domain.endsWith(`.${d}`))) return true;
    if (/\.pdf$/i.test(u.pathname)) return true;
    return ARTICLE_PATH.test(`${u.pathname}/`);
  } catch {
    return false;
  }
}
