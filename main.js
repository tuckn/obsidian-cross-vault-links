"use strict";
// Cross-Vault Links. This file is the source, with no build step.
const { Plugin, PluginSettingTab, Setting, getLinkpath, editorLivePreviewField, editorInfoField } = require("obsidian");

function cleanPrefix(value) {
  return typeof value === "string" ? value.replace(/[\s:#^|[\]/\\]/g, "").normalize("NFC") : "";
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

function markLink(link, vault) {
  if (!link.classList.contains("cross-vault-link")) link.classList.add("cross-vault-link");
  for (const [key, value] of Object.entries(attributes(vault))) {
    if (link.getAttribute(key) !== value) link.setAttribute(key, value);
  }
}

function decorateReadingView(plugin, element, sourcePath) {
  for (const link of element.querySelectorAll("a.internal-link")) {
    const text = link.getAttribute("data-href") || link.getAttribute("href");
    const target = text && destination(plugin, text, sourcePath);
    if (target) markLink(link, target.vault);
  }
}

// Properties in the note header and sidebar are rendered outside the Markdown pipeline.
function observeProperties(plugin) {
  const { workspace } = plugin.app;
  const windows = new Map();
  const selector = ".metadata-container .internal-link[data-href]";
  const marks = new WeakMap();

  function hasPluginTitle(link) {
    const vault = link.getAttribute("data-cross-vault");
    return vault !== null && link.getAttribute("title") === attributes(vault).title;
  }

  function unmark(link) {
    const mark = marks.get(link);
    if (!mark) return;
    if (hasPluginTitle(link)) {
      if (mark.title === null) link.removeAttribute("title");
      else link.setAttribute("title", mark.title);
    }
    link.classList.remove("cross-vault-link");
    link.removeAttribute("data-cross-vault");
    mark.refs.delete(mark.ref);
    marks.delete(link);
  }

  function update(links, refs) {
    const paths = new Map();
    workspace.iterateAllLeaves(({ view }) => {
      if (view?.file?.path) paths.set(view.containerEl, view.file.path);
    });
    const activePath = workspace.getActiveFile()?.path;
    for (const link of links) {
      const sourcePath = paths.get(link.closest(".workspace-leaf-content")) ?? activePath;
      const text = link.getAttribute("data-href");
      const target = text && destination(plugin, text, sourcePath);
      if (!target) {
        unmark(link);
        continue;
      }
      let mark = marks.get(link);
      if (!mark) {
        mark = { ref: new WeakRef(link), refs, title: link.getAttribute("title") };
        marks.set(link, mark);
        refs.add(mark.ref);
      } else {
        // A pane can move between windows, and a reused pill can get a new tooltip.
        if (mark.refs !== refs) {
          mark.refs.delete(mark.ref);
          mark.refs = refs;
          refs.add(mark.ref);
        }
        if (!hasPluginTitle(link)) mark.title = link.getAttribute("title");
      }
      markLink(link, target.vault);
    }
  }

  // Only scan added subtrees. Obsidian can also reuse a pill and replace its data-href.
  function onMutations(records, refs) {
    const links = new Set();
    for (const record of records) {
      if (record.type === "attributes") {
        if (record.target.matches(selector)) links.add(record.target);
        else unmark(record.target);
        continue;
      }
      for (const node of record.addedNodes) {
        if (node.nodeType !== 1) continue;
        if (node.matches(selector)) links.add(node);
        if (node.childElementCount) {
          for (const link of node.querySelectorAll(selector)) links.add(link);
        }
      }
    }
    if (links.size) update(links, refs);
  }

  // Obsidian caches detached sidebar tabs. Restore their links without keeping
  // discarded DOM nodes alive. A reinserted tab is handled by the observer.
  function restoreMissing(refs, current) {
    for (const ref of refs) {
      const link = ref.deref();
      if (!link) refs.delete(ref);
      else if (!current?.has(link)) unmark(link);
    }
  }

  function scan({ root, refs }) {
    const links = new Set(root.querySelectorAll(selector));
    restoreMissing(refs, links);
    if (links.size) update(links, refs);
  }

  function watch(win) {
    if (!win || windows.has(win)) return;
    const doc = win.document;
    if (!doc) return;
    // A newly opened popout may not have a body yet.
    const root = doc.body ?? doc;
    const Observer = doc.defaultView?.MutationObserver ?? MutationObserver;
    const refs = new Set();
    const observer = new Observer((records) => onMutations(records, refs));
    observer.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-href"] });
    const entry = { root, observer, refs };
    windows.set(win, entry);
    scan(entry);
  }

  function unwatch(win) {
    const entry = windows.get(win);
    if (!entry) return;
    windows.delete(win);
    entry.observer.disconnect();
    restoreMissing(entry.refs);
  }

  function refresh() {
    for (const entry of windows.values()) scan(entry);
  }

  plugin.register(() => {
    for (const win of windows.keys()) unwatch(win);
  });
  plugin.registerEvent(workspace.on("window-open", (pane, win) => watch(win ?? pane.win)));
  plugin.registerEvent(workspace.on("window-close", (pane, win) => unwatch(win ?? pane.win)));
  plugin.registerEvent(workspace.on("layout-change", refresh));
  plugin.registerEvent(workspace.on("file-open", refresh));
  watch(window);
  for (const pane of workspace.floatingSplit?.children ?? []) watch(pane.win);
  return refresh;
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
    this.refreshProperties = observeProperties(this);
    try {
      this.registerEditorExtension(livePreview(this));
    } catch (error) {
      console.warn("Cross-Vault Links: Live Preview decoration unavailable", error);
    }

    const redirect = (...args) => this.redirect(...args);
    const workspace = this.app.workspace;
    const original = workspace.openLinkText;
    let isActive = true;
    const patched = function (...args) {
      if (isActive && redirect(args[0], args[1] || "", args[2])) return Promise.resolve();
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
    const save = () => {
      plugin.refreshProperties();
      return plugin.saveData(plugin.settings);
    };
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
