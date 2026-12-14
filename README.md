# AI Usage

A Raycast root-search widget that shows how much of each AI subscription is used. One row per subscription, most consumed first:

```text
Codex   ↻ 4d 20h    5h 12%  wk 52%
Claude  ↻ 5d 23h    5h 4%   wk 6%
```

- `5h`, `wk` and `mo` are the share **used** of the 5-hour, weekly and monthly limits. Orange starts at 75%, red at 90%.
- `↻` is the time until the fullest limit resets. Hover a limit for its exact reset time, or the icon for the full summary.
- A per-model limit, such as Claude's weekly Fable limit, joins the row from 75%.
- A clock marks an old reading or a failed refresh. Hover it for the reason and age. `–` means the limit has reset and the new reading is pending.
- Actions: show all limits, refresh, open the provider's usage page, copy.

## Install

Needs Bun and Raycast 2.16 or later on macOS.

```sh
bun install --frozen-lockfile
bun run dev
```

Stop it with Control-C once the build finishes. Raycast only registers a new extension from `dev`; after that, `bun run install-local` is enough to update it.

In Raycast, run **Manage Widgets** and add **AI Usage**. The **AI Usage** command lists every limit. Choose providers in the extension settings.

## Providers

| Provider | Default | Source |
| --- | --- | --- |
| Codex | on | `chatgpt.com/backend-api/wham/usage` with the token in `~/.codex/auth.json` |
| Claude | on | Limits that Claude Code saves in `~/.claude.json`. If they are over 5 minutes old, `api.anthropic.com/api/oauth/usage` with Claude Code's Keychain sign-in |
| OpenCode Go | off | `opencode.ai/zen/go/v1/usage` with the key in `~/.local/share/opencode/auth.json` |

These endpoints are undocumented and can change. None of them run a model or spend quota.

Credentials are read-only, sent only to their own provider, and never cached or refreshed. When a sign-in expires, run that provider's CLI once.

The Claude sign-in is read with `/usr/bin/security`, the tool Claude Code uses to save it, so macOS normally doesn't prompt. If the read fails, the widget waits six hours before trying again. Turn off **Ask Anthropic when the saved limits are old** to never touch the Keychain.

## Refreshing

Results are cached for 5 minutes. A visible widget checks the cache every minute, and a hidden one runs every 15 minutes. Errors back off from 5 minutes to an hour, and `Retry-After` is respected even for a manual refresh.

## Why not the CodexBar CLI

Measured on 14 December 2026 with CodexBar 0.60.3, one run each:

| Read | Time | CPU | Peak memory | Most processes at once |
| --- | --- | --- | --- | --- |
| CodexBar CLI, Claude (`cli`) | 16.9 s | 1.5 s | 252 MB | 7 |
| CodexBar CLI, Codex (`cli`) | 3.7 s | 1.2 s | 124 MB | 11 |
| CodexBar CLI, Codex (`oauth`) | 1.3 s | 0.06 s | 27 MB | 2 |
| This extension, both providers | 0.4 s | 0.16 s | 113 MB in standalone Node, 47 MB of it Node itself | 1, plus a brief `security` for Claude |

Claude decides it: the CLI starts a whole Claude Code session to read limits that Claude Code already saves to disk. The CLI's `web` and `oauth` sources for Claude were not measured because they can trigger Keychain prompts.

## Development

```sh
bun run test
bun run typecheck
bun run build
```

Endpoint details were learned from [CodexBar](https://github.com/steipete/CodexBar) (MIT), which also supplied the provider icons. See [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt).
