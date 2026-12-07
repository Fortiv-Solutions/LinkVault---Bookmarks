import type { Bookmark, Collection } from "./types";
import { domainOf } from "./url";

/**
 * Suggests a collection and tags for a link.
 *
 * 1. Learned: where you filed other links from the same site, and which tags
 *    you gave them. This dominates once you have a few examples.
 * 2. Words: your existing tag and collection names found in the title or URL.
 * 3. Built-in: a map of well-known sites to broad categories, so suggestions
 *    work before LinkVault has learned anything.
 */

type Category =
  | "dev"
  | "ai"
  | "design"
  | "business"
  | "marketing"
  | "product"
  | "research"
  | "learning"
  | "news"
  | "finance"
  | "productivity"
  | "video"
  | "social";

/** Words that identify a collection as belonging to a category. */
const CATEGORY_WORDS: Record<Category, string[]> = {
  dev: ["develop", "code", "coding", "engineer", "programming", "dev", "docs", "tech stack"],
  ai: ["ai", "artificial", "machine learning", "ml", "llm", "technology", "tech"],
  design: ["design", "inspiration", "ui", "ux", "visual", "brand"],
  business: ["business", "startup", "founder", "company", "strategy", "entrepreneur"],
  marketing: ["marketing", "growth", "seo", "content", "social", "ads"],
  product: ["product", "project", "tools", "apps", "saas"],
  research: ["research", "industry", "report", "market", "analysis", "data"],
  learning: ["learning", "learn", "course", "resource", "education", "reading"],
  news: ["news", "reading", "media", "articles"],
  finance: ["finance", "money", "invest", "fundrais", "vc"],
  productivity: ["productivity", "tools", "workflow"],
  video: ["video", "watch", "youtube", "learning"],
  social: ["social", "community", "people"],
};

const CATEGORY_TAGS: Record<Category, string[]> = {
  dev: ["Docs"],
  ai: ["AI"],
  design: ["Design"],
  business: ["Startups"],
  marketing: ["Marketing"],
  product: ["Tools"],
  research: ["Research"],
  learning: ["Learning"],
  news: ["Reading"],
  finance: ["Finance"],
  productivity: ["Tools"],
  video: ["Video"],
  social: ["Community"],
};

/** Well-known sites → category. Subdomains match their parent (docs.github.com → github.com). */
const SITES: Record<string, Category> = {};
const add = (cat: Category, list: string) => list.split(/\s+/).filter(Boolean).forEach((d) => (SITES[d] = cat));

add("dev", `github.com gitlab.com bitbucket.org stackoverflow.com stackexchange.com developer.mozilla.org mdn.io
  npmjs.com pypi.org crates.io pkg.go.dev docs.rs nextjs.org react.dev reactjs.org vuejs.org svelte.dev angular.dev
  nodejs.org deno.com bun.sh typescriptlang.org python.org rust-lang.org go.dev kotlinlang.org swift.org
  tailwindcss.com getbootstrap.com vercel.com netlify.com cloudflare.com aws.amazon.com cloud.google.com azure.microsoft.com
  docker.com kubernetes.io hashicorp.com terraform.io supabase.com firebase.google.com prisma.io dexie.org
  postgresql.org mysql.com mongodb.com redis.io sqlite.org web.dev css-tricks.com smashingmagazine.com codepen.io
  codesandbox.io stackblitz.com replit.com jsfiddle.net regex101.com caniuse.com bundlephobia.com dev.to hashnode.com
  freecodecamp.org leetcode.com hackerrank.com expo.dev flutter.dev vitejs.dev webpack.js.org eslint.org prettier.io
  jestjs.io playwright.dev cypress.io storybook.js.org ui.shadcn.com radix-ui.com joshwcomeau.com kentcdodds.com sentry.io`);
add("ai", `openai.com chatgpt.com anthropic.com claude.ai huggingface.co perplexity.ai gemini.google.com deepmind.google
  ai.google.dev mistral.ai cohere.com together.ai replicate.com ollama.com midjourney.com stability.ai runwayml.com
  elevenlabs.io langchain.com llamaindex.ai pinecone.io weaviate.io paperswithcode.com kaggle.com wandb.ai
  groq.com fireworks.ai lmsys.org character.ai poe.com cursor.com cursor.sh v0.dev bolt.new lovable.dev
  simonwillison.net karpathy.ai deeplearning.ai fast.ai jalammar.github.io`);
add("design", `figma.com dribbble.com behance.net mobbin.com awwwards.com godly.website land-book.com lapa.ninja
  siteinspire.com refactoringui.com lawsofux.com nngroup.com uxdesign.cc typewolf.com fonts.google.com fontshare.com
  coolors.co colorhunt.co unsplash.com pexels.com lucide.dev heroicons.com iconify.design phosphoricons.com
  framer.com webflow.com spline.design rive.app canva.com adobe.com pinterest.com savee.it cosmos.so
  designsystems.com material.io m3.material.io developer.apple.com/design storyset.com undraw.co`);
add("business", `ycombinator.com paulgraham.com a16z.com sequoiacap.com firstround.com review.firstround.com
  stripe.com atlas.stripe.com carta.com crunchbase.com angel.co wellfound.com techstars.com indiehackers.com
  startupschool.org saastr.com forentrepreneurs.com tomtunguz.com bothsidesofthetable.com avc.com
  holloway.com fundable.com pitchbook.com docsend.com`);
add("marketing", `ahrefs.com semrush.com moz.com hubspot.com mailchimp.com convertkit.com beehiiv.com
  buffer.com hootsuite.com later.com sproutsocial.com neilpatel.com backlinko.com copyblogger.com swipefile.com
  reforge.com lennysnewsletter.com growth.design marketingexamples.com developers.google.com/search
  searchengineland.com contentmarketinginstitute.com aprildunford.com`);
add("product", `producthunt.com linear.app notion.so airtable.com asana.com trello.com clickup.com monday.com
  miro.com loom.com slack.com zoom.us calendly.com raycast.com arc.net superhuman.com plausible.io posthog.com
  mixpanel.com amplitude.com intercom.com zapier.com make.com n8n.io retool.com bubble.io`);
add("research", `cbinsights.com statista.com stateof.ai gartner.com forrester.com mckinsey.com bcg.com bain.com
  deloitte.com pwc.com ourworldindata.org worldbank.org imf.org pewresearch.org stratechery.com benedictevans.com
  arxiv.org scholar.google.com semanticscholar.org researchgate.net ssrn.com nature.com science.org`);
add("learning", `coursera.org udemy.com edx.org khanacademy.org skillshare.com masterclass.com brilliant.org
  missing.csail.mit.edu ocw.mit.edu fs.blog farnamstreet.com wikipedia.org britannica.com duolingo.com
  egghead.io frontendmasters.com pluralsight.com codecademy.com theodinproject.com`);
add("news", `hbr.org nytimes.com wsj.com ft.com economist.com bloomberg.com reuters.com bbc.com bbc.co.uk theguardian.com
  techcrunch.com theverge.com wired.com arstechnica.com theinformation.com axios.com news.ycombinator.com
  medium.com substack.com every.to platformer.news`);
add("finance", `investopedia.com morningstar.com seekingalpha.com tradingview.com yahoo.com finance.yahoo.com
  zerodha.com groww.in moneycontrol.com economictimes.indiatimes.com livemint.com`);
add("productivity", `mail.google.com calendar.google.com drive.google.com docs.google.com sheets.google.com
  outlook.com office.com dropbox.com todoist.com things.app obsidian.md evernote.com 1password.com bitwarden.com`);
add("video", `youtube.com youtu.be vimeo.com twitch.tv netflix.com`);
add("social", `twitter.com x.com linkedin.com reddit.com facebook.com instagram.com threads.net bsky.app
  mastodon.social discord.com discord.gg`);

/** Topic words found in a title, description or URL. Used when the site itself isn't known. */
const KEYWORDS: [Category, RegExp][] = [
  ["ai", /\b(ai|llms?|gpt|chatgpt|claude|gemini|openai|machine learning|deep learning|neural|transformers?|prompt(s|ing)?|diffusion|agents?|embeddings?|rag)\b/g],
  ["dev", /\b(api|apis|sdk|javascript|typescript|python|rust|golang|react|next\.js|nextjs|node\.js|nodejs|css|html|programming|developers?|framework|database|sql|docker|kubernetes|devops|open source|github|compiler|algorithms?|git|backend|frontend|code)\b/g],
  ["design", /\b(design|figma|typography|typeface|fonts?|ux|ui|icons?|palette|logo|mockups?|wireframes?|branding|illustration|inspiration|moodboard)\b/g],
  ["business", /\b(startups?|founders?|fundraising|venture|vc|pitch deck|entrepreneur\w*|business model|bootstrapp\w*|cap table|valuation|seed round)\b/g],
  ["marketing", /\b(seo|marketing|growth|newsletter|copywriting|ads|advertising|conversion|funnel|audience|lead gen\w*|content strategy|social media)\b/g],
  ["product", /\b(product management|roadmap|saas|app|apps|tool|tools|productivity|workflow|no.?code|template|templates)\b/g],
  ["research", /\b(report|survey|study|whitepaper|white paper|analysis|market size|market map|benchmark|statistics|dataset|paper)\b/g],
  ["learning", /\b(tutorial|course|courses|guide|lesson|learn|learning|beginners?|handbook|cheatsheet|how to|roadmap|lecture)\b/g],
  ["finance", /\b(stocks?|invest\w*|finance|crypto|bitcoin|trading|mutual funds?|etf|budget|tax|banking)\b/g],
  ["news", /\b(news|breaking|announces|announced|launches|weekly|daily briefing|opinion)\b/g],
  ["video", /\b(video|videos|watch|playlist|podcast|webinar|talk)\b/g],
];

/** Best-matching topic for free text, or null if nothing stands out. */
function categoryFromText(text: string): Category | null {
  let best: Category | null = null;
  let bestHits = 0;
  for (const [cat, re] of KEYWORDS) {
    const hits = text.match(re)?.length ?? 0;
    if (hits > bestHits) {
      best = cat;
      bestHits = hits;
    }
  }
  return best;
}

function categoryFor(url: string): Category | null {
  const domain = domainOf(url);
  if (!domain) return null;
  try {
    const u = new URL(url);
    const withPath = `${domain}${u.pathname.split("/").slice(0, 3).join("/")}`.replace(/\/$/, "");
    if (SITES[withPath]) return SITES[withPath];
  } catch {
    /* ignore */
  }
  const parts = domain.split(".");
  for (let i = 0; i < parts.length - 1; i++) {
    const d = parts.slice(i).join(".");
    if (SITES[d]) return SITES[d];
  }
  return null;
}

const words = (s: string) =>
  ` ${s.toLowerCase().replace(/[^a-z0-9+#.]+/g, " ")} `;

function rootDomain(domain: string) {
  const parts = domain.split(".");
  return parts.length > 2 ? parts.slice(-2).join(".") : domain;
}

export interface SuggestionIndex {
  byDomain: Map<string, Map<string, number>>; // domain → collectionId → count
  byRoot: Map<string, Map<string, number>>;
  tagsByDomain: Map<string, Map<string, number>>;
  tagNames: string[];
  collections: Collection[];
}

export function buildSuggestionIndex(bookmarks: Bookmark[], collections: Collection[]): SuggestionIndex {
  const valid = new Set(collections.map((c) => c.id));
  const byDomain = new Map<string, Map<string, number>>();
  const byRoot = new Map<string, Map<string, number>>();
  const tagsByDomain = new Map<string, Map<string, number>>();
  const bump = (m: Map<string, Map<string, number>>, k: string, v: string) => {
    const inner = m.get(k) ?? new Map<string, number>();
    inner.set(v, (inner.get(v) ?? 0) + 1);
    m.set(k, inner);
  };
  const tagNames = new Set<string>();
  for (const b of bookmarks) {
    if (b.source === "sample" && bookmarks.length > 200) continue;
    if (b.collectionId && valid.has(b.collectionId)) {
      bump(byDomain, b.domain, b.collectionId);
      bump(byRoot, rootDomain(b.domain), b.collectionId);
    }
    for (const t of b.tags) {
      bump(tagsByDomain, b.domain, t);
      tagNames.add(t);
    }
  }
  return { byDomain, byRoot, tagsByDomain, tagNames: [...tagNames], collections };
}

export interface CollectionSuggestion {
  collectionId: string;
  reason: string;
  /** Higher is more certain. Around 2 or more is safe to apply without asking. */
  score: number;
}

export function suggestCollections(
  index: SuggestionIndex,
  input: { url: string; title?: string; description?: string },
  limit = 3,
): CollectionSuggestion[] {
  const domain = domainOf(input.url);
  if (!domain) return [];
  const scores = new Map<string, { score: number; reason: string }>();
  const award = (id: string, points: number, reason: string) => {
    const cur = scores.get(id);
    if (!cur) scores.set(id, { score: points, reason });
    else {
      cur.score += points;
      if (points > 2 && !cur.reason.startsWith("You")) cur.reason = reason;
    }
  };

  // 1. Learned from your own filing.
  for (const [id, n] of index.byDomain.get(domain) ?? []) {
    award(id, 4 * n, `You filed ${n} ${n === 1 ? "link" : "links"} from ${domain} here`);
  }
  if (!index.byDomain.has(domain)) {
    for (const [id, n] of index.byRoot.get(rootDomain(domain)) ?? []) {
      award(id, 2 * n, `You filed links from ${rootDomain(domain)} here`);
    }
  }

  // 2. Collection names appearing in the title or URL.
  const text = words(`${input.title ?? ""} ${input.description ?? ""} ${input.url}`);
  for (const c of index.collections) {
    const nameWords = c.name
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 2 && !["and", "the", "for"].includes(w));
    const hits = nameWords.filter((w) => text.includes(` ${w}`)).length;
    if (hits) award(c.id, 1.5 * hits, `The title mentions “${c.name}”`);
  }

  // 3. Built-in site knowledge.
  const site = categoryFor(input.url);
  const cat = site ?? categoryFromText(text);
  if (cat) {
    for (const c of index.collections) {
      const name = ` ${c.name.toLowerCase()} ${c.description.toLowerCase()} `;
      const hit = CATEGORY_WORDS[cat].some((w) => (w.length <= 3 ? name.includes(` ${w} `) || name.includes(` ${w}&`) : name.includes(w)));
      if (hit) award(c.id, site ? 2.5 : 2, site ? `${domain} is usually ${CATEGORY_LABEL[cat]}` : `Looks like ${CATEGORY_LABEL[cat]}`);
    }
  }

  return [...scores.entries()]
    .sort((a, b) => b[1].score - a[1].score)
    .filter(([, v]) => v.score >= 1.5)
    .slice(0, limit)
    .map(([collectionId, v]) => ({ collectionId, reason: v.reason, score: v.score }));
}

const CATEGORY_LABEL: Record<Category, string> = {
  dev: "a development resource",
  ai: "an AI resource",
  design: "a design resource",
  business: "a business or startup resource",
  marketing: "a marketing resource",
  product: "a product or tool",
  research: "research",
  learning: "a learning resource",
  news: "reading",
  finance: "a finance resource",
  productivity: "a productivity tool",
  video: "a video",
  social: "a social link",
};

export function suggestTags(
  index: SuggestionIndex,
  input: { url: string; title?: string; description?: string },
  exclude: string[] = [],
  limit = 4,
): string[] {
  const domain = domainOf(input.url);
  if (!domain) return [];
  const taken = new Set(exclude.map((t) => t.toLowerCase()));
  const scores = new Map<string, number>();
  const award = (t: string, n: number) => {
    if (taken.has(t.toLowerCase())) return;
    scores.set(t, (scores.get(t) ?? 0) + n);
  };

  for (const [t, n] of index.tagsByDomain.get(domain) ?? []) award(t, 3 * n);

  const text = words(`${input.title ?? ""} ${input.description ?? ""} ${input.url}`);
  for (const t of index.tagNames) {
    const w = t.toLowerCase();
    if (w.length >= 2 && (text.includes(` ${w} `) || (w.length > 3 && text.includes(` ${w}`)))) award(t, 2);
  }

  const cat = categoryFor(input.url) ?? categoryFromText(text);
  if (cat) {
    for (const t of CATEGORY_TAGS[cat]) {
      // Prefer the user's existing spelling of a tag.
      const existing = index.tagNames.find((x) => x.toLowerCase() === t.toLowerCase());
      award(existing ?? t, existing ? 2 : 1);
    }
  }

  return [...scores.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([t]) => t);
}
