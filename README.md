# Cross-Vault Links

Open a WikiLink such as `[[img:photo.jpg]]` in another [Obsidian](https://obsidian.md) vault. You choose which vault each prefix names. An ordinary link such as `[[photo.jpg]]` keeps its usual behavior, including creating a local note if the name is new.

## Installation

Register both vaults in Obsidian on the device you use. Install the plugin in each vault **from which** you open cross-vault links.

### With BRAT

1. Install [BRAT](https://github.com/TfTHacker/obsidian42-brat) from the community plugins.
2. In BRAT, add `tuckn/obsidian-cross-vault-links` as a beta plugin.
3. Enable **Cross-Vault Links** in *Settings → Community plugins*.

### By hand

1. Download `main.js`, `manifest.json` and `styles.css` from the [release](https://github.com/tuckn/obsidian-cross-vault-links/releases).
2. Put all three files in `<vault>/.obsidian/plugins/cross-vault-links/`.
3. Reload Obsidian and enable **Cross-Vault Links** in *Settings → Community plugins*.

## Set up a pair of vaults

In *Settings → Cross-Vault Links*, select **Add prefix**. Choose a short prefix and enter the vault name shown in Obsidian’s vault switcher (usually the folder name). Use the name alone, without a path.

| In this vault | Prefix | Vault name | Example link | Destination |
| --- | --- | --- | --- | --- |
| `main-vault` | `img` | `image-vault` | `[[img:photo.jpg]]` | `photo.jpg` in `image-vault` |
| `image-vault` | `notes` | `main-vault` | `[[notes:Project plan]]` | `Project plan` in `main-vault` |

The settings tab saves the first row in the main vault's `.obsidian/plugins/cross-vault-links/data.json` as follows.

```json
{
  "prefixes": [
    { "prefix": "img", "vault": "image-vault" }
  ]
}
```

The plugin removes whitespace and the reserved characters `: # ^ | [ ] / \` from prefixes when you enter or load them. Matching ignores case, so `IMG` matches `img`. If a prefix occurs twice, the first row with a vault name wins.

**Upgrading to 0.3.0** — Previous settings are ignored. Recreate the mappings in the settings tab and add prefixes to existing cross-vault links before opening them. For example, change `[[photo.jpg]]` to `[[img:photo.jpg]]`. The plugin does not rewrite your notes. See the [changelog](CHANGELOG.md) for the settings change.

## Opening links

- Write `[[prefix:name]]`. A link that already resolves locally always opens normally. Obsidian also handles names without a configured prefix or without a target, so *Create file* and Shift+Enter in the quick switcher still work for ordinary names.
- For a matching link, the plugin opens `obsidian://open?vault=<vault>&file=<name>`. The receiving vault looks up the file by name. For instance, `[[img:archive/photo.jpg#Details|caption]]` sends `photo.jpg#Details` and displays *caption*. Block references such as `[[notes:Plan#^next]]` work the same way. Use unique file names within the receiving vault.
- The request opens an existing file. A missing target is reported by the receiving vault. No note is created in either vault by the cross-vault request.
- In Reading view, Live Preview and the properties at the top of a note or in the Properties sidebar, look for a normal link color and a small ↗. Hover over the link to see the destination vault name. The marker identifies a configured prefix and cannot confirm the file exists. Property links refresh when you edit the mappings. Reopen the note if a marker in the body is stale.

## Limitations

- Backlinks, the graph and completion stay local. The plugin has no index of the other vault.
- The plugin wraps only `workspace.openLinkText`. An Obsidian update that changes this method could affect opening links. On disable, the plugin restores the original method if its wrapper is still in place.
- Live Preview styling is experimental. It uses Obsidian's CodeMirror parser to skip code examples and marks the visible label of a WikiLink. Source mode and embeds are outside its scope. A change to parser token names, editor markup or theme rules may affect the appearance. Opening links and Reading view do not require the editor decoration.
- Nested WikiLinks inside aliases are unsupported. The Live Preview marker may point to a different vault than the one opened on click.
- Desktop integration of 0.3.0 and mobile behavior have yet to be verified.

## Development

`main.js` is the source. There is no build step. Run the tests with Node.js 20 or later.

```sh
node --test
```

The tests stub Obsidian and its built-in CodeMirror modules. In Obsidian, verify plain and aliased links in both views, including the hover title, marker placement when editing, and opening a missing target. Check that source mode, inline code and unprefixed names behave normally.

To release, set the same version in `manifest.json`, `versions.json` and `package.json`, update [CHANGELOG.md](CHANGELOG.md), then tag that version. The release workflow runs the tests and attaches `main.js`, `manifest.json` and `styles.css` to a draft release when the tag is pushed.

## License

[MIT](LICENSE)
