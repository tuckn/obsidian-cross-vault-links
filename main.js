"use strict";
// Cross-Vault Links. This file is the source, with no build step.
const { Plugin, PluginSettingTab, Setting, getLinkpath, editorLivePreviewField, editorInfoField } = require("obsidian");

function cleanPrefix(value) {
  return typeof value === "string" ? value.replace(/[\s:#^|\[\]\/\\]/g, "").normalize("NFC") : "";
}

function loadPrefixes(rows) {
  if (!Array.isArray(rows)) return [];
  return rows
    .filter((row) => row && typeof row === "object" && !Array.isArray(row))
    .map(({ prefix, vault }) => ({
      prefix: cleanPrefix(prefix),
      vault: typeof vault === "string" ? vault.trim() : "",
    }));
}

// Both views and the click handler must agree on the target, including local resolution.
function destination(plugin, linktext, sourcePath = "") {
  // Markdown tables escape the alias separator as \|.
  const text = linktext.split(/\\?\|/, 1)[0];
  const linkpath = getLinkpath(text).trim();
  const colon = linkpath.indexOf(":");
  if (colon < 1) return null;
  if (plugin.app.metadataCache.getFirstLinkpathDest(linkpath, sourcePath)) return null;
  const prefix = linkpath.slice(0, colon).normalize("NFC").toLowerCase();
  const row = plugin.settings.prefixes.find((item) => item.vault && item.prefix.toLowerCase() === prefix);
  if (!row) return null;
  const name = linkpath.slice(colon + 1).split("/").pop().trim();
  if (!name) return null;
  const hash = text.indexOf("#");
  return { vault: row.vault, file: name + (hash === -1 ? "" : text.slice(hash)) };
}

function buildUrl({ vault, file }, newLeaf) {
  const url = `obsidian://open?vault=${encodeURIComponent(vault)}&file=${encodeURIComponent(file)}`;
  return newLeaf ? `${url}&paneType=${newLeaf === true ? "tab" : newLeaf}` : url;
}

function attributes(vault) {
  return { "data-cross-vault": vault, title: `Vault: ${vault}` };
}

function decorateReadingView(plugin, element, sourcePath) {
  for (const link of element.querySelectorAll("a.internal-link")) {
    const text = link.getAttribute("data-href") || link.getAttribute("href");
    const target = text && destination(plugin, text, sourcePath);
    if (!target) continue;
    link.classList.add("cross-vault-link");
    for (const [key, value] of Object.entries(attributes(target.vault))) link.setAttribute(key, value);
  }
}

// Use the host's CodeMirror instance. Never edit the document or intercept editor clicks.
function livePreview(plugin) {
  const { ViewPlugin, Decoration } = require("@codemirror/view");
  const { syntaxTree } = require("@codemirror/language");

  function marks(view) {
    const { state } = view;
    const { prefixes } = plugin.settings;
    if (!prefixes.length || !state.field(editorLivePreviewField, false)) return Decoration.none;

    const tree = syntaxTree(state);
    const sourcePath = view.file?.path ?? (editorInfoField && state.field(editorInfoField, false)?.file?.path);
    const ranges = [];
    // Hidden markup can split a single aliased link across visible ranges. Read each
    // visible line in full, once, even when only the alias is visible.
    let scannedTo = 0;
    for (const visible of view.visibleRanges) {
      const from = Math.max(scannedTo, state.doc.lineAt(visible.from).from);
      const to = state.doc.lineAt(visible.to).to;
      if (to <= from) continue;
      scannedTo = to;
      const text = state.sliceDoc(from, to);
      // Single brackets are label text. A new [[ restarts the match before the next ]].
      for (const match of text.matchAll(/\[\[((?:(?!\[\[|\]\])[^\r\n])+)\]\]/g)) {
        const start = from + match.index;
        const content = match[1];
        if (start && state.sliceDoc(start - 1, start) === "!") continue;
        // Obsidian's parser distinguishes actual links from examples in code and escaped text.
        if (!tree.resolveInner(start + 2, 1).name.includes("hmd-internal-link")) continue;
        const target = destination(plugin, content, sourcePath);
        if (!target) continue;

        // Mark the visible label so the hidden target of an alias doesn't get a second arrow.
        const separator = content.indexOf("|");
        const label = separator === -1 ? content : content.slice(separator + 1);
        if (!label) continue;
        const end = start + 2 + content.length;
        const mark = Decoration.mark({ class: "cross-vault-link", attributes: attributes(target.vault) });
        ranges.push(mark.range(end - label.length, end));
      }
    }
    return Decoration.set(ranges);
  }

  return ViewPlugin.fromClass(
    class {
      constructor(view) {
        this.decorations = marks(view);
      }

      update(update) {
        const { state, startState } = update;
        if (
          update.docChanged || update.viewportChanged || update.focusChanged ||
          syntaxTree(state) !== syntaxTree(startState) ||
          state.field(editorLivePreviewField, false) !== startState.field(editorLivePreviewField, false)
        ) {
          this.decorations = marks(update.view);
        }
      }
    },
    { decorations: (instance) => instance.decorations },
  );
}

class CrossVaultLinks extends Plugin {
  async onload() {
    const data = await this.loadData();
    this.settings = { prefixes: loadPrefixes(data?.prefixes) };
    this.addSettingTab(new CrossVaultLinksSettingTab(this.app, this));
    this.registerMarkdownPostProcessor((element, ctx) => decorateReadingView(this, element, ctx?.sourcePath));
    try {
      this.registerEditorExtension(livePreview(this));
    } catch (error) {
      console.warn("Cross-Vault Links: Live Preview decoration unavailable", error);
    }

    const plugin = this;
    const workspace = this.app.workspace;
    const original = workspace.openLinkText;
    let isActive = true;
    const patched = function (...args) {
      if (isActive && plugin.redirect(args[0], args[1] || "", args[2])) return Promise.resolve();
      return original.apply(this, args);
    };
    workspace.openLinkText = patched;
    this.register(() => {
      isActive = false;
      // Another plugin may have wrapped it since; then this wrapper stays and only passes through.
      if (workspace.openLinkText === patched) workspace.openLinkText = original;
    });
  }

  redirect(linktext, sourcePath, newLeaf) {
    const target = destination(this, linktext, sourcePath);
    if (!target) return false;
    window.open(buildUrl(target, newLeaf));
    return true;
  }
}

class CrossVaultLinksSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl, plugin } = this;
    const { prefixes } = plugin.settings;
    const save = () => plugin.saveData(plugin.settings);
    containerEl.empty();

    new Setting(containerEl)
      .setName("Vault prefixes")
      .setDesc(
        "Write links as [[prefix:name]]. Use a short prefix without whitespace " +
          "or reserved characters (: # ^ | [ ] / \\). " +
          "Enter the vault name shown in Obsidian’s vault switcher (usually the folder name).",
      );

    prefixes.forEach((row, index) => {
      new Setting(containerEl)
        .setName(`Prefix ${index + 1}`)
        .addText((text) =>
          text
            .setPlaceholder("Prefix")
            .setValue(row.prefix)
            .onChange((value) => {
              row.prefix = cleanPrefix(value);
              if (row.prefix !== value) text.setValue(row.prefix);
              return save();
            }),
        )
        .addText((text) =>
          text
            .setPlaceholder("Vault name")
            .setValue(row.vault)
            .onChange((value) => {
              row.vault = value.trim();
              return save();
            }),
        )
        .addExtraButton((button) =>
          button
            .setIcon("trash")
            .setTooltip("Remove this prefix")
            .onClick(async () => {
              // A prior deletion may still be saving while this row is on screen.
              const current = prefixes.indexOf(row);
              if (current === -1) return;
              prefixes.splice(current, 1);
              await save();
              this.display();
            }),
        );
    });

    new Setting(containerEl).addButton((button) =>
      button
        .setButtonText("Add prefix")
        .setCta()
        .onClick(async () => {
          prefixes.push({ prefix: "", vault: "" });
          await save();
          this.display();
        }),
    );
  }
}

module.exports = CrossVaultLinks;
