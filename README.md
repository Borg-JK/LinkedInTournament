# LinkedIn Tournament

Next.js app for tracking LinkedIn daily-puzzle scores against friends, with
multi-tournament support (custom games/scoring/eligibility per tournament),
email-link sign-in, and a personal history/trends view. Firebase
(Auth + Firestore) on the backend, deployed on Vercel.

`Borg-JK/LinkedInCompetition` holds a frozen snapshot of the original
single-file static dashboard this app replaced — nothing further is ever
built there.

## Local development

```bash
npm install
cp .env.example .env.local   # fill in Firebase web app config
npm run dev
```

Firestore security rules live in `firestore.rules`; deploy them with:

```bash
firebase deploy --only firestore:rules --project linkedintournam
```

## The OG Tournament

The original site's history (from 1 January 2026, the `*_data.json` files
`parse_chat.py` makes from the WhatsApp exports) lives in the app as a private archive: the **OG
Tournament** tab, shown with the same Standings / Hall of Fame / Battle /
Scoring views as a live tournament. Only its owner and the people the owner
lets in see the tab or can read the data — see `lib/og.js` and the
`match /og/{docId}` block in `firestore.rules`.

- The account with the username `borg` claims it on its first visit to `/og`.
- The owner loads the data from the page itself: pick the five
  `*_data.json` files (they're turned into one compact JSON string in
  `og/archive`). Loading all five again replaces it; picking only some
  (say `queens_data.json` after a newer chat export) updates just those games.
- To add a newer WhatsApp export: put it in that game's `.txt` file (the
  `.txt` files are gitignored), run `parse_chat.py`, then load the new
  `*_data.json` in the OG tab. Games can end on different days; each game's
  50% attendance is counted up to its own last posted time.
- "Who can see this" (owner only) lets people in by username, or takes them off.

## Legacy data

The original site's history (Jan–May 2026, scraped from WhatsApp chat
exports) can be migrated into Firestore as a one-time "Legacy Tournament"
via `scripts/migrate-legacy-data.js` — see the usage notes at the top of
that file. `parse_chat.py` / `whatsapp_scraper.py` are kept around only as
the source of that legacy data and as a reference for the real-world
variety of LinkedIn share-text formats; they're not part of the deployed
app.
