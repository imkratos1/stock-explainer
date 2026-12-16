# Market Radar (was "Why did it move?")

Shows what is happening, which Indian shares it may move, and why prices moved. Three screens: Radar, My stocks, Ask.
It gives both sides and never says buy, sell or hold. Live at https://stock-explainer-sage.vercel.app.

## How Radar works
- `lib/drivers.ts` is the rulebook: for each kind of event, who gains, who loses and why. It is hand-written. The AI may say which rule an event matches, but cannot change who gains or loses.
- `lib/radar.ts` scans about 20 news searches, groups them into events, measures how far each industry has already moved, and rates the signal by number of outlets and whether it has happened.
- An AI reading is kept only if the headlines show that event going that way. Oil, gold and rupee readings are also checked against the actual price.
- Every strong or medium call is scored after five trading days against the NIFTY 50, from the first close after the call. Moves under 0.5% count as no clear move.
- `scripts/save-filings.mjs` (GitHub job, about every half hour) calls `/api/scan`, which scans and sends alerts. Vercel also calls it once after the market closes. GitHub's schedule can run late.

## Private storage
Vercel Blob store `stock-explainer-blob` (free, stops rather than charges): `radar-2.json`, `phones.json` (alert addresses and company names only), `push-keys.json` (made by the server).
Share counts and buying prices stay in the browser and are never sent, unless someone types them into a question.

## Status, 15 Dec 2026
Live at https://stock-explainer-sage.vercel.app. Open `/api/health` to see whether prices, news, filings and each AI model answer.

## Decisions
- Small web app. No login. Dad adds it to his phone's home screen and opens it in one tap.
- One box does everything: stock names, typos, follow-ups, open questions.
- Fresh code. Nothing reused from the old project.
- Swoop's own GitHub, connected to his own Vercel. Claude is not connected to either.
- The working copy is `stock-explainer` in the user folder. Windows blocks Git from writing inside Documents, so the copy in Investing Ai is only a snapshot.
- Updates: Claude changes the files in this folder, Swoop presses Commit and Push in GitHub Desktop, Vercel updates the site. No folder uploads.

## How it stays honest
- Prices and percentages are calculated. The AI never supplies a number.
- A reason is shown only if a headline it cites gives that reason itself. If the AI's sentence adds anything, the headline is shown instead (`proven` in `lib/check.ts`).
- `lib/check.ts` drops any AI line that cites nothing we fetched, uses a number we did not give it, gives advice, falls outside the period, or contradicts the direction of the move.
- Labels: Confirmed (official filing), Reported (a news report gives the reason), Likely (our reading). "Confirmed" means the event is official, not that it caused the move.
- Nothing found means "No clear reason found".
- AI order: Gemini and Groq if their keys are set, then none. With none, headlines that state a reason still show.

## Sources and limits
| What | From | Limit |
|---|---|---|
| Prices, indices, accounts | Yahoo Finance, unofficial | Delayed; for personal use; can refuse when busy |
| Filings, board meetings, ex-dates | RSS feeds NSE publishes for subscribers | Each feed holds one day, so a GitHub job saves them to the `data` branch. History starts when the app goes live |
| News | Google News RSS, then GDELT | Headlines and links only; Google publishes no terms for this feed |
| Shareholding, bulk and block deals | Links to NSE's own pages | Not copied: NSE does not allow it |
| Gainers and losers | NIFTY 50 companies only | Not the whole market |

NSE's site terms ask for written permission to display its content. Keep this site unlisted and for family use.
A public version for professionals needs a licensed data supplier.

## Setup (done 16 Dec 2026)
- GitHub repo `imkratos1/stock-explainer`, connected to Vercel (Hobby). A push to `main` updates the site.
- `.github/workflows/filings.yml` saves filings to the `data` branch every half hour on weekdays.
- `GROQ_API_KEY` is set in Vercel's settings. `GEMINI_API_KEY` is optional, as a second free AI.

## Update by hand
- NIFTY 50 list in `lib/stocks.ts`: changes each March and September.
- RBI and Fed dates in `lib/filings.ts`: listed up to March 2027.
