# Athletic AI

AI agents for every coach. Coaches sign up, add their real clients, log workouts, build programs with Claude, and catch clients who are slipping. Next.js + Tailwind + Supabase.

The original tradeshow demo (Coach Mike's sample studio) is still at `/demo`, open to everyone, and never touches real data.

## Accounts and data (Supabase)

- Coaches sign up with email and password. Their name and studio are saved on the account.
- Data lives in the Supabase project **athletic-ai**, in the `ai_clients`, `ai_workouts`, `ai_programs`, `ai_checkins` and `ai_messages` tables. The schema is in `supabase/migrations/`.
- Row-level security means a coach can only ever read or change their own rows.
- Only completed workouts are stored. Missed sessions are worked out from each client's training days, counted from the day the client was added.
- The Supabase URL and publishable key are built in (they are public by design). To point at another project, set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- In Supabase, Authentication > URL Configuration must list the site's address, or sign-up and password-reset emails link to the wrong place.
- "Approve and text" opens the coach's own Messages app with the check-in filled in. No Twilio needed.
- Live Claude drafts only run for signed-in coaches. Signed-out visitors and the demo get saved examples, so nobody can run up the Claude bill.

## Run it

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

## Claude API key

Program Builder and Client Health call the Claude API from the server. Create a file named `.env.local` in this folder:

```
ANTHROPIC_API_KEY=your-key-here
```

Restart `npm run dev` after adding it. `.env.local.example` lists every setting.

## Booth safety: saved examples

If Claude is slow (over 35 seconds for a program, 15 for a check-in), offline, rate limited, or no key is set, the app quietly uses a pre-written program or check-in instead, with a small note saying so. The browser has its own backup too, so the demo keeps moving even if the app server stalls. A full Demo Mode run takes under a minute even in the worst case.

For the booth, run the production build: `npm run build && npm start`.

## Optional: live sample text (Twilio)

At the end of Demo Mode, visitors can get one real sample text on their phone. It only appears when these are set in `.env.local`:

```
TWILIO_ACCOUNT_SID=AC...
TWILIO_AUTH_TOKEN=...
TWILIO_FROM_NUMBER=+15551234567
```

The visitor must tick a consent box first. The app never saves the number: it is sent to Twilio once and cleared from the form. Twilio keeps its own delivery record, which the consent text mentions.

## Pages

- **Dashboard**: client roster with 4 weeks of attendance.
- **Program Builder**: pick a client, Claude drafts a 4-week program. It stays a draft until the trainer approves it. Health-related items are flagged for the trainer instead of being programmed around.
- **Client Health**: flags clients who missed 2+ sessions in a row or haven't replied in 7 days, shows monthly revenue at risk, and drafts a check-in text for the trainer to edit and approve. Approved texts go to the sent log (client texts are simulated).
- **Demo Mode**: a guided 5-step story. Sarah signs up, Claude builds her program and Mike approves it, Jump 3 Weeks makes her miss 2 sessions, Claude drafts a check-in, and she rebooks. The big counter shows at-risk revenue saved this month. Reset puts everything back for the next visitor.

Data is stored in the browser's localStorage, so changes survive a refresh. Sample data is generated relative to today's date.
