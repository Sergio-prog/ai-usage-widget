# AI Usage

[![CI](https://github.com/Sergio-prog/ai-usage-widget/actions/workflows/ci.yml/badge.svg)](https://github.com/Sergio-prog/ai-usage-widget/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A Raycast widget that shows how much of your Codex, Claude and OpenCode Go subscriptions you have used, and when the limits reset.

![The five widget styles: rings, dials, bars, list and compact](docs/styles.png)

<sub>Illustration with sample data.</sub>

- The most consumed subscription comes first, with its 5-hour and weekly limits and the time until each resets.
- Green turns orange at 75% used and red at 90%.
- Old readings, failed refreshes and expired sign-ins are marked. The widget never guesses a number.
- It's light: a refresh takes about 0.4 seconds, starts no CLI and spends no quota.

## Install

You need [Bun](https://bun.sh) and Raycast 2.16 or later on macOS.

```sh
git clone https://github.com/Sergio-prog/ai-usage-widget.git
cd ai-usage-widget
bun install --frozen-lockfile
bun run dev
```

Stop it with Control-C once the build finishes. In Raycast, run **Manage Widgets** and add **AI Usage**. To update later, pull and run `bun run install-local`.

## Use

Hover a limit for its exact reset time. The widget's actions refresh it, copy the limits, open the provider's usage page or open the **AI Usage** command, which lists every limit.

A per-model limit, such as Claude's weekly Fable limit, joins the widget at 75% used.

## Settings

| Setting | Options |
| --- | --- |
| Style | Rings, Dials, Bars, List, Compact |
| Limits | 5-hour and weekly, or only the fullest one |
| Percentages | Used or left |
| Providers | Codex and Claude are on, OpenCode Go is off |
| Ask Anthropic when the saved limits are old | On. Turn it off to never read the Keychain |

Style and Limits are in the widget's settings, the rest in the extension's.

Rings and dials show two limits on a third-width card and four from two-thirds width. Narrower cards page through the rest.

## Providers and privacy

| Provider | Where the limits come from |
| --- | --- |
| Codex | `chatgpt.com`, with the sign-in in `~/.codex/auth.json` |
| Claude | The limits Claude Code saves in `~/.claude.json`. If they are over 5 minutes old, or you refresh by hand, `api.anthropic.com` with Claude Code's Keychain sign-in |
| OpenCode Go | `opencode.ai`, with the key in `~/.local/share/opencode/auth.json` |

Credentials are only read, sent only to their own provider, and never stored, logged or renewed. When a sign-in expires, run that provider's CLI once.

Claude's sign-in is read with `/usr/bin/security`, the tool Claude Code saves it with, so macOS normally doesn't prompt. If the read fails, the widget waits six hours before trying again.

The providers don't document these endpoints and can change them.

## How it stays light

Results are cached for 5 minutes, and a hidden widget refreshes once an hour. Errors back off from 5 minutes to an hour, and `Retry-After` is respected even for a manual refresh.

It reads providers directly rather than through the CodexBar CLI, which starts a whole Claude Code session to get Claude's limits. Measured on 14 December 2026 with CodexBar 0.60.3:

| Read | Time | CPU | Peak memory |
| --- | --- | --- | --- |
| This extension, Codex and Claude | 0.4 s | 0.07 s | 64 MB, of which 47 MB is Node |
| CodexBar CLI, Claude (`cli`) | 16.9 s | 1.5 s | 252 MB |
| CodexBar CLI, Codex (`cli`) | 3.7 s | 1.2 s | 124 MB |
| CodexBar CLI, Codex (`oauth`) | 1.3 s | 0.06 s | 27 MB |

These are single runs. Its other Claude sources weren't measured because they can trigger Keychain prompts.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Credits

[CodexBar](https://github.com/steipete/CodexBar) by Peter Steinberger showed how to read each provider and supplied the provider icons ([notices](THIRD_PARTY_NOTICES.txt)). The logos belong to their owners. This project isn't affiliated with Raycast, OpenAI, Anthropic or OpenCode.

[MIT](LICENSE)
