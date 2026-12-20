# Changelog

## Unreleased

### 0.2.0 (in preparation)

- Moved the plugin into this repository as its source of truth. It was written on 2026-12-17 as `tkn-cross-vault-links` and lived only inside the author's vaults; the two installed copies had no common origin to update from.
- Renamed the plugin id from `tkn-cross-vault-links` to `cross-vault-links` and the display name from "Tkn Cross-Vault Links" to "Cross-Vault Links". Existing installs keep working under the old folder name; to switch, install the new id and remove the old folder.
- Added a settings tab for the routes (vault name and extensions). `data.json` keeps the same shape, so settings written by hand for 0.1.0 are read as they are.
- A route whose vault name is empty no longer matches anything; extensions are normalized (leading dot removed, lower case) when loaded and when edited.
- Added tests (`node --test`), a release workflow that attaches `main.js` and `manifest.json` to a draft release, `versions.json`, this changelog, the README and the MIT license.

## 0.1.0 - 2026-12-17

- First version, installed by hand in two vaults: wraps `workspace.openLinkText`, and sends an unresolved link whose extension matches a route to `obsidian://open` of the configured vault, so no empty note is created. Routes were configured only by editing `data.json`.
