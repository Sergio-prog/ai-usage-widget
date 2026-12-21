# AI Usage

[![CI](https://github.com/Sergio-prog/ai-usage-widget/actions/workflows/ci.yml/badge.svg)](https://github.com/Sergio-prog/ai-usage-widget/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Raycast widgets and a menu bar item that show how much of your Codex, Claude, Copilot, Antigravity and OpenCode Go subscriptions you have used, when the limits reset, and how many tokens you spend each day.

![Rings, compact and activity rings widgets, the AI Usage command and the menu bar](docs/overview.png)

<sub>Sample data. The rings, bars, charts and text are the extension's own output; the Raycast windows around them are drawn.</sub>

- The most consumed subscription comes first, with its 5-hour and weekly limits and the time until each resets.
- Each limit can show a pace, worked out the way CodexBar does: how far you are from an even spend and whether the limit lasts until it resets.
- **AI Tokens** charts the tokens Claude Code and Codex used each day, read from their logs on your Mac.
- Old readings, failed refreshes and expired sign-ins are marked. The widget never guesses a number.
- It's light: a refresh takes about 0.4 seconds and spends no quota. Only Antigravity, off by default, starts a CLI.

## Install

You need [Bun](https://bun.sh) and Raycast 2.16 or later on macOS.

```sh
git clone https://github.com/Sergio-prog/ai-usage-widget.git
cd ai-usage-widget
bun install --frozen-lockfile
bun run dev
```

Stop it with Control-C once the build finishes. In Raycast, run **Manage Widgets** and add **AI Usage** or **AI Tokens**. Run **AI Usage in Menu Bar** once to pin it to the menu bar. To update later, pull and run `bun run install-local`.

## Use

Hover a limit for its exact reset time and pace. **Configure Widget** (⌘,) changes that widget's style and limits; **Providers and Colors** (⌘⇧,) opens the extension settings. Other actions refresh, open the provider's usage page or open the **AI Usage** command.

**AI Usage** shows every limit as a bar with a pace marker, then a chart of that provider's daily cost or tokens and its input, output, cache and cache hit rate, all in one scrolling pane.

**Token Usage** charts tokens by provider and model for today, 7 or 30 days, with what they would cost at API prices. Enter opens an interactive chart in your browser: a local HTML file with hover values, provider and token type toggles, and a model table.

![The interactive chart](docs/chart.png)

Both commands count what Claude Code and Codex log on this Mac, so use on claude.ai or chatgpt.com isn't included.

A per-model limit, such as Claude's weekly Fable limit, joins the widget at 75% used.

## Settings

| Setting | Options |
| --- | --- |
| Style | Rings, Dials, Activity Rings, Bars, List, Provider Tiles, Compact |
| Limits | 5-hour and weekly, 5-hour only, weekly only, or only the fullest one |
| Under Each Limit | Time until reset (`wk 6d 20h`, shortened to `wk 6d` when it wouldn't fit), pace (`wk lasts`, `5h out ~2h`) or nothing |
| Auto-Scroll | Off, or move the next limit into view every 5, 10 or 30 seconds |
| Colors | Usage level (green, orange at 75%, red at 90%), provider, an accent color or monochrome. All but usage level still turn red at 90% |
| Percentages | Used or left |
| Pace | On. Off hides every pace estimate |
| Providers | Codex and Claude are on; Copilot, Antigravity and OpenCode Go are off |
| Ask Anthropic when the saved limits are old | On. Turn it off to never read the Keychain |
| Refresh | Every 10 minutes. Also 20 or 30 minutes, or hourly |
| Menu Bar Text | The fullest limit, weekly · 5-hour, the fullest of each provider, or the icon only |
| Menu Bar Provider | The most used one, or a provider you pick |
| Chart | Cost at API prices, tokens, tokens by type or none, plus which token details to list |
| Estimate API prices | On. Downloads LiteLLM's public price list about once a week |
| Count cache reads | Off, so the AI Tokens chart follows fresh input and output rather than cache hits |

Style, Limits, Under Each Limit, Auto-Scroll and Count cache reads are in each widget's settings, Menu Bar Text and Provider in the menu bar command's, Chart in the AI Usage command's, the rest in the extension's.

Rings and dials show two limits on a third-width card and four from two-thirds width. Narrower cards page through the rest. Activity Rings stacks its rings only from two-thirds width; a third-width card shows one ring at a time.

## Providers and privacy

| Provider | Where the limits come from |
| --- | --- |
| Codex | `chatgpt.com`, with the sign-in in `~/.codex/auth.json` |
| Claude | The limits Claude Code saves in `~/.claude.json`. If they are older than the refresh interval, or you refresh by hand, `api.anthropic.com` with Claude Code's Keychain sign-in |
| Copilot | `api.github.com`, with the GitHub CLI sign-in (`gh auth login`) |
| Antigravity | The Antigravity CLI's `agy usage --json`, which reports the quota without spending it |
| OpenCode Go | `opencode.ai`, with the key in `~/.local/share/opencode/auth.json` |
| Token counts | Claude Code's logs in `~/.claude/projects` and Codex's in `~/.codex/sessions`. Nothing is sent anywhere |
| API prices | [LiteLLM's price list](https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json), downloaded about once a week, daily while a model you use has no price. Models without a price are left out and the total is marked with `+` |

Credentials are only read, sent only to their own provider, and never stored, logged or renewed. When a sign-in expires, run that provider's CLI once.

Claude's and the GitHub CLI's sign-ins are read with `/usr/bin/security`, the tool each saves them with, so macOS normally doesn't prompt. If the read fails, the widget waits six hours before trying again.

The providers don't document these endpoints and can change them.

## How it stays light

Limits are checked and logs rescanned once per refresh interval, 10 minutes by default, and all commands and widgets share the results. The menu bar wakes every 10 minutes and exits at once when nothing is due. While Claude Code and Codex write no logs, it asks their providers only every 30 minutes, so use on the web or another device can show up that much later; opening the menu, a widget or a command checks at the normal interval. Widgets run only while they are on screen. A reading is marked old after three missed refreshes, and at least 45 minutes. Errors back off from the interval to an hour, and `Retry-After` is respected even for a manual refresh.

It reads providers directly rather than through the CodexBar CLI, which starts a whole Claude Code session to get Claude's limits. Measured on 14 December 2026 with CodexBar 0.60.3:

| Read | Time | CPU | Peak memory |
| --- | --- | --- | --- |
| This extension, Codex and Claude | 0.4 s | 0.07 s | 64 MB, of which 47 MB is Node |
| CodexBar CLI, Claude (`cli`) | 16.9 s | 1.5 s | 252 MB |
| CodexBar CLI, Codex (`cli`) | 3.7 s | 1.2 s | 124 MB |
| CodexBar CLI, Codex (`oauth`) | 1.3 s | 0.06 s | 27 MB |

These are single runs. Its other Claude sources weren't measured because they can trigger Keychain prompts.

Token counts are read incrementally. The first scan of 1.5 GB of logs took 4 s, 1.4 s of CPU and 93 MB of memory; later scans read only the new lines and take about 15 ms. Messages that appear in several logs are counted once. The index keeps 31 days and is about 1 MB, rewritten only when a log changed. Folders that haven't changed aren't listed again, and when no log changed the index isn't opened at all. Between scans the commands read a summary of about 10 KB.

Raycast starts a new worker for every background run, so even an empty command costs 45 to 65 ms of CPU. Median CPU per menu bar run and peak JavaScript memory, measured on 21 December 2026 with a month of logs and a local stand-in for the providers:

| Run | 0.4.1 | Now |
| --- | --- | --- |
| Nothing new | 172 ms, 19 MB | 51 ms, 11 MB |
| Limits checked | 178 ms, 19 MB | 90 ms, 13 MB |
| Limits checked and new logs read | 178 ms | 122 ms |
| Price list downloaded | 43 MB | 21 MB |

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Credits

[CodexBar](https://github.com/steipete/CodexBar) by Peter Steinberger showed how to read each provider and supplied the provider icons ([notices](THIRD_PARTY_NOTICES.txt)). The logos belong to their owners. This project isn't affiliated with Raycast, OpenAI, Anthropic, GitHub, Google or OpenCode.

[MIT](LICENSE)
