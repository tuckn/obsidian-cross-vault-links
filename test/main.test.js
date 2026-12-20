"use strict";
// Runs with `node --test`. The `obsidian` module only exists inside Obsidian, so a stub is served
// in its place, and the plugin is exercised against a small fake of `app`.

const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const path = require("node:path");

class PluginStub {
  constructor(app, manifest, data) {
    this.app = app;
    this.manifest = manifest;
    this._data = data;
    this.unloaders = [];
    this.settingTabs = [];
  }
  async loadData() {
    return this._data;
  }
  async saveData(data) {
    this._data = data;
  }
  addSettingTab(tab) {
    this.settingTabs.push(tab);
  }
  register(callback) {
    this.unloaders.push(callback);
  }
  unload() {
    this.unloaders.splice(0).forEach((callback) => callback());
  }
}

const obsidianStub = {
  Plugin: PluginStub,
  PluginSettingTab: class {
    constructor(app, plugin) {
      this.app = app;
      this.plugin = plugin;
    }
  },
  Setting: class {},
  /** Obsidian's getLinkpath: the part before `#` and `|`, trimmed. */
  getLinkpath(linktext) {
    return linktext.split("#")[0].split("|")[0].trim();
  },
};

const originalLoad = Module._load;
Module._load = function (request, ...rest) {
  if (request === "obsidian") return obsidianStub;
  return originalLoad.call(this, request, ...rest);
};
const CrossVaultLinks = require(path.join(__dirname, "..", "main.js"));
const { parseExtensions, normalizeRoutes, chooseRoute, targetName, buildUrl } = CrossVaultLinks;

/** A fake app whose vault holds the given file names, with a recording `openLinkText`. */
function fakeApp(existingFiles) {
  const calls = [];
  return {
    calls,
    metadataCache: {
      getFirstLinkpathDest(linkpath) {
        return existingFiles.includes(linkpath) ? { path: linkpath } : null;
      },
    },
    workspace: {
      openLinkText(linktext, sourcePath, newLeaf) {
        calls.push({ linktext, sourcePath, newLeaf, self: this });
        return Promise.resolve("original");
      },
    },
  };
}

async function loadedPlugin(data, existingFiles = []) {
  const app = fakeApp(existingFiles);
  const original = app.workspace.openLinkText;
  const plugin = new CrossVaultLinks(app, { id: "cross-vault-links" }, data);
  await plugin.onload();
  return { app, plugin, original };
}

function captureWindowOpen(fn) {
  const opened = [];
  global.window = { open: (url) => opened.push(url) };
  return Promise.resolve(fn(opened)).finally(() => {
    delete global.window;
  });
}

test("parseExtensions accepts commas, spaces, dots and upper case", () => {
  assert.deepEqual(parseExtensions("jpg, .PNG webp ,,"), ["jpg", "png", "webp"]);
  assert.deepEqual(parseExtensions(""), []);
  assert.deepEqual(parseExtensions(undefined), []);
});

test("normalizeRoutes keeps the stored shape and drops what cannot be used", () => {
  assert.deepEqual(
    normalizeRoutes([
      { vault: " images ", extensions: ["JPG", ".png"] },
      { vault: "notes" },
      { vault: "empty-extensions", extensions: [] },
      null,
      "text",
    ]),
    [{ vault: "images", extensions: ["jpg", "png"] }, { vault: "notes" }, { vault: "empty-extensions" }],
  );
  assert.deepEqual(normalizeRoutes(undefined), []);
});

test("chooseRoute matches the extension case-insensitively and takes the first match", () => {
  const routes = [
    { vault: "images", extensions: ["jpg", "png"] },
    { vault: "everything" },
  ];
  assert.equal(chooseRoute(routes, "Photo.JPG"), routes[0]);
  assert.equal(chooseRoute(routes, "Some note"), routes[1]);
  assert.equal(chooseRoute([{ vault: "images", extensions: ["jpg"] }], "note.md"), null);
});

test("chooseRoute ignores a route without a vault name", () => {
  assert.equal(chooseRoute([{ vault: "" }, { vault: "   " }], "note"), null);
});

test("targetName keeps the file name and the subpath, drops the folders and the alias", () => {
  assert.equal(targetName("photo.jpg"), "photo.jpg");
  assert.equal(targetName("images/2026/photo.jpg"), "photo.jpg");
  assert.equal(targetName("images/photo.jpg#heading|shown text"), "photo.jpg#heading");
  assert.equal(targetName("note#^block-id"), "note#^block-id");
  assert.equal(targetName(" spaced name "), "spaced name");
});

test("buildUrl encodes the vault and the link and carries the pane type", () => {
  assert.equal(
    buildUrl("my vault", "2026/photo 1.jpg", undefined),
    "obsidian://open?vault=my%20vault&file=2026%2Fphoto%201.jpg",
  );
  assert.equal(buildUrl("v", "a", true), "obsidian://open?vault=v&file=a&paneType=tab");
  assert.equal(buildUrl("v", "a", "split"), "obsidian://open?vault=v&file=a&paneType=split");
});

test("an unresolved link with a matching extension opens the other vault and nothing else", async () => {
  await captureWindowOpen(async (opened) => {
    const { app } = await loadedPlugin({ routes: [{ vault: "images", extensions: ["jpg"] }] });
    const result = await app.workspace.openLinkText("photo.jpg", "note.md", "tab");
    assert.equal(result, undefined);
    assert.deepEqual(opened, ["obsidian://open?vault=images&file=photo.jpg&paneType=tab"]);
    assert.deepEqual(app.calls, []);
  });
});

test("a link that resolves in this vault goes to Obsidian untouched, with the same `this`", async () => {
  await captureWindowOpen(async (opened) => {
    const { app } = await loadedPlugin({ routes: [{ vault: "images", extensions: ["jpg"] }] }, ["photo.jpg"]);
    const result = await app.workspace.openLinkText("photo.jpg", "note.md", true);
    assert.equal(result, "original");
    assert.deepEqual(opened, []);
    assert.equal(app.calls.length, 1);
    assert.equal(app.calls[0].self, app.workspace);
    assert.deepEqual(app.calls[0], { linktext: "photo.jpg", sourcePath: "note.md", newLeaf: true, self: app.workspace });
  });
});

test("an unresolved link with no matching route is left to Obsidian (which creates the note)", async () => {
  await captureWindowOpen(async (opened) => {
    const { app } = await loadedPlugin({ routes: [{ vault: "images", extensions: ["jpg"] }] });
    await app.workspace.openLinkText("New note", "");
    assert.deepEqual(opened, []);
    assert.equal(app.calls.length, 1);
  });
});

test("the folder, heading and alias parts of the link do not affect the lookup; the heading is kept", async () => {
  await captureWindowOpen(async (opened) => {
    const { app } = await loadedPlugin({ routes: [{ vault: "images", extensions: ["jpg"] }] });
    await app.workspace.openLinkText("images/photo.jpg#section|alias", "");
    assert.deepEqual(opened, ["obsidian://open?vault=images&file=photo.jpg%23section"]);
  });
});

test("without routes (first run, no data.json) nothing is redirected", async () => {
  await captureWindowOpen(async (opened) => {
    const plugin = new CrossVaultLinks(fakeApp([]), {}, null);
    await plugin.onload();
    await plugin.app.workspace.openLinkText("photo.jpg", "");
    assert.deepEqual(opened, []);
    assert.deepEqual(plugin.settings, { routes: [] });
  });
});

test("unloading restores the original openLinkText", async () => {
  const { app, plugin, original } = await loadedPlugin({ routes: [{ vault: "images" }] });
  assert.notEqual(app.workspace.openLinkText, original);
  plugin.unload();
  assert.equal(app.workspace.openLinkText, original);
  await captureWindowOpen(async (opened) => {
    await app.workspace.openLinkText("photo.jpg", "");
    assert.deepEqual(opened, []);
    assert.equal(app.calls.length, 1);
  });
});

test("unloading leaves a later wrapper in place but stops redirecting", async () => {
  const { app, plugin } = await loadedPlugin({ routes: [{ vault: "images" }] });
  const ours = app.workspace.openLinkText;
  const later = function (...args) {
    return ours.apply(this, args);
  };
  app.workspace.openLinkText = later;
  plugin.unload();
  assert.equal(app.workspace.openLinkText, later);
  await captureWindowOpen(async (opened) => {
    await app.workspace.openLinkText("photo.jpg", "");
    assert.deepEqual(opened, []);
    assert.equal(app.calls.length, 1);
  });
});
