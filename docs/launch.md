# Launch kit

Drafts for when the repository goes public. Replace the sample-data illustration with real screenshots first: people share what looks real.

## Before posting

- Make the repository public and add a 20–30 s screen recording: widget on the root search, hover a ring, open the menu bar, switch to Token Usage.
- Take screenshots at 2000×1250 for the Raycast Store (`metadata/` folder), in dark and light mode.
- For the Store: remove `"private": true`, use `{PR_MERGE_DATE}` in the changelog heading, and open a PR to `raycast/extensions`. The Store reviews every extension, which takes about a week.

## X thread

1/
I kept quitting CodexBar because it ate CPU, so I built a Raycast widget instead.

Codex, Claude and Copilot limits on the root search, fullest first, with reset times. A refresh takes 0.4 s and spends no quota.

[video]

2/
Each limit has a pace: "19% ahead of pace, runs out in 2d 1h". You see the trouble before the limit does.

3/
It also counts tokens from Claude Code and Codex logs on your Mac. 1.5 GB of logs: the first scan takes 4 s, after that 15 ms.

Last 7 days for me: [your token total], which would be [your API-price estimate] at API prices. Most of it cache reads.

4/
Seven styles, provider or accent colors, auto-scroll for narrow cards, and a menu bar item.

Credentials are only read, never renewed, and sent only to their own provider.

5/
Open source, MIT: github.com/Sergio-prog/ai-usage-widget

Thanks to @steipete for CodexBar, which showed how to read each provider.

## Show HN

**Title:** Show HN: AI Usage – Codex, Claude and Copilot limits in a Raycast widget

Raycast 2.16 added widgets to the root search, so I built one that shows how much of my AI subscriptions I've used and when each limit resets.

It reads each provider's usage endpoint with the sign-in its CLI already saved, so there's no extra login and no model call. Claude Code caches its own limits in `~/.claude.json`, so most refreshes don't touch the network at all. A refresh is about 30 ms of CPU.

Two parts took the most care:

- Pace. A weekly limit at 54% means little on its own. Compared with an even spend over the window, it says whether you'll run out and when.
- Token counts from local logs. Claude Code writes the same message to several files when sessions resume or fork. In my logs, about one record in six was a copy, so the scanner removes duplicates by message id and reads only bytes appended since the last scan.

What it doesn't do: refresh other tools' tokens, open browser cookies, or show a number it couldn't read. A signed-out or rate-limited provider says so.

Repo: https://github.com/Sergio-prog/ai-usage-widget

## Reddit (r/raycastapp, r/ClaudeAI, r/codex)

**Title:** I made a Raycast widget for Claude, Codex and Copilot limits, with a pace estimate and daily token counts

Rings for the 5-hour and weekly limits, fullest first, reset times on hover, and a menu bar item. It also charts the tokens Claude Code and Codex use each day, from logs already on your Mac.

It's light: no CLI and no model calls, and a hidden widget refreshes once an hour. Free and MIT: https://github.com/Sergio-prog/ai-usage-widget

Feedback welcome, especially on providers people want next.

## Hooks that tend to travel

- The pace line ("runs out in 2d 1h") as a screenshot, cropped tight.
- Your 30-day token total and what it would cost at API prices, next to what you pay for the subscription. People share their own number.
- Before and after CPU numbers against CodexBar's CLI.
