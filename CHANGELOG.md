# Changelog

## 0.3.1 - 2026-12-22

- Made the Japanese README easier to read, and made both READMEs say where to put the plugin files in the sample vaults and which three files a release contains.
- Added an overview picture to the top of both READMEs, showing what a link with a prefix does and how to set one up. The screenshot of `main-vault` moved down to the examples.
- The plugin is now listed in Obsidian's community plugins. Both READMEs explain how to install it from inside Obsidian, and the BRAT instructions are gone because they are no longer needed.
- Removed a `:has` selector from `styles.css`, which Obsidian's automated review flagged as possibly slow. Links look the same: the selector never matched, because the plugin's mark is already outside Obsidian's unresolved-link mark in Live Preview.

## 0.3.0 - 2026-12-21

First public release. It also contains the changes prepared as 0.2.0, which was never released on its own.

- **Breaking change.** Write cross-vault links as `[[prefix:name]]`. If you used `routes`, rewrite your settings as `{ "prefixes": [{ "prefix": "img", "vault": "image-vault" }] }` or use **Add prefix** in the settings tab. Old settings are ignored and there is no automatic migration.
- Update existing links such as `[[photo.jpg]]` to `[[img:photo.jpg]]` by hand. Plain names and unknown prefixes now stay with Obsidian, including *Create file* and Shift+Enter in the quick switcher. Prefixes work for any file name and match regardless of case.
- Whitespace and reserved characters (`: # ^ | [ ] / \`) are removed from prefixes when settings are loaded or edited.
- Added a ↗ marker, normal link color and a vault name on hover in Reading view, in note and sidebar properties, and experimentally in Live Preview. Manual installs now need `styles.css`, included in the release assets.
- Rewrote the README for first-time users: it now opens with screenshots and examples, explains what BRAT is, and has a section for links that do not open. Added a Japanese version, `README_ja.md`. The steps for moving from the old settings are only in this changelog.
- Added two sample vaults in `test-vaults/` for trying the plugin and taking screenshots. The notes are made up and the pictures are drawn; they are not part of a release.
- Prepared for Obsidian's community plugin directory: the description no longer contains link syntax, and two findings of the official lint rules in `main.js` are fixed without changing behavior.
- Release files now come with a signed build attestation, so you can check that they were built from this repository (`gh attestation verify main.js --repo tuckn/obsidian-cross-vault-links`).

## 0.2.0 - not released

- Moved the plugin into this repository as its source of truth. It was written on 2026-12-17 as `tkn-cross-vault-links` and lived only inside the author's vaults; the two installed copies had no common origin to update from.
- Renamed the plugin id from `tkn-cross-vault-links` to `cross-vault-links` and the display name from "Tkn Cross-Vault Links" to "Cross-Vault Links". Existing installs keep working under the old folder name; to switch, install the new id and remove the old folder.
- Added a settings tab for the routes (vault name and extensions). `data.json` keeps the same shape, so settings written by hand for 0.1.0 are read as they are.
- A route whose vault name is empty no longer matches anything; extensions are normalized (leading dot removed, lower case) when loaded and when edited.
- The other vault is now asked for the file name only (`[[images/photo.jpg#heading]]` → `photo.jpg#heading`), so the link resolves even when the folders differ between the vaults. 0.1.0 passed the link as written, which failed when the note had moved to another folder.
- Documented that a route without extensions also catches note creation from an unresolved name (context menu *Create file*, Shift+Enter in the quick switcher), since Obsidian opens those through the same method.
- Added tests (`node --test`), a release workflow that attaches `main.js` and `manifest.json` to a draft release, `versions.json`, this changelog, the README and the MIT license.

## 0.1.0 - 2026-12-17

- First version, installed by hand in two vaults: wraps `workspace.openLinkText`, and sends an unresolved link whose extension matches a route to `obsidian://open` of the configured vault, so no empty note is created. Routes were configured only by editing `data.json`.
