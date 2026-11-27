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

Restart `npm run dev` after adding it. Without a key, those buttons show a clear error.

## Pages

- **Dashboard**: client roster with 4 weeks of attendance.
- **Program Builder**: pick a client, Claude drafts a 4-week program. It stays a draft until the trainer approves it. Health-related items are flagged for the trainer instead of being programmed around.
- **Client Health**: flags clients who missed 2+ sessions in a row or haven't replied in 7 days, shows monthly revenue at risk, and drafts a check-in text for the trainer to edit and approve. Approved texts go to the sent log (no real texts are sent).

Data is stored in the browser's localStorage, so changes survive a refresh. Sample data is generated relative to today's date.
