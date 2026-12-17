# Security

This extension reads sign-ins that other tools saved on your Mac. It:

- only reads them, and never renews, rewrites, stores or logs them;
- sends each one only to its own provider over HTTPS;
- reads Keychain items with `/usr/bin/security`, the tool that saved them, so macOS doesn't prompt;
- sends nothing about you anywhere else. The only other request downloads LiteLLM's public price list.

To report a vulnerability, use [a private advisory](https://github.com/Sergio-prog/ai-usage-widget/security/advisories/new) rather than an issue. You'll get an answer within a week.
