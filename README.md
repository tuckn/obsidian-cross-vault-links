# Cross-Vault Links — Open notes in another Obsidian vault with WikiLinks

【English | [日本語](README_ja.md)】

Click a WikiLink with a prefix, such as `[[img:photo.jpg]]`, to open the file of that name in another [Obsidian](https://obsidian.md) vault. You decide which vault each prefix points to.

Ordinary WikiLinks work only inside one vault. If you click the name of a note that lives in another vault, Obsidian creates an empty note in the current one. With this plugin you can keep separate vaults for images, work or reference material and still move between them with short links.

![Overview. In main-vault, clicking the regular link lake-morning.jpg creates an empty note, because the file is in another vault. Clicking img:lake-morning.jpg opens the file in image-vault. Three steps: install the plugin, pair a prefix with a vault, and write the link with the prefix.](images/overview-en.png)

## Examples

Suppose you write notes in `main-vault` and keep photos in `image-vault`. Once the prefix `img` is assigned to `image-vault`, links behave as follows.

| Link in `main-vault` | What a click does |
| --- | --- |
| `[[img:photo.jpg]]` | Opens `photo.jpg` in `image-vault` |
| `[[img:photo.jpg\|Sunset]]` | Opens the same file; the link reads "Sunset" |
| `[[img:Camera settings#Night]]` | Opens `Camera settings` in `image-vault` at the heading `Night` |
| `[[photo.jpg]]` | Works as an ordinary Obsidian link |

Links in properties work too.

```yaml
photos:
  - "[[img:photo.jpg]]"
```

Links to another vault are marked with a small ↗. Hover over one to see the name of the destination vault.

![A note in main-vault. Links to files in another vault, in the properties and in the text, are marked with a small arrow.](images/main-vault-en.png)

Clicking `img:lake-morning.jpg` in this note opens the picture in `image-vault`.

![image-vault showing lake-morning.jpg after the link was clicked.](images/image-vault.png)

## Installation

Cross-Vault Links requires Obsidian 1.6.0 or later. Install it in the vault **where you write the links**. The vault being opened needs the plugin only if you also want to link from there.

The plugin is not yet listed in Obsidian's community plugins, so use one of the following methods.

### Install manually

1. Download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/tuckn/obsidian-cross-vault-links/releases/latest).
2. Put the three files in `<vault>/.obsidian/plugins/cross-vault-links/`.
3. Reload Obsidian and enable **Cross-Vault Links** in **Settings → Community plugins**.

### Install with BRAT

[BRAT](https://github.com/TfTHacker/obsidian42-brat) is a plugin by another author that installs and updates unlisted plugins from GitHub. It is convenient if you already use it or want to receive updates automatically.

1. Install and enable **BRAT** from the community plugins.
2. In BRAT's settings, select **Add beta plugin** and enter `tuckn/obsidian-cross-vault-links`.
3. Check that **Cross-Vault Links** is enabled in **Settings → Community plugins**.

## Getting started

1. Open both vaults once in Obsidian on the device you are using. You are ready when both appear in the vault switcher.
2. In **Settings → Cross-Vault Links**, select **Add prefix**.
3. Enter a short prefix such as `img`, and the vault name shown in the vault switcher (usually the folder name). Do not enter a path.
4. Write a link such as `[[img:photo.jpg]]` in a note and click it.

To link back, install the plugin in the other vault as well and add a prefix for the opposite direction.

| Vault to set up | Prefix | Vault name | Example link |
| --- | --- | --- | --- |
| `main-vault` | `img` | `image-vault` | `[[img:photo.jpg]]` |
| `image-vault` | `notes` | `main-vault` | `[[notes:Project plan]]` |

## How links behave

- **Only links with a configured prefix go to another vault.** All other links keep Obsidian's usual behavior. `[[img:photo.jpg]]` opens the file in `image-vault` even if the current vault also has a `photo.jpg`. The one exception is a file in the current vault whose own name includes the prefix, such as `img:photo.jpg`; that file opens instead.
- **Files are found by name.** The other vault receives only the file name and any heading (`#heading`) or block reference (`#^block`). In `[[img:archive/photo.jpg]]`, the folder `archive` is not sent. Keep file names unique within the destination vault.
- **No note is created.** If the file does not exist, the other vault tells you so.
- **Prefixes ignore case.** `IMG` and `img` are the same prefix. Whitespace and `: # ^ | [ ] / \` are not allowed and are removed as you type. If a prefix appears twice, the first row with a vault name is used.
- **The ↗ means that the prefix is configured.** It does not confirm that the file exists. The mark appears in Reading view, Live Preview and properties.

The plugin itself makes no network requests. To open a link, it passes Obsidian's standard `obsidian://open` URL to the app on your device. Settings are stored in each vault, in `.obsidian/plugins/cross-vault-links/data.json`.

## If a link does not open

1. In Reading view, check that the link has a ↗. If not, check that its prefix matches your settings. Reopen the note if you have just changed the settings.
2. Check that the vault name in the settings is the same as in the vault switcher.
3. Check that you have opened the other vault at least once on this device.
4. Check that the other vault has a file with that name.

If it still does not open, please [open an issue](https://github.com/tuckn/obsidian-cross-vault-links/issues) with your Obsidian version, your operating system and the link as you wrote it.

## Limitations

- Embeds such as `![[img:photo.jpg]]` cannot show content from another vault.
- Backlinks, the graph view and link suggestions do not cover other vaults. Renaming a file in another vault does not update links to it.
- The ↗ does not appear in Source mode. In Live Preview it is experimental, and themes or Obsidian updates may change how it looks.
- WikiLinks nested inside an alias are not supported.
- Obsidian has no official way to change how links open, so the plugin wraps the internal method `workspace.openLinkText`. An Obsidian update could break it. Disabling the plugin restores the original behavior.
- The plugin has been tried on Windows and Android, but not on macOS, Linux or iOS.

## Development

`main.js` is the source, and there is no build step. Run the tests with Node.js 20 or later.

```shell
node --test
```

The tests use stubs for Obsidian and its built-in CodeMirror modules. If you change how links open or look, also check it in Obsidian. `test-vaults/` has two sample vaults, `main-vault` and `image-vault`, with made-up notes and pictures drawn by a script. Open both folders as vaults, put `main.js`, `manifest.json` and `styles.css` from your working copy in each vault's `.obsidian/plugins/cross-vault-links/`, and add the prefixes shown in [Getting started](#getting-started). Their `.obsidian` folders are not tracked by Git. Then check the following.

- Links with and without an alias open in both Reading view and Live Preview.
- The ↗ stays in the right place while you edit, and the vault name appears on hover.
- No note is created when the destination file is missing.
- Source mode, inline code and links without a prefix behave as usual.

To release, set the same version in `manifest.json`, `versions.json` and `package.json`, update [CHANGELOG.md](CHANGELOG.md), and push a tag with that version. GitHub Actions runs the tests and creates a draft release with the three plugin files (`main.js`, `manifest.json` and `styles.css`).

## Changelog and license

Changes in each version are listed in [CHANGELOG.md](CHANGELOG.md). The plugin is released under the [MIT License](LICENSE).
