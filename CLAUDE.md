# Notes for Claude

Jessie Wang's portfolio: a hand-drawn tomato claw machine, built with React + Vite.
Jessie is a student heading into product / project management. All the art is her own
drawings (in `public/assets/`); keep the hand-drawn, not-AI-generated feel.

## How it's built
- React lays out the page. Things that move every frame are plain JS modules that React starts
  in effects and that set DOM/SVG attributes directly: `src/lib/claw.js` (claw, capsules, hover
  labels), `src/lib/tomato.js`, `src/lib/doodles.js` (shared crayon wall), `src/lib/meadow.js`
  (guest book creatures). Keep it that way for smooth animation.
- `src/components/Machine.jsx` wires the landing page together; `src/App.jsx` handles pages,
  the crayon wipe transition and keyboard.
- One font everywhere: Be Vietnam Pro. Palette lives in `src/styles.css` (`--paper`, `--ink`,
  `--tomato`, `--brick` ...). The gold capsule, jumpscare popup and its text (Arial) are intentional.
- Shared data: Supabase via `src/lib/store.js`. Visitors get anonymous accounts; tables and
  row rules in `supabase/schema.sql`. Without keys in `.env.local` the site runs local-only.
- Never put the Supabase service_role / secret key in the site. `.env.local` is git-ignored.

## Where we left off (Nov 29, 2026)
- Supabase project created, `schema.sql` run, anonymous sign-ins on, keys in `.env.local`.
- `supabase/grants.sql` has been run (Nov 29). Verified: doodles and guestbook are readable by
  the public, letters are not (as intended), and anonymous sign-in works. Grants are also folded
  into `schema.sql`; don't rerun all of `schema.sql` on this project (policies already exist).
- Next: test in the browser (guest book note from two browser windows, doodles,
  send_letter lands in the `letters` table), then put the folder on GitHub and deploy on Vercel
  with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as environment variables.
- Page copy is still sample text (About, Projects, "how i made this site"); Jessie should rewrite
  it in her own voice.

## Run
`npm install` then `npm run dev`. Add `#golden` to the URL to force the golden capsule.
