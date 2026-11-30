# Still 2

A gratitude app. Andrew is the owner and first user. This repo is the "test drive" build: an installable web app (PWA) served by GitHub Pages at https://wikedlyangelic-alt.github.io/Still-2/. The long-term plan is a native Expo + Supabase build; the design and the data model here carry over to it.

The first app lives in a separate repo (wikedlyangelic-alt/Still) and must keep working. Never change its tables or behaviour from here.

## How it is built

- No build step. Plain `index.html`, `app.css`, `app.js`, `icons.js`, `sw.js`, `manifest.webmanifest`.
- `vendor/supabase.js` is the UMD build of `@supabase/supabase-js` 2.119.2, checked in so the app works offline.
- `icons.js` holds Material Symbols (Rounded, filled) as inline SVG paths, so icons never depend on a network font.
- `eclipse.js` draws the eclipse as two SVGs (`STILL_ECLIPSE.small()` for the corner, `.big()` for the open eclipse). Warm light only: the big corona is fine filaments and a few softened streamers that fade outward through one radial gradient, plus a tight inner glow; strands flicker gently with CSS (`.fl`). The sun, its rays and the thin red edge sit in `.e-rot` groups that `frame()` turns.
- `supabase/functions/push/index.ts` is the source of the `push` Edge Function (reminders). It is deployed with the Supabase tools, not by GitHub Pages; redeploy it after changing it (verify_jwt off, because it checks its own secret or the person's sign-in).
- `badge-96.png` is the small white eclipse Android shows in the status bar for a reminder.
- Fonts: Newsreader (headings, entries) and Roboto Flex (everything else) from Google Fonts, cached by the service worker.
- **Every deploy: bump the version in three places together**: `VERSION` in `app.js`, `CACHE` and `V` in `sw.js`, and the `?v=` on every script and style in `index.html`. The version shows at the bottom of Settings. The service worker always revalidates with the network (`cache: 'no-cache'`), and the versioned URLs mean a phone can never run a new page with old code (GitHub Pages lets browsers keep files for 10 minutes).

## Screens and navigation

- Write (home), Gratitude, Master your Mind, Reflections, Meditate, Affirmations (coming next), Patterns, and Settings.
- Navigation is the eclipse: a small eclipse sits in the bottom-right corner of every screen. Tapping it clears the screen and grows it into the middle with seven "moon" circles around it (evenly spaced, Write at the top; `ANGLES` comes from `PAGES`). Tapping the eclipse again returns to the screen you were on. Tapping a moon zooms into that screen. Settings is not a moon: it is the gear in the top-right corner of the open eclipse. The streak sits in the top-left corner of the open eclipse (see Streak).
- The bright point on the eclipse's rim is the sun. Moons near it are lit in warm light; far ones fall into shadow (see `light()` in `app.js`). The eclipse button is 300px, scaled to 64px in the corner; it ignores taps except on `.ecl-hit`, which shrinks to the disc when open so the moons stay tappable.
- Gratitude and Master your Mind use the star line: a light travels down the line as you scroll and lights the stars it passes (`Timeline` in `app.js`). When the screen opens the light sits on the first entry's star (only that one is lit); over the first stretch of scrolling (up to 240px) it glides down to its resting place 42% down the screen. A list too short to scroll is lit all the way. Days are separated by a medallion with the date. Long days show 6 entries, then "Show N more".
- The phone's back gesture (the `layers` stack, one browser-history step per layer): closes sheets and the voice blob, ends a meditation, and on the open eclipse returns to the screen you were on. Moving between screens adds no steps. Under every layer sits one guard step (`exitGuard`), added on the first tap or key (Chrome skips history steps added before the page has been touched). Back with nothing open uses up the guard and shows "Leave Still?" (`sheet-exit`): a second back closes the app, and Stay (or tapping outside) puts the guard back. Android never lets a web app close itself from code, so there is no Leave button.
- Reflections (the moon's id is still `review`): two tabs. Tonight shows the day's balance (two numbers and a split bar: choosing the future = gratitude + thinking of others, repeating the past = angry, afraid, selfish, resentful), then the day's entries oldest first (before 4 a.m. it is still the day before). Tap to pick some, then one question each, by kind (`RQ`): gratitude "Why did this make you grateful?", resentful "In the future, how would you handle this differently?", and so on. Skip or Next; the back arrow goes to the previous one. Starting closes the day (`closeDay` saves a review with the day's counts; closing again refreshes it), and finishing refreshes it again. Log lists every closed night, newest first, with its balance and each answer under a copy of the entry it was about. Answers are not shown in Gratitude or Master your Mind. Leaving mid-review keeps your place and drafts.
- Streak (`streakInfo`, `paintStreak`, painted each time the eclipse opens): days in a row with at least one gratitude. One rest day in any seven keeps it alive without adding to the count; a second missed day inside those seven ends it. Today counts once it has a gratitude; until then the streak stands on yesterday and today's star is a dashed ring. The week shows as seven stars (lit, rest ring, missed dot, today), and today's star gets a ring once the day is closed in Reflections. From 6 p.m. to 4 a.m., if the day has entries and isn't closed, a "Close today in Reflections" button sits at the bottom of the open eclipse.
- The balance moved out of Master your Mind into Reflections.
- Settings (gear on the open eclipse): Account (opens the sign-in sheet), Reminders (opens the reminders sheet), "Keep it on this phone only", Save a copy, Restore from a copy, Delete my journal from the cloud (only while phone-only is on and signed in, behind a confirm sheet), Customize (Plus, coming soon), demo mode and the version. The bell and cloud that used to sit on Write live here now.
- Write is centred, with a live clock (seconds) under the date. Under it, an up-and-down kind wheel: Gratitude, then the five Master your Mind kinds. When it stops, the middle one locks in: the question, placeholder, Save button, caret and voice blob take that kind's colour, and Save goes to `moments` or `mind_entries`. It starts on Gratitude each time the app opens. The mic opens a full-screen moving blob with the words appearing underneath (`drawBlob`); tap the blob to pause or keep talking. Entries in the lists show their time to the second.
- Hold an entry in Gratitude or Master your Mind (about half a second) to open a small see-through glass editing bubble that floats up from the entry (kept in the top third so the keyboard never covers it): change the text (and, for Master your Mind, the kind with a small up-and-down selector in its top-right corner; tap it for the next kind), Save or Delete, both with Undo. Tap outside or use back to close. Enter on a focused entry opens it too.
- Gratitude and Master your Mind stars zigzag left and right of the line (`zigX`, stable per entry id); the line is an SVG path and the light runs along it.
- Meditate: a lavender moon (SVG with a turbulence surface texture, a soft shadow line and faint earthshine) that fills from a thin crescent to full over the session, inside a ring of 60 marks that light up as time passes while a small gold sun walks round (`paintMoon`). Under it, an up-and-down minute wheel (1–60, then 75, 90, 120; the countdown replaces it during a session), sounds (Silence, Deep hum, Soft rain, Ocean waves, Night wind) and end bells (Singing bowl, Temple bell, Soft chimes, Deep gong, No bell), all made with WebAudio so they work offline, plus a volume slider. Begin fades everything except the circle and countdown; the settings come back when it ends.
- Every save, edit and delete shows a toast with Undo. Entries are always found by id (`findEntry`), because a sync can swap the object; removal sets `deleted_at` so it syncs.

## Data

- Local first. The phone's working copy is `localStorage['still2-data-v1']` = `{ moments: [], mind: [], reflections: [], reviews: [] }`. Each item has a uuid made on the phone, `at`, `updated_at` (newest edit wins) and `synced`.
- On first run it imports anything in the first app's local store (`still-data-v1`, same origin).
- Supabase project `still` (ref `icovzdxbbvbdbhcvdbrv`, ca-central-1). The publishable key in `app.js` is safe to be public.
  - `public.moments`: gratitude moments, shared with the first app. Columns: id, user_id, text, at, source ('voice' | 'typed'), updated_at, deleted_at, server_updated_at.
  - `public.mind_entries`: Master your Mind entries, Still 2 only. Columns: id, user_id, kind ('others' | 'angry' | 'afraid' | 'selfish' | 'resentful'), text, at, updated_at, deleted_at, server_updated_at.
  - `public.reviews`: one per closed night, Still 2 only. Columns: id, user_id, day, future, past, counts (jsonb per kind), at, updated_at, deleted_at, server_updated_at. The app uses the newest one for a day.
  - `public.reflections`: Reflections answers, Still 2 only. Columns: id, user_id, review_id, entry_id (a moment or mind entry, no foreign key), entry_kind, entry_text (a copy of the entry when you reflected), day, question, text, at, updated_at, deleted_at, server_updated_at. Migrations in `supabase/migrations/20261130160000_create_reflections.sql` and `20261130170000_create_reviews.sql`.
  - Row-level security on all of them: people only ever see, change and delete their own rows.
  - `server_updated_at` is set by the `touch_server_updated_at()` trigger and is the pull cursor.
  - `public.push_subscriptions` (endpoint, user_id, p256dh, auth, user_agent, last_ok_at) and `public.reminder_settings`: see Reminders. Helper functions that the app must not call live in the `still_private` schema.
- Sync: push every unsynced row (upsert on id), then pull everything with `server_updated_at >=` the cursor for each table (`TABLE_NAMES`). Runs after a save, on sign-in, when the connection comes back and when the app comes to the front.
- Phone-only mode (`still2-local-only` = '1', the `LOCAL` flag): nothing syncs (`syncNow` and `syncSoon` return early), but sign-in still works so reminders keep coming. Turning it off marks every row unsynced and clears the cursors, so the next sync sends everything and fetches everything. "Delete my journal from the cloud" hard-deletes the person's rows in reflections, reviews, mind_entries and moments (their own delete policies), then marks everything here unsynced. While phone-only is on, the server can't see entries, so the "wrote something in the last 20 minutes" reminder skip doesn't apply.
- Save a copy downloads `still-journal-YYYY-MM-DD.json` = `{ app: 'Still', format: 1, exported_at, moments, mind, reviews, reflections }` (no `synced` flags). Restore merges a file in by id: adds what is missing, takes the newer copy of anything edited in both, never removes anything, and checks every field. Both are off in demo mode. This is the safety net for phone-only mode: browser storage is lost if the app's data is cleared or it is uninstalled, which is why a native build (real on-device storage) has to come before the store.
- Sign-in: a 6-digit code by email (`signInWithOtp`, then `verifyOtp`; it signs in by itself once 6 digits are typed). The emails go through custom SMTP (Andrew's Gmail) with templates that show `{{ .Token }}`, so anyone can sign in, not only the Supabase team. The old email link (tokens in the URL hash) still works if an email has one. The auth storage key is `still-auth`, the same as the first app, so a sign-in on one carries over to the other on this origin.

## Reminders

- The Reminders row in Settings (its line says On and when the next one is, or Off) opens the Reminders sheet: a switch ("Remind me to pause"), the times (tap one to change it with the phone's time picker, x to remove, "Add a time"), and "Send me a test". Defaults when first turned on: 9:00 a.m., 1:00 p.m., 8:30 p.m. Up to 12 times. Reminders need sign-in.
- How it works: the phone signs up for Web Push with the VAPID public key in `app.js` and saves its address with `save_push_subscription()`. The times live in `public.reminder_settings` (one row per person: enabled, times, tz, next_at). A trigger works out `next_at` from the times and the phone's time zone (handles daylight saving). The pg_cron job `still-reminders` runs every minute; when someone is due it calls the `push` function, which claims due rows (`still_private.claim_due_reminders()`), sends the notification and removes phones that are gone (404/410).
- It stays quiet if the reminder is more than 30 minutes late, or if the person wrote something in the 20 minutes before it.
- The message depends on the time of day where the person is (morning, day, evening prompts in the function). Tapping it opens Write (`?from=reminder`, or a `still-reminder` message to an open app).
- Every time the app opens signed in with reminders on, it re-saves the phone's push address and follows the phone's time zone. Signing out removes this phone's push address first.
- Secrets live in Supabase Vault and never leave Supabase: `still_push_secret` (the job proves itself to the function with it), `still_vapid_private` and `still_vapid_public` (made by the function's `setup` mode). The function's `selftest` mode checks the encryption without sending anything.
- The security advisor warns that signed-in people can run `save_push_subscription()`. That is on purpose: it is how a phone saves its own address, and it only ever writes the caller's own row and only accepts real push-service addresses.

## Demo mode (Andrew only)

- For showing Still to people: two weeks of sample gratitude and Master your Mind entries, made fresh each time it is turned on (`makeDemo()`), ending at the current moment so today always has entries. Good wins most days, not all.
- The switch sits near the bottom of Settings, hidden until the version line is tapped 7 times within 3 seconds, and only on Andrew's account (`DEMO_OWNER`). Once unlocked it stays visible on that phone. While demo mode is on, the switch shows for anyone, so it can always be turned off.
- While it is on, the app reads and writes a separate store (`still2-demo-data`), nothing syncs (`syncNow` and `syncSoon` return early), and the real journal (`still2-data-v1`) is untouched. Turning it off deletes the sample store, reloads the real journal and syncs. A small gold dot after the clock on Write is the only sign it is on.

## Balance (Reflections)

Choosing the future = the day's gratitude moments + "Thinking of others". Repeating the past = angry + afraid + selfish + resentful. The goal is for the future to win the day. It is saved with each closed night (`reviews`).

## Rules

- No sample or placeholder data in the app, except demo mode, which keeps its own store and never syncs. Empty states explain what will appear.
- Keep colours to the night palette: background #100E1B / #0B0A13, lavender #C8BBFF, gold #EEC56C for gratitude. The eclipse's light is warm white and gold, never purple. Emotion colours only in Master your Mind: others #7DDBA8, angry #FF8A7A, afraid #8AB6FF, selfish #FFB15C, resentful #E89BEF.
- Touch targets at least 48px. Respect reduced motion.
- Escape user text before putting it in HTML (`esc()`).
- Test at phone size (390×844) in a headless browser before pushing; there should be no console errors.
- Test every database change as a signed-in person, not as the admin: in a `do` block, `set_config('request.jwt.claims', ...)` and `set local role authenticated`, then end with `raise exception` so nothing is kept. Triggers run as the signed-in person, so they must not call anything in `still_private` (that schema is closed to them).

## Not built yet

Affirmations recorded in your own voice, the Patterns counsellor (AI), the guided journey, a first-time intro (including how the eclipse works), AI prompts in Reflections, the share sticker, Customize (Plus) and payments, and weights on entries.
