import { db } from "./db";
import { buildBookmark, ensureDefaults, registerTags } from "./repo";
import type { Bookmark } from "./types";
import { urlKey } from "./url";

/**
 * Optional sample library, loaded only when the user asks for it.
 * Every record is tagged `source: "sample"` so it can be removed in one step.
 */
type Flag = "fav" | "pin" | "read" | "done";
type Row = [collection: string, title: string, url: string, description: string, tags: string[], flags?: Flag[]];

const ROWS: Row[] = [
  ["Business & Startup", "Y Combinator Startup Library", "https://www.ycombinator.com/library", "Essays, videos and talks on starting and growing a company.", ["Startups", "Reference"], ["pin", "fav"]],
  ["Business & Startup", "How to Start a Startup", "https://startupclass.samaltman.com/", "Lecture series covering ideas, product, team and execution.", ["Startups", "Learning"], ["read"]],
  ["Business & Startup", "Paul Graham Essays", "https://paulgraham.com/articles.html", "The full archive of essays on startups, writing and work.", ["Startups", "Writing"], ["fav"]],
  ["Business & Startup", "Stripe Atlas Guides", "https://stripe.com/guides/atlas", "Practical guides on incorporation, equity and business models.", ["Legal", "Reference"]],
  ["Business & Startup", "First Round Review", "https://review.firstround.com/", "Tactical advice from operators on hiring, management and growth.", ["Management", "Reading"], ["read"]],
  ["Business & Startup", "Carta Data Minute", "https://carta.com/data/", "Fundraising, valuation and compensation data from private companies.", ["Fundraising", "Data"]],
  ["Business & Startup", "SaaS Metrics 2.0", "https://www.forentrepreneurs.com/saas-metrics-2/", "David Skok's definitive guide to SaaS unit economics.", ["SaaS", "Metrics"], ["fav", "read", "done"]],

  ["AI & Technology", "Anthropic", "https://www.anthropic.com/", "AI safety research company and maker of Claude.", ["AI", "Research"], ["pin"]],
  ["AI & Technology", "Hugging Face", "https://huggingface.co/", "Models, datasets and spaces for the open ML community.", ["AI", "Tools"], ["pin", "fav"]],
  ["AI & Technology", "Papers with Code", "https://paperswithcode.com/", "Machine learning papers linked to their implementations.", ["AI", "Research"]],
  ["AI & Technology", "The Illustrated Transformer", "https://jalammar.github.io/illustrated-transformer/", "Visual walkthrough of the transformer architecture.", ["AI", "Learning"], ["fav", "read", "done"]],
  ["AI & Technology", "Prompt engineering overview", "https://docs.anthropic.com/en/docs/build-with-claude/prompt-engineering/overview", "Techniques for writing effective prompts.", ["AI", "Reference"], ["read"]],
  ["AI & Technology", "arXiv: Computation and Language", "https://arxiv.org/list/cs.CL/recent", "Recent submissions in NLP and language models.", ["AI", "Research"]],
  ["AI & Technology", "Simon Willison's Weblog", "https://simonwillison.net/", "Notes on LLMs, tools and building with AI.", ["AI", "Reading"], ["read"]],
  ["AI & Technology", "Ollama", "https://ollama.com/", "Run open language models locally.", ["AI", "Tools"]],

  ["Marketing & Growth", "Lenny's Newsletter", "https://www.lennysnewsletter.com/", "Product, growth and career advice from Lenny Rachitsky.", ["Growth", "Product"], ["pin", "read"]],
  ["Marketing & Growth", "Reforge Blog", "https://www.reforge.com/blog", "Frameworks on growth loops, retention and monetization.", ["Growth", "Reading"]],
  ["Marketing & Growth", "Ahrefs Blog", "https://ahrefs.com/blog/", "SEO research, guides and case studies.", ["SEO", "Marketing"]],
  ["Marketing & Growth", "April Dunford: Obviously Awesome", "https://www.aprildunford.com/obviously-awesome", "A practical method for product positioning.", ["Positioning", "Marketing"], ["fav"]],
  ["Marketing & Growth", "Google Search Central", "https://developers.google.com/search/docs", "Official documentation on how Google Search works.", ["SEO", "Reference"]],
  ["Marketing & Growth", "Swipe File", "https://swipefile.com/", "A curated collection of marketing and copywriting examples.", ["Copywriting", "Inspiration"]],

  ["Products & Projects", "Linear", "https://linear.app/", "Issue tracking built for modern product teams.", ["SaaS", "Tools"], ["pin", "fav"]],
  ["Products & Projects", "Notion", "https://www.notion.so/", "Docs, wikis and projects in one workspace.", ["Tools", "Productivity"], ["pin"]],
  ["Products & Projects", "Product Hunt", "https://www.producthunt.com/", "Daily launches of new products and tools.", ["Products", "Discovery"]],
  ["Products & Projects", "Raycast", "https://www.raycast.com/", "Extendable launcher for macOS.", ["Tools", "Productivity"]],
  ["Products & Projects", "Arc Browser", "https://arc.net/", "A browser designed around spaces and focus.", ["Tools", "Inspiration"]],
  ["Products & Projects", "Plausible Analytics", "https://plausible.io/", "Lightweight, privacy-friendly web analytics.", ["Analytics", "SaaS"]],

  ["Design & Inspiration", "Mobbin", "https://mobbin.com/", "Library of real-world mobile and web app screens.", ["Design", "Inspiration"], ["pin", "fav"]],
  ["Design & Inspiration", "Refactoring UI", "https://www.refactoringui.com/", "Design tips for developers, from the Tailwind team.", ["Design", "Learning"], ["fav"]],
  ["Design & Inspiration", "Figma Community", "https://www.figma.com/community", "Templates, plugins and UI kits shared by designers.", ["Design", "Tools"]],
  ["Design & Inspiration", "Typewolf", "https://www.typewolf.com/", "Type recommendations and trending fonts in use.", ["Typography", "Inspiration"]],
  ["Design & Inspiration", "Godly", "https://godly.website/", "Curated gallery of outstanding web design.", ["Design", "Inspiration"]],
  ["Design & Inspiration", "Laws of UX", "https://lawsofux.com/", "Psychology principles every designer should know.", ["Design", "Reference"], ["read"]],
  ["Design & Inspiration", "Lucide Icons", "https://lucide.dev/", "Clean, consistent open-source icon set.", ["Design", "Tools"]],

  ["Development", "Next.js Documentation", "https://nextjs.org/docs", "Reference for the React framework.", ["Docs", "React"], ["pin", "fav"]],
  ["Development", "MDN Web Docs", "https://developer.mozilla.org/en-US/", "The reference for HTML, CSS and JavaScript.", ["Docs", "Reference"], ["fav"]],
  ["Development", "Tailwind CSS", "https://tailwindcss.com/docs", "Utility-first CSS framework documentation.", ["Docs", "CSS"]],
  ["Development", "TypeScript Handbook", "https://www.typescriptlang.org/docs/handbook/intro.html", "Language guide for TypeScript.", ["Docs", "TypeScript"]],
  ["Development", "Dexie.js", "https://dexie.org/", "Minimal wrapper for IndexedDB.", ["Docs", "Database"]],
  ["Development", "web.dev", "https://web.dev/", "Guidance on building fast, accessible websites.", ["Performance", "Reference"]],
  ["Development", "GitHub: shadcn-ui/ui", "https://github.com/shadcn-ui/ui", "Accessible components you copy into your app.", ["React", "Components"]],
  ["Development", "Josh Comeau's Blog", "https://www.joshwcomeau.com/", "Interactive articles on CSS, React and animation.", ["CSS", "Reading"], ["read"]],

  ["Industry Research", "CB Insights Research", "https://www.cbinsights.com/research/", "Market maps and reports on emerging tech.", ["Research", "Markets"]],
  ["Industry Research", "State of AI Report", "https://www.stateof.ai/", "Annual analysis of the most important developments in AI.", ["AI", "Research"], ["read", "fav"]],
  ["Industry Research", "a16z Enterprise", "https://a16z.com/enterprise/", "Essays and data on enterprise software markets.", ["Research", "SaaS"], ["read"]],
  ["Industry Research", "McKinsey Insights", "https://www.mckinsey.com/featured-insights", "Research on business, economics and technology.", ["Research", "Reports"]],
  ["Industry Research", "Our World in Data", "https://ourworldindata.org/", "Research and data on the world's largest problems.", ["Data", "Research"]],
  ["Industry Research", "Stratechery", "https://stratechery.com/", "Analysis of the strategy and business of technology.", ["Strategy", "Reading"], ["read"]],

  ["Learning & Resources", "Coursera: Machine Learning", "https://www.coursera.org/specializations/machine-learning-introduction", "Andrew Ng's foundational ML specialization.", ["AI", "Learning"]],
  ["Learning & Resources", "Harvard Business Review", "https://hbr.org/", "Management ideas and long-form business writing.", ["Management", "Reading"]],
  ["Learning & Resources", "The Missing Semester", "https://missing.csail.mit.edu/", "Shell, editors, version control and other practical tools.", ["Learning", "Tools"], ["done", "read"]],
  ["Learning & Resources", "Farnam Street", "https://fs.blog/", "Mental models and better decision-making.", ["Thinking", "Reading"], ["read"]],
  ["Learning & Resources", "Khan Academy", "https://www.khanacademy.org/", "Free courses in math, science and economics.", ["Learning"]],
];

export async function loadSampleLibrary(): Promise<number> {
  await ensureDefaults();
  const collections = await db.collections.toArray();
  const byName = new Map(collections.map((c) => [c.name, c.id]));
  const existing = new Set((await db.bookmarks.toArray()).map((b) => b.urlKey));
  const now = Date.now();

  const records: Bookmark[] = [];
  ROWS.forEach(([collection, title, url, description, tags, flags = []], i) => {
    if (existing.has(urlKey(url))) return;
    // Spread creation dates over the last ~60 days, newest first.
    const createdAt = now - Math.round(i * 1.15 * 86_400_000 + (i % 5) * 3_600_000);
    const b = buildBookmark(
      {
        url,
        title,
        description,
        tags,
        collectionId: byName.get(collection) ?? null,
        isFavorite: flags.includes("fav"),
        isPinned: flags.includes("pin"),
        inReadingList: flags.includes("read"),
        source: "sample",
        createdAt,
      },
      now - i * 1000,
    );
    if (!b) return;
    b.isRead = flags.includes("done");
    b.visitCount = flags.includes("pin") ? 12 - (i % 7) : i % 4;
    records.push(b);
  });

  await db.transaction("rw", db.bookmarks, db.tags, async () => {
    await db.bookmarks.bulkAdd(records);
    await registerTags(records.flatMap((r) => r.tags));
  });
  return records.length;
}

export async function removeSampleBookmarks(): Promise<number> {
  const sample = await db.bookmarks.filter((b) => b.source === "sample").primaryKeys();
  await db.bookmarks.bulkDelete(sample);
  return sample.length;
}
