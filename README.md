# LinkVault

Everything worth saving. One place.

A local-first bookmark library. Import your Chrome bookmarks, organise them into collections and tags, and search everything instantly. There is no backend or account, and nothing is synced: all data lives in this browser's IndexedDB.

## Run it

```bash
npm install
npm run dev            # http://localhost:3000
# or a production build
npm run build && npm start
```

## Sign-in

The app is protected by a single username and password. They're set as environment variables, never in code:

| Variable | Required | Purpose |
| --- | --- | --- |
| `AUTH_USERNAME` | yes | Your username |
| `AUTH_PASSWORD` | yes | Your password. Use a long, unique one. |
| `AUTH_SECRET` | recommended | A long random string that strengthens the session signature (`openssl rand -base64 32`) |

- **Locally:** put them in `.env.local` (see `.env.example`). That file is ignored by git.
- **When deploying** (for example on Vercel: Project → Settings → Environment Variables): add the same three variables, then redeploy.

How it works: `src/proxy.ts` checks a signed, HttpOnly session cookie on every request and sends anyone without one to `/login`. The password is checked on the server (`src/lib/auth/actions.ts`), so it never reaches the browser. Changing `AUTH_PASSWORD` or `AUTH_SECRET` signs out every device.

Because sign-in runs on the server, deploy to a host that runs Next.js, such as Vercel or Netlify, not a plain static file host.

Signing in protects access to the app. Your bookmarks are still stored in each browser's own storage, so signing in on a new device starts with an empty library until you restore a backup.

## Import your Chrome bookmarks

1. Open `chrome://bookmarks`.
2. Open the menu at the top right and choose **Export bookmarks**.
3. In LinkVault, go to **Import bookmarks** and drop the `.html` file.

You can preview the file before anything is written. Folders become nested collections, duplicates are detected and skipped, and you choose which folders or links to import. Exports from Edge, Brave, Firefox and Safari use the same format and work too.

## Back up

Data stays in the browser profile you use. Use **Backup & export** regularly:

- **JSON backup**: everything (collections, tags, notes, pins, reading list, archive). You can restore it later by merging or replacing.
- **HTML**: Netscape bookmark format that Chrome, Edge, Firefox and Safari can import.
- Single or selected collections can be exported in either format.

## Owner

The library belongs to a single user, **Dhanesh Mahto**. Change the name in `src/config/owner.ts`; it is shown on the sign-in page.

## Staying organized automatically

- **Automatic classification:** new bookmarks you save without choosing a collection are filed automatically (and tagged) using the rules below. Everything runs in the browser, with no server or AI service. Turn it off or organize your existing Unsorted links in Settings → Behavior.
- **Suggestions when saving:** LinkVault suggests a collection and tags based on where you filed links from the same site, words in the title, and a built-in map of well-known sites.
- **Sorting mode** (`/sort`): file Unsorted links, or split a broad collection, one at a time. Press `1`–`9` to file, `Space` to skip, `A` to archive and `U` to undo.
- **Save to LinkVault button:** Settings → Save from any page. Drag the button to your bookmarks bar, then click it on any website to save the page with its real title and description. You can also paste a URL anywhere in the app.
- **Tidy up card** on the dashboard: unsorted links, likely duplicates, links not opened in 6 months, and empty collections.
- **Smart collections:** saved filters that update themselves, such as "Unread articles" or "Opened this week".
- **Most used:** the dashboard dock can switch from Pinned to the links you open most.
- **Automatic daily backup** (Chrome and Edge): Backup & export → choose a folder. The last 7 backups are kept.

## Keyboard

| Action | Keys |
| --- | --- |
| Search everything | `Ctrl/⌘ K` |
| Search the current list | `/` |
| Add a bookmark | `N` |
| Save the bookmark form | `Ctrl/⌘ Enter` |
| Move between bookmarks | `↑ ↓ ← →` |
| Select, edit, favorite, pin | `X`, `E`, `F`, `P` |
| Delete | `Del` |

## Code map

```
src/
  app/                    Routes (thin server files with metadata)
  components/
    shell/                App frame, sidebar, top bar, mobile nav, theme
    views/                Page bodies: dashboard, library views, import, backup, settings
    bookmarks/            Card, row, menus, library toolbar + list, favicon
    dialogs/              Add/edit bookmark, collections, move, tags, confirm
    search/               Command palette (cmdk + Fuse.js)
    collections/          Collection icons and colors
    ui/                   Primitives on Radix (button, dialog, menu, inputs, …)
  hooks/                  useLibrary (live Dexie data), useBookmarkActions, useNow
  lib/
    db.ts                 Dexie schema + versioned migrations
    repo.ts               All writes: bookmarks, collections, tags
    url.ts                Normalisation, duplicate keys, titles, favicons
    search.ts             Fuzzy search index
    import/               Netscape HTML parser + import planner
    backup.ts, export.ts  JSON backup/restore, HTML export
    sample-data.ts        Optional sample library (removable from Settings)
  state/                  Zustand stores: UI state, persisted preferences
```

Preferences (theme, layout, sidebar state, recent searches) are stored in `localStorage`. Everything else is in IndexedDB.

Website icons come from Google's favicon service, which receives the domains you save. You can turn this off in Settings to show lettered icons instead.
