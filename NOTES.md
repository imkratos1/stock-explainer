# Why did it move?

One box. Type an Indian stock, or ask a question, and see what happened and why, with a dated source on every reason.
It explains moves. It does not give tips, price targets or predictions.

## Status, 15 Dec 2026
Built and tested here on simulated feeds that copy the real formats. NOT yet run on live data from Vercel.
First thing to do after deploying: open `/api/health`. It shows whether prices, news and filings reach the server.

## Decisions
- Small web app. No login. Dad adds it to his phone's home screen and opens it in one tap.
- One box does everything: stock names, typos, follow-ups, open questions.
- Fresh code. Nothing reused from the old project.
- Swoop's own GitHub, connected to his own Vercel. Claude is not connected to either.
- The working copy is `stock-explainer` in the user folder. Windows blocks Git from writing inside Documents, so the copy in Investing Ai is only a snapshot.
- Updates: Claude changes the files in this folder, Swoop presses Commit and Push in GitHub Desktop, Vercel updates the site. No folder uploads.

## How it stays honest
- Prices and percentages are calculated. The AI never supplies a number.
- `lib/check.ts` drops any AI line that cites nothing we fetched, uses a number we did not give it, gives advice, falls outside the period, or contradicts the direction of the move.
- Labels: Confirmed (official filing), Reported (a news report gives the reason), Likely (our reading). "Confirmed" means the event is official, not that it caused the move.
- Nothing found means "No clear reason found".
- AI order: Gemini (3 models), then Groq (2 models), then none. With none, filings and headlines still show.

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

## Setup
1. GitHub Desktop, signed in to Swoop's GitHub: add this folder, create the repository, publish it as public. It holds no secrets.
2. Vercel, signed in with the same GitHub: import `stock-explainer`, add `GEMINI_API_KEY` and `GROQ_API_KEY`, deploy. Keys go into Vercel only, never into a chat or this folder.
3. After the site works: add `.github/workflows/filings.yml` on GitHub, and the repository variable `SITE_URL` = the Vercel address. This starts saving filing history.

## Update by hand
- NIFTY 50 list in `lib/stocks.ts`: changes each March and September.
- RBI and Fed dates in `lib/filings.ts`: listed up to March 2027.
