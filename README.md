# jessie_wang · claw machine portfolio

A hand-drawn tomato claw machine. Pick a capsule and the claw grabs the page for you.
Built with React + Vite. Shared doodles, guest book notes and letters use Supabase (free).

## Run it on your computer

```bash
npm install
npm run dev
```

Open http://localhost:5173. Without Supabase keys everything still works, but doodles and
guest book creatures only stay on your own screen.

Add `#golden` to the address (http://localhost:5173/#golden) to force the golden capsule.

## Turn on shared doodles, guest book and letters (Supabase)

1. Make a free account at https://supabase.com and create a new project.
2. **SQL Editor > New query**: paste everything from `supabase/schema.sql` and press **Run**.
3. **Authentication > Sign In / Providers**: turn on **Allow anonymous sign-ins**.
   Every visitor quietly gets a guest account, so they can only ever change their own things.
4. **Project Settings > API**: copy the **Project URL** and the **anon public** key.
5. In this folder, copy `.env.example` to a new file called `.env.local` and paste both values in.
6. Restart `npm run dev`.

Moderating:
- **Guest book:** Table Editor > `guestbook`, delete a row and that creature disappears for everyone.
- **Letters:** Table Editor > `letters`. Only you can read them there.
- **Doodle wall:** Table Editor > `doodles`, delete a row to wipe that visitor's drawings.

## Put it online (Vercel)

1. Put this folder on GitHub (GitHub Desktop is the easiest way).
2. On https://vercel.com, **Add New > Project**, pick the repo. Vercel detects Vite on its own.
3. Under **Environment Variables**, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (same values as `.env.local`).
4. Deploy. You'll get a link you can put on your resume, and you can attach your own domain later.

## Where things live

| What | File |
| --- | --- |
| Pages in the machine (labels, capsule colors, titles) | `src/data/sections.js` |
| Things the tomato says | `src/data/tomatoLines.js` |
| Page content | `src/pages/About.jsx`, `Projects.jsx`, `Letters.jsx`, `Making.jsx` |
| Guest book page | `src/pages/Guestbook.jsx` |
| Blocked words | `src/lib/wordFilter.js` |
| Claw, capsules, labels | `src/lib/claw.js` |
| Tomato face + speech bubble | `src/lib/tomato.js` |
| Crayon doodle wall (+ 20-stroke confetti) | `src/lib/doodles.js` |
| Walking creatures, hearts and arguments | `src/lib/meadow.js` |
| Colors, fonts, layout | `src/styles.css` |
| Your drawings | `public/assets/` |

## Easter eggs

- Hover the tomato's face for the grumpy face; click the tomato and it talks back (poke it 6 times fast).
- Click the little door on the machine's front: "+1 credit" and a hidden "how i made this site" page.
- About 1 visit in 20 a golden capsule appears. Grab it.
- Every 20 strokes on the shared wall, confetti.
- Guest book creatures that bump into each other fall in love or argue.
