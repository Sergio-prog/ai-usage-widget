# Changelog

## 0.4.1 - 2026-12-21

- Show the time until reset without `~`, as `6d 20h` when it fits and `6d` when not.
- Put everything in the AI Usage and Token Usage detail panes in one scrolling view.
- Draw gridlines at round values, label every day and thin the limit bars.
- Replace the overview with one built from the extension's own output, and add the interactive chart.

## 0.4.0 - 2026-12-21

- Add Antigravity (Gemini), read with `agy usage --json`.
- Add 5-hour only and weekly only limits, and short captions such as `wk ~6d` or `wk lasts`.
- Estimate pace the way CodexBar does, with a setting to turn it off.
- Chart daily cost and tokens in AI Usage and Token Usage, and open an interactive chart in the browser.
- Add the Weekly · 5-Hour menu bar text and a menu bar provider choice.
- Show only the icon in the compact style, fix black menu bar colors and replace the extension icon.

## 0.3.0 - 2026-12-18

- Add the menu bar item with today's tokens, the Token Usage command and the AI Tokens chart widget.
- Add GitHub Copilot, read with the GitHub CLI sign-in.
- Add the Activity Rings and Provider Tiles styles, color schemes and auto-scroll.
- Show each limit's pace and when it would run out at the current rate.
- Estimate what the tokens would cost at API prices.
- Leave cache reads out of the token chart unless asked, and scan logs with a third of the memory.

## 0.2.0 - 2026-12-14

- Draw limits as rings by default, with dials, bars, list and compact styles to choose from.
- Choose used or left percentages, and all limits or only the fullest.
- Use about a third of the CPU per refresh, and run hourly instead of every 15 minutes while hidden.

## 0.1.0 - 2026-12-14

- Add the AI Usage widget and command for Codex, Claude and OpenCode Go.
