# Athletic AI

Demo dashboard for a personal trainer (Coach Mike). Next.js + Tailwind. All client data is fake and lives in the browser.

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

## Live Demo: a real text to Gavin's phone

The Live Demo page (`/live`) shows Gavin as a client with 3 sessions in. Tap "misses a couple days" and he gets flagged. Claude drafts a caring checkup from Coach Mike ("Gavin, noticed you missed a couple days. Everything alright?..."), you edit it if you like, then tap Send. It goes out as a real text through Twilio. If the text fails, it goes by email through Resend instead.

Server settings (in `.env.local`, or Vercel > Project > Settings > Environment Variables):

| Name | What it is |
| --- | --- |
| `LIVE_CLIENT_NAME` | Name shown on the page. Defaults to Gavin. |
| `LIVE_CLIENT_PHONE` | The phone that gets the text. Must be verified in your Twilio trial. |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER` | From the Twilio console. |
| `LIVE_CLIENT_EMAIL` | Backup email. On Resend's free tier this must be your Resend sign-up email. |
| `RESEND_API_KEY` | From the Resend dashboard. |
| `ANTHROPIC_API_KEY` | Optional. Without it the saved checkup text is used. |

After adding or changing any of these in Vercel, the site needs a new build to pick them up (any push to `main` triggers one). Each variable needs the Production environment checked.

On a Twilio trial account, the phone in `LIVE_CLIENT_PHONE` must be listed under Phone Numbers > Verified Caller IDs, or Twilio refuses the text (error 21608).

Safety: the phone number and email never reach the browser (the page only shows the last 4 digits). The send route only ever texts that one configured number, caps messages at 320 characters, and allows at most 15 sends an hour.

## Pages

- **Dashboard**: client roster with 4 weeks of attendance.
- **Program Builder**: pick a client, Claude drafts a 4-week program. It stays a draft until the trainer approves it. Health-related items are flagged for the trainer instead of being programmed around.
- **Client Health**: flags clients who missed 2+ sessions in a row or haven't replied in 7 days, shows monthly revenue at risk, and drafts a check-in text for the trainer to edit and approve. Approved texts go to the sent log (client texts are simulated).
- **Demo Mode**: a guided 5-step story. Sarah signs up, Claude builds her program and Mike approves it, Jump 3 Weeks makes her miss 2 sessions, Claude drafts a check-in, and she rebooks. The big counter shows at-risk revenue saved this month. Reset puts everything back for the next visitor.

Data is stored in the browser's localStorage, so changes survive a refresh. Sample data is generated relative to today's date.
