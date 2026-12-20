# Cross-Vault Links

An [Obsidian](https://obsidian.md) plugin that opens an unresolved WikiLink in **another vault** instead of creating an empty note in this one.

## Why

When a vault grows too large, one way out is to split it: for example, move tens of thousands of image notes into a vault of their own. The notes that stay behind still refer to them as `[[photo.jpg]]`. Obsidian cannot resolve such a link across vaults, so clicking it creates an empty `photo.jpg.md` in the wrong vault.

With this plugin, clicking that link opens `photo.jpg` in the vault you configured, and no note is created anywhere.

## How it works

- When a link is opened, the plugin first asks Obsidian whether the link resolves in the current vault. If it does, nothing changes.
- If it does not, the link's extension is compared with your **routes**. The first route that matches names the vault to open.
- The plugin then opens `obsidian://open?vault=<name>&file=<link>`. The other vault looks the name up by itself, in its own window, and only reports a name it does not know. No note is created in either vault.
- Links with no matching route are left to Obsidian, which creates the note as usual.

The plugin wraps `workspace.openLinkText`, because Obsidian offers no hook for "a link is about to be opened". This is a monkey patch, not an official extension point: an Obsidian update that changes that method could stop the plugin from working (you would then be back to the default behaviour, an empty note). Disabling the plugin restores the original method. Checked on Obsidian 1.15.1 (desktop).

## Installation

Both vaults must be registered in the Obsidian of the device you use, and the plugin should be installed in each vault that holds links to the other.

### With BRAT

1. Install [BRAT](https://github.com/TfTHacker/obsidian42-brat) from the community plugins.
2. In BRAT, add `tuckn/obsidian-cross-vault-links` as a beta plugin.
3. Enable **Cross-Vault Links** in *Settings → Community plugins*.

### By hand

1. Download `main.js` and `manifest.json` from the [latest release](https://github.com/tuckn/obsidian-cross-vault-links/releases).
2. Put them in `<vault>/.obsidian/plugins/cross-vault-links/`.
3. Reload Obsidian and enable **Cross-Vault Links** in *Settings → Community plugins*.

## Settings

Add one route per target vault in *Settings → Cross-Vault Links*:

| Field | Meaning |
| --- | --- |
| Vault name | The name of the vault to open, as Obsidian shows it in the vault switcher (usually the folder name). |
| Extensions | Comma-separated, such as `jpg, png, webp`. An unresolved link whose name ends with one of them is sent to this vault. Leave empty to send **every** unresolved link there. |

Routes are tried in order; the first match wins.

### Example: a main vault and an image vault

In the main vault, send image links to the image vault:

```json
{
  "routes": [
    { "vault": "image-vault", "extensions": ["jpg", "jpeg", "png", "gif", "webp", "heic", "svg"] }
  ]
}
```

In the image vault, send everything that is not there back to the main vault:

```json
{
  "routes": [
    { "vault": "main-vault" }
  ]
}
```

(This is the shape of `.obsidian/plugins/cross-vault-links/data.json`; the settings tab writes the same file.)

## Limitations

- Backlinks, the graph view, and link auto-completion do not work across vaults. The link is still unresolved in the vault that holds it; this plugin only changes what a click does.
- File names must be unique across the vaults, since the other vault is asked for a name, not a path: `[[images/photo.jpg#heading]]` is sent as `photo.jpg#heading`, so the folders may differ between the vaults.
- Obsidian uses the same method for a click on a link and for creating a note from an unresolved name (*Create file* in a link's context menu, Shift+Enter in the quick switcher). A route without extensions therefore sends those to the other vault too. To create a note in this vault while such a route is set, use the *Create new note* command or the file explorer.
- The other vault opens in its own window (that is how `obsidian://open` works).
- Not verified on mobile yet. The plugin loads there, but whether `obsidian://` opens the other vault on iOS and Android has not been checked.

## Development

There is no build step: `main.js` is the source. The tests stub the `obsidian` module and run with Node.js 20 or later:

```sh
node --test
```

Releasing: set the same version in `manifest.json`, `versions.json` and `package.json`, describe the change in [CHANGELOG.md](CHANGELOG.md), then push a tag with that version. The workflow in `.github/workflows/release.yml` runs the tests and creates a draft release with `main.js` and `manifest.json`.

## License

[MIT](LICENSE)
