"use strict";
// Cross-Vault Links: opens an unresolved WikiLink in another vault instead of creating an empty note.
//
// The plugin wraps `workspace.openLinkText` (a monkey patch: Obsidian has no hook for this). When the
// link does not resolve in this vault and its extension matches a route, the link is sent to
// `obsidian://open?vault=<route.vault>&file=<link>`; the other vault looks the name up by itself and
// only reports an unknown one, so no note is created in either vault (checked on Obsidian 1.15.1).
//
// No build step: this file is the source.

const { Plugin, PluginSettingTab, Setting, getLinkpath } = require("obsidian");

const DEFAULT_SETTINGS = { routes: [] };

/** `"jpg, .PNG webp"` → `["jpg", "png", "webp"]`. */
function parseExtensions(text) {
  return String(text || "")
    .split(/[\s,]+/)
    .map((ext) => ext.trim().replace(/^\./, "").toLowerCase())
    .filter(Boolean);
}

/** The routes from data.json, in the stored shape, with anything unusable dropped. */
function normalizeRoutes(routes) {
  if (!Array.isArray(routes)) return [];
  return routes
    .filter((route) => route && typeof route === "object")
    .map((route) => {
      const normalized = { vault: typeof route.vault === "string" ? route.vault.trim() : "" };
      if (Array.isArray(route.extensions)) {
        const extensions = parseExtensions(route.extensions.join(" "));
        if (extensions.length) normalized.extensions = extensions;
      }
      return normalized;
    });
}

/** The first route for an unresolved link path, or null when Obsidian should handle it as usual. */
function chooseRoute(routes, linkpath) {
  const name = String(linkpath).toLowerCase();
  // A route without `extensions` takes every unresolved link.
  const matches = ({ vault, extensions }) =>
    typeof vault === "string" &&
    vault.trim() !== "" &&
    (!extensions || extensions.some((ext) => name.endsWith(`.${ext.toLowerCase()}`)));
  return routes.find(matches) || null;
}

/**
 * `folder/photo.jpg#heading|alias` → `photo.jpg#heading`. The other vault is asked for a name, not a
 * path (its folders may differ), and the heading or block reference is kept.
 */
function targetName(linktext) {
  const text = String(linktext).split("|")[0];
  const hash = text.indexOf("#");
  const path = (hash === -1 ? text : text.slice(0, hash)).trim();
  const subpath = hash === -1 ? "" : text.slice(hash);
  return path.split("/").pop() + subpath;
}

/** newLeaf is what Obsidian passes for Ctrl/Cmd+click: true, "tab", "split" or "window". */
function buildUrl(vault, linktext, newLeaf) {
  const url = `obsidian://open?vault=${encodeURIComponent(vault)}&file=${encodeURIComponent(linktext)}`;
  return newLeaf ? `${url}&paneType=${newLeaf === true ? "tab" : newLeaf}` : url;
}

class CrossVaultLinks extends Plugin {
  async onload() {
    const data = (await this.loadData()) || {};
    this.settings = Object.assign({}, DEFAULT_SETTINGS, data, { routes: normalizeRoutes(data.routes) });
    this.addSettingTab(new CrossVaultLinksSettingTab(this.app, this));

    const plugin = this;
    const workspace = this.app.workspace;
    const original = workspace.openLinkText;
    let isActive = true;
    const patched = function (linktext, sourcePath, ...rest) {
      if (isActive && plugin.redirect(linktext, sourcePath || "", rest[0])) return Promise.resolve();
      return original.call(this, linktext, sourcePath, ...rest);
    };
    workspace.openLinkText = patched;
    this.register(() => {
      isActive = false;
      // Another plugin may have wrapped it since; then this wrapper stays and only passes through.
      if (workspace.openLinkText === patched) workspace.openLinkText = original;
    });
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }

  /** True when the link was sent to another vault. */
  redirect(linktext, sourcePath, newLeaf) {
    const linkpath = getLinkpath(linktext);
    if (!linkpath || this.app.metadataCache.getFirstLinkpathDest(linkpath, sourcePath)) return false;
    const route = chooseRoute(this.settings.routes, linkpath);
    if (!route) return false;
    window.open(buildUrl(route.vault, targetName(linktext), newLeaf));
    return true;
  }
}

class CrossVaultLinksSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl } = this;
    const { routes } = this.plugin.settings;
    const save = () => this.plugin.saveSettings();
    containerEl.empty();

    new Setting(containerEl)
      .setName("Routes")
      .setDesc(
        "An unresolved link is opened in the first vault whose extensions match the link. " +
          "Extensions are comma-separated (jpg, png). Leave them empty to send every unresolved link to that vault.",
      );

    routes.forEach((route, index) => {
      new Setting(containerEl)
        .setName(`Route ${index + 1}`)
        .addText((text) =>
          text
            .setPlaceholder("Vault name")
            .setValue(route.vault)
            .onChange(async (value) => {
              route.vault = value.trim();
              await save();
            }),
        )
        .addText((text) =>
          text
            .setPlaceholder("Extensions (empty = all)")
            .setValue((route.extensions || []).join(", "))
            .onChange(async (value) => {
              const extensions = parseExtensions(value);
              if (extensions.length) route.extensions = extensions;
              else delete route.extensions;
              await save();
            }),
        )
        .addExtraButton((button) =>
          button
            .setIcon("trash")
            .setTooltip("Remove this route")
            .onClick(async () => {
              // Look the route up again: `index` is stale once another route was removed before this
              // tab was redrawn (two clicks before the first save finished).
              const current = routes.indexOf(route);
              if (current === -1) return;
              routes.splice(current, 1);
              await save();
              this.display();
            }),
        );
    });

    new Setting(containerEl).addButton((button) =>
      button
        .setButtonText("Add route")
        .setCta()
        .onClick(async () => {
          routes.push({ vault: "" });
          await save();
          this.display();
        }),
    );
  }
}

module.exports = CrossVaultLinks;
// Exposed for the tests; Obsidian only uses the class itself.
module.exports.parseExtensions = parseExtensions;
module.exports.normalizeRoutes = normalizeRoutes;
module.exports.chooseRoute = chooseRoute;
module.exports.targetName = targetName;
module.exports.buildUrl = buildUrl;
