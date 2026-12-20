# AGENTS.md

Rules for anyone (people or AI agents) changing this repository.

- `main.js` is the source: there is no build step, no bundler and no runtime dependency. Keep it that way unless the change cannot be made otherwise; then explain why in `CHANGELOG.md`.
- The plugin replaces `workspace.openLinkText` on the live `workspace` object (a monkey patch). Keep the wrapper minimal: resolve in this vault first, then route, then fall through to the original with the same `this` and arguments. On unload, restore the original only if the property still points at our wrapper.
- `data.json` is the user's settings and is ignored by Git. Do not commit one, and do not change the stored shape (`routes: [{ vault, extensions? }]`) without a migration and a changelog entry.
- Run `node --test` before committing a change to `main.js`. The tests stub the `obsidian` module; they do not start Obsidian.
- A release is a tag equal to the `version` in `manifest.json`, `versions.json` and `package.json`. Update `CHANGELOG.md` in the same commit as the version bump.
- Text files are UTF-8 without BOM, with LF line endings.
- Do not put personal paths or vault names into committed files; use generic examples such as `main-vault` and `image-vault`.
