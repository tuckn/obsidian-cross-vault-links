"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");

class PluginStub {
  constructor(app, data) {
    this.app = app;
    this.data = data;
  }
  async loadData() { return this.data; }
  async saveData(data) { this.data = structuredClone(data); }
  addSettingTab(tab) { this.tab = tab; }
  registerMarkdownPostProcessor(processor) { this.process = processor; }
  registerEditorExtension(extension) { this.editor = extension; }
  register(callback) { this.unload = callback; }
}

class SettingStub {
  constructor(container) {
    container.rows.push(this);
    this.fields = [];
  }
  setName() { return this; }
  setDesc() { return this; }
  addText(setup) {
    const field = {
      setPlaceholder() { return this; },
      setValue(value) { this.value = value; return this; },
      onChange(callback) { this.change = callback; },
    };
    this.fields.push(field);
    setup(field);
    return this;
  }
  addButton(setup) {
    setup({
      setButtonText() { return this; },
      setCta() { return this; },
      setIcon() { return this; },
      setTooltip() { return this; },
      onClick: (callback) => { this.click = callback; },
    });
    return this;
  }
  addExtraButton(setup) { return this.addButton(setup); }
}

const obsidianStub = {
  Plugin: PluginStub,
  PluginSettingTab: class {
    constructor() {
      this.containerEl = { rows: [], empty() { this.rows = []; } };
    }
  },
  Setting: SettingStub,
  getLinkpath: (text) => text.split("#")[0],
  editorLivePreviewField: Symbol("livePreview"),
  editorInfoField: Symbol("editorInfo"),
};

const viewStub = {
  ViewPlugin: { fromClass: (View, spec) => ({ View, ...spec }) },
  Decoration: {
    none: [],
    set: (ranges) => ranges,
    mark: (spec) => ({ range: (from, to) => ({ from, to, ...spec }) }),
  },
};

const settings = {
  prefixes: [
    { prefix: "img", vault: "image-vault" },
    { prefix: "Notes", vault: "main-vault" },
  ],
};

async function load(t, data = settings, local = [], editorAvailable = true) {
  const calls = [];
  const opened = [];
  const lookups = [];
  const original = function (...args) {
    calls.push({ self: this, args });
    return Promise.resolve("original");
  };
  const workspace = { openLinkText: original };
  const metadataCache = {
    getFirstLinkpathDest(path, source) {
      lookups.push([path, source]);
      return local.includes(path) ? { path } : null;
    },
  };

  global.window = { open: (url) => opened.push(url) };
  t.after(() => { delete global.window; });
  const originalLoad = Module._load;
  Module._load = function (request, ...rest) {
    if (request === "obsidian") return obsidianStub;
    if (request === "@codemirror/view") {
      if (!editorAvailable) throw new Error("No editor");
      return viewStub;
    }
    if (request === "@codemirror/language") return { syntaxTree: (state) => state.tree };
    return originalLoad.call(this, request, ...rest);
  };
  try {
    const Plugin = require("../main.js");
    const plugin = new Plugin({ workspace, metadataCache }, data);
    await plugin.onload();
    return { plugin, workspace, original, calls, opened, lookups };
  } finally {
    Module._load = originalLoad;
  }
}

test("case-insensitive prefix chooses a vault regardless of the file name", async (t) => {
  const { workspace, calls, opened } = await load(t);
  assert.equal(await workspace.openLinkText("IMG:photo+1.jpg", "a.md"), undefined);
  await workspace.openLinkText("notes:Project plan", "a.md");
  await workspace.openLinkText("notes:photo.jpg", "a.md");
  assert.deepEqual(opened, [
    "obsidian://open?vault=image-vault&file=photo%2B1.jpg",
    "obsidian://open?vault=main-vault&file=Project%20plan",
    "obsidian://open?vault=main-vault&file=photo.jpg",
  ]);
  assert.deepEqual(calls, []);
});

test("send only the basename and subpath, with URL encoding and pane type", async (t) => {
  const { workspace, opened } = await load(t, { prefixes: [{ prefix: "img", vault: "A & B" }] });
  for (const pane of [true, "tab", "split", "window"]) {
    await workspace.openLinkText("img:folder/2026/photo.jpg#Part 1/2|caption", "", pane);
  }
  await workspace.openLinkText("img:folder/name#^block-id|caption", "", false);
  await workspace.openLinkText("img:name|caption#ignored", "");
  const url = "obsidian://open?vault=A%20%26%20B&file=";
  assert.deepEqual(opened, [
    ...["tab", "tab", "split", "window"].map((pane) => url + "photo.jpg%23Part%201%2F2&paneType=" + pane),
    url + "name%23%5Eblock-id",
    url + "name",
  ]);
});

test("local resolution wins and preserves receiver, arguments and result", async (t) => {
  const { workspace, calls, opened, lookups } = await load(t, settings, ["img:photo.jpg"]);
  const receiver = {};
  const args = ["img:photo.jpg#ref|alias", "source.md", true, { active: false }];
  assert.equal(await workspace.openLinkText.apply(receiver, args), "original");
  assert.deepEqual(lookups, [["img:photo.jpg", "source.md"]]);
  assert.equal(calls[0].self, receiver);
  assert.equal(calls[0].args[3], args[3]);
  assert.deepEqual(calls[0].args, args);
  assert.deepEqual(opened, []);
});

test("plain names, unknown prefixes and empty targets retain native behavior and arity", async (t) => {
  const { workspace, calls, opened } = await load(t);
  const names = [
    "New note", "photo.jpg", "other:name", "folder/img:name", "im g:name", ":name",
    "img:", "img:  ", "img:#heading", "img:|alias", "img:folder/", "#section", "",
  ];
  for (const name of names) assert.equal(await workspace.openLinkText(name), "original");
  assert.deepEqual(calls.map((call) => call.args), names.map((name) => [name]));
  assert.deepEqual(opened, []);
});

test("first run, unrelated data, empty or invalid settings do not redirect", async (t) => {
  for (const data of [null, { unrelated: true }, { prefixes: [] }, { prefixes: 1 }, { prefixes: [null, 3] }]) {
    const { workspace, plugin, opened } = await load(t, data);
    assert.deepEqual(plugin.settings, { prefixes: [] });
    assert.equal(await workspace.openLinkText("img:photo.jpg", ""), "original");
    assert.deepEqual(opened, []);
  }
});

test("normalize loaded rows, ignoring incomplete ones and taking the first complete match", async (t) => {
  const { workspace, plugin, opened } = await load(t, {
    prefixes: [
      { prefix: "img", vault: " " }, { prefix: ": ", vault: "other" },
      { prefix: " I m\tG:", vault: " image vault ", extra: 1 }, { prefix: "img", vault: "other" },
    ],
  });
  assert.deepEqual(plugin.settings.prefixes[2], { prefix: "ImG", vault: "image vault" });
  await workspace.openLinkText("img:name", "");
  await workspace.openLinkText(":name", "");
  assert.deepEqual(opened, ["obsidian://open?vault=image%20vault&file=name"]);
});

test("loading and editing prefixes remove whitespace and all reserved characters", async (t) => {
  const { plugin } = await load(t, {
    prefixes: [{ prefix: " i:m#^|[]/\\g\t", vault: "image-vault" }],
  });
  assert.equal(plugin.settings.prefixes[0].prefix, "img");
  plugin.tab.display();
  const [field] = plugin.tab.containerEl.rows[1].fields;
  await field.change(" n:o#^|[]/\\tes\t");
  assert.equal(field.value, "notes");
  assert.equal(plugin.data.prefixes[0].prefix, "notes");
});

test("prefixes are stored in NFC on load and after editing", async (t) => {
  const { plugin } = await load(t, { prefixes: [{ prefix: "か\u3099", vault: "image-vault" }] });
  assert.equal(plugin.settings.prefixes[0].prefix, "が");
  plugin.tab.display();
  const [field] = plugin.tab.containerEl.rows[1].fields;
  await field.change("は\u309A");
  assert.equal(field.value, "ぱ");
  assert.equal(plugin.data.prefixes[0].prefix, "ぱ");
});

test("add and edit rows, then delete by identity even with two overlapping saves", async (t) => {
  const { plugin, workspace, opened } = await load(t);
  const { tab } = plugin;
  tab.display();
  await tab.containerEl.rows.at(-1).click();
  const [, first, second, added] = tab.containerEl.rows;
  const [prefix, vault] = added.fields;
  await prefix.change(" a:\tb ");
  await vault.change(" new vault ");
  assert.equal(prefix.value, "ab");
  await Promise.all([first.click(), second.click(), first.click()]);
  assert.deepEqual(plugin.data, { prefixes: [{ prefix: "ab", vault: "new vault" }] });
  await workspace.openLinkText("ab:note", "");
  assert.deepEqual(opened, ["obsidian://open?vault=new%20vault&file=note"]);
});

test("unload restores the original", async (t) => {
  const { plugin, workspace, original } = await load(t);
  assert.notEqual(workspace.openLinkText, original);
  plugin.unload();
  assert.equal(workspace.openLinkText, original);
});

test("a later wrapper survives unload and our wrapper becomes inert", async (t) => {
  const { plugin, workspace, opened } = await load(t);
  const ours = workspace.openLinkText;
  const later = function (...args) { return ours.apply(this, args); };
  workspace.openLinkText = later;
  plugin.unload();
  assert.equal(workspace.openLinkText, later);
  assert.equal(await workspace.openLinkText("img:name", ""), "original");
  assert.deepEqual(opened, []);
});

function anchor(attrs) {
  const classes = new Set(["internal-link", "is-unresolved"]);
  return {
    classes, attrs,
    classList: { add: (name) => classes.add(name) },
    getAttribute: (key) => attrs[key] ?? null,
    setAttribute: (key, value) => { attrs[key] = value; },
  };
}

test("reading view decorates configured links with vault and hover title only", async (t) => {
  const { plugin } = await load(t);
  const links = [
    anchor({ "data-href": "IMG:folder/photo.jpg#part|alias", href: "#" }),
    anchor({ href: "notes:Plan" }),
    ...["photo.jpg", "other:photo", "img:#part", null].map((href) => anchor({ href })),
  ];
  plugin.process({ querySelectorAll(selector) {
    assert.equal(selector, "a.internal-link");
    return links;
  } });
  for (const [i, vault] of ["image-vault", "main-vault"].entries()) {
    assert.ok(links[i].classes.has("cross-vault-link"));
    assert.ok(links[i].classes.has("is-unresolved"));
    assert.equal(links[i].attrs["data-cross-vault"], vault);
    assert.equal(links[i].attrs.title, "Vault: " + vault);
  }
  for (const link of links.slice(2)) {
    assert.equal(link.classes.size, 2);
    assert.equal(link.attrs.title, undefined);
    assert.equal(link.attrs["data-cross-vault"], undefined);
  }
});

function editorView(text, live = true, from = 0) {
  return {
    visibleRanges: [{ from, to: text.length }],
    state: {
      doc: {
        lineAt(pos) {
          const end = text.indexOf("\n", pos);
          return { from: text.lastIndexOf("\n", pos - 1) + 1, to: end < 0 ? text.length : end };
        },
      },
      sliceDoc: (start, end) => text.slice(start, end),
      field(key) {
        if (key === obsidianStub.editorInfoField) return this.editorInfo;
        assert.equal(key, obsidianStub.editorLivePreviewField);
        return live;
      },
      tree: { resolveInner(pos) {
        const code = text.slice(pos).startsWith("img:code");
        return { name: code ? "inline-code" : "hmd-internal-link" };
      } },
    },
  };
}

test("clicks and both views agree on a link path with surrounding whitespace", async (t) => {
  const { plugin, workspace, opened, lookups } = await load(t);
  const text = " img:photo.jpg  ";
  await workspace.openLinkText(text, "source.md");
  assert.deepEqual(lookups, [["img:photo.jpg", "source.md"]]);
  assert.deepEqual(opened, ["obsidian://open?vault=image-vault&file=photo.jpg"]);

  const link = anchor({ "data-href": text });
  plugin.process({ querySelectorAll: () => [link] });
  assert.equal(link.attrs["data-cross-vault"], "image-vault");
  const view = editorView("[[" + text + "]]");
  const marks = plugin.editor.decorations(new plugin.editor.View(view));
  assert.equal(marks.length, 1);
  assert.equal(marks[0].attributes["data-cross-vault"], "image-vault");
});

test("composed and decomposed prefixes agree across clicks and both views", async (t) => {
  const { plugin, workspace, opened } = await load(t, {
    prefixes: [{ prefix: "が", vault: "image-vault" }],
  });
  const text = "か\u3099:photo.jpg";
  await workspace.openLinkText(text, "source.md");
  const link = anchor({ "data-href": text.normalize("NFC") });
  plugin.process({ querySelectorAll: () => [link] });
  const view = editorView("[[" + text + "]]");
  const marks = plugin.editor.decorations(new plugin.editor.View(view));
  assert.deepEqual(opened, ["obsidian://open?vault=image-vault&file=photo.jpg"]);
  assert.equal(link.attrs["data-cross-vault"], "image-vault");
  assert.deepEqual(marks.map((mark) => mark.attributes["data-cross-vault"]), ["image-vault"]);
});

test("both views check the source path and leave locally resolved links unmarked", async (t) => {
  const { plugin, lookups } = await load(t, settings, ["notes:Plan"]);
  const text = "notes:Plan#Details|alias";
  const link = anchor({ "data-href": text });
  plugin.process({ querySelectorAll: () => [link] }, { sourcePath: "reading.md" });
  const view = editorView("[[" + text + "]]");
  view.file = { path: "editing.md" };
  view.state.editorInfo = { file: { path: "fallback.md" } };
  const marks = plugin.editor.decorations(new plugin.editor.View(view));
  assert.deepEqual(lookups, [["notes:Plan", "reading.md"], ["notes:Plan", "editing.md"]]);
  assert.equal(link.classes.has("cross-vault-link"), false);
  assert.equal(link.attrs["data-cross-vault"], undefined);
  assert.equal(link.attrs.title, undefined);
  assert.deepEqual(marks, []);

  delete view.file;
  assert.deepEqual(plugin.editor.decorations(new plugin.editor.View(view)), []);
  assert.deepEqual(lookups.at(-1), ["notes:Plan", "fallback.md"]);
});

test("an escaped alias separator cannot supply a missing target name", async (t) => {
  const { plugin, workspace, opened, calls } = await load(t);
  const text = "img:\\|caption";
  await workspace.openLinkText(text, "source.md");
  const link = anchor({ href: text });
  plugin.process({ querySelectorAll: () => [link] });
  const view = editorView("[[" + text + "]]");
  const marks = plugin.editor.decorations(new plugin.editor.View(view));
  assert.deepEqual(opened, []);
  assert.deepEqual(calls[0].args, [text, "source.md"]);
  assert.equal(link.classes.has("cross-vault-link"), false);
  assert.deepEqual(marks, []);
});

test("escaped separators preserve the file and heading and mark only the alias", async (t) => {
  const { plugin, workspace, opened } = await load(t);
  await workspace.openLinkText("img:photo.jpg\\|caption", "");
  await workspace.openLinkText("notes:folder/Plan#Details\\|summary", "");
  assert.deepEqual(opened, [
    "obsidian://open?vault=image-vault&file=photo.jpg",
    "obsidian://open?vault=main-vault&file=Plan%23Details",
  ]);
  const text = "[[notes:folder/Plan#Details\\|summary]]";
  const marks = plugin.editor.decorations(new plugin.editor.View(editorView(text)));
  assert.deepEqual(marks.map(({ from, to }) => text.slice(from, to)), ["summary"]);
});

test("Live Preview keeps single brackets in aliases and headings and separates adjacent links", async (t) => {
  const { plugin } = await load(t);
  const text = "[[notes:Plan|Plan [draft] today]][[notes:Plan#Phase [A] review]]";
  const marks = plugin.editor.decorations(new plugin.editor.View(editorView(text)));
  assert.deepEqual(marks.map(({ from, to }) => text.slice(from, to)), [
    "Plan [draft] today", "notes:Plan#Phase [A] review",
  ]);
});

test("Live Preview restarts at a nested opening pair and never spans lines", async (t) => {
  const { plugin } = await load(t);
  const text = "[[notes:outer|before [[img:inner]] after]] [[notes:broken\nline]] [[img:code|[draft] text]]";
  const marks = plugin.editor.decorations(new plugin.editor.View(editorView(text)));
  assert.deepEqual(marks.map(({ from, to }) => text.slice(from, to)), ["img:inner"]);
});

test("Live Preview marks only visible wiki links and targets the visible alias", async (t) => {
  const { plugin } = await load(t);
  const text = "[[img:offscreen]]\n[[IMG:x.jpg#h|caption]] [[notes:Plan]] [[other:x]] " +
    "[[plain]] [[img:]] ![[img:embed]] [[img:code]]";
  const view = editorView(text, true, text.indexOf("caption"));
  view.visibleRanges[0].to = text.indexOf("]] [[notes");
  view.visibleRanges.push({ from: text.indexOf("[[notes"), to: text.length });
  const marks = plugin.editor.decorations(new plugin.editor.View(view));
  assert.deepEqual(marks.map(({ from, to }) => text.slice(from, to)), ["caption", "notes:Plan"]);
  assert.equal(marks[0].class, "cross-vault-link");
  assert.deepEqual(marks[0].attributes, { "data-cross-vault": "image-vault", title: "Vault: image-vault" });
  assert.equal(marks[1].attributes.title, "Vault: main-vault");
});

test("Live Preview refreshes the hover destination on return from settings", async (t) => {
  const { plugin } = await load(t);
  const view = editorView("[[img:name]]");
  const instance = new plugin.editor.View(view);
  plugin.tab.display();
  await plugin.tab.containerEl.rows[1].fields[1].change("archive");
  instance.update({ view, state: view.state, startState: view.state, focusChanged: true });
  assert.equal(instance.decorations[0].attributes.title, "Vault: archive");
});

test("editor recomputes after scrolling, edits, syntax parsing and source mode changes", async (t) => {
  const { plugin } = await load(t);
  const text = "[[img:name]]";
  const view = editorView(text, false);
  const instance = new plugin.editor.View(view);
  const update = (next, flags = {}) => {
    const startState = view.state;
    Object.assign(view, next);
    instance.update({ view, startState, state: view.state, ...flags });
    return instance.decorations.length;
  };
  assert.equal(instance.decorations.length, 0);
  const live = editorView(text);
  live.state.tree = view.state.tree;
  assert.equal(update(live), 1);
  assert.equal(update({ visibleRanges: [] }, { viewportChanged: true }), 0);
  assert.equal(update(live, { viewportChanged: true }), 1);
  assert.equal(update(editorView("[[new]]"), { docChanged: true }), 0);
  const parsing = editorView(text);
  parsing.state.tree = { resolveInner: () => ({ name: "" }) };
  assert.equal(update(parsing, { docChanged: true }), 0);
  assert.equal(update(editorView(text)), 1);
  assert.equal(update(editorView(text, false)), 0);
});

test("missing editor module leaves opening and reading view available", async (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  const { workspace, plugin, opened } = await load(t, settings, [], false);
  assert.equal(warn.mock.callCount(), 1);
  assert.equal(typeof plugin.process, "function");
  await workspace.openLinkText("img:name", "");
  assert.deepEqual(opened, ["obsidian://open?vault=image-vault&file=name"]);
});
