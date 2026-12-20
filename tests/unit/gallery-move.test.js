const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const source = require("node:fs").readFileSync(require("node:path").join(__dirname, "../../媒体库/视图/作品图库/view.js"), "utf8");

test("gallery move preserves the original, avoids collisions and updates cover and gallery", async () => {
  const path = "work/A/a.jpg";
  const file = { path, name: "a.jpg", basename: "a", extension: "jpg" };
  const files = new Map([[path, file], ["work/B/a.jpg", {}], ["note", {}]]);
  const fm = { cover: "[[" + path + "]]" };
  const app = {
    vault: { getAbstractFileByPath: p => files.get(p) },
    fileManager: {
      async renameFile(item, dest) {
        assert.equal(item, file);
        assert.ok(!files.has(dest));
        files.delete(item.path);
        item.path = dest;
        files.set(dest, item);
      },
      async processFrontMatter(note, change) { change(fm); }
    }
  };
  const move = vm.runInNewContext(source.slice(source.indexOf("const uniquePath ="), source.indexOf("// 扫描作品目录")) + source.slice(source.indexOf("const changeImages ="), source.indexOf("const selected = new Map")) + "\nmoveImage", {
    app, currentWorkPath: "note", workFolder: "work", scope: { isDisposed: () => false },
    scanGroupFolders: () => ["A", "B"], groupOf: p => p.split("/")[1],
    scanGallery: () => [file.path, "work/B/a.jpg"], runSerialized: fn => fn(),
    showNotice() {}, notifyPeerPanes() {}, refreshPoster() {}, groupLabel: s => s
  });
  await move(path, file, "A");
  await move(path, file, "missing");
  assert.equal(file.path, path);
  await move(path, file, "B");
  assert.match(file.path, /^work\/B\/a.+\.jpg$/);
  assert.equal(fm.cover, "[[" + file.path + "]]");
  assert.deepEqual([...fm.gallery], [fm.cover, "[[work/B/a.jpg]]"]);
  await move(path, file, "B");
});

test("bulk trash skips replacements and syncs surviving images once", async () => {
  const files = new Map([["note", {}], ["work/A/a.jpg", {}], ["work/A/b.jpg", {}]]);
  const selected = [...files].slice(1);
  files.set(selected[1][0], {});
  const fm = { cover: "[[work/A/a.jpg]]" };
  let writes = 0;
  const app = {
    vault: { getAbstractFileByPath: p => files.get(p) },
    fileManager: {
      async trashFile(file) { assert.equal(file, selected[0][1]); files.delete(selected[0][0]); },
      async processFrontMatter(note, change) { writes++; change(fm); }
    }
  };
  const change = vm.runInNewContext(source.slice(source.indexOf("const changeImages ="), source.indexOf("const moveImage =")) + "\nchangeImages", {
    app, currentWorkPath: "note", scope: { isDisposed: () => false },
    scanGallery: () => [...files.keys()].slice(1), runSerialized: fn => fn(),
    showNotice() {}, notifyPeerPanes() {}
  });
  await change(selected, null);
  assert.equal(writes, 1);
  assert.deepEqual([...fm.gallery], ["[[work/A/b.jpg]]"]);
  assert.ok(!fm.cover);
});

test("select all and deselect all stay within the active group", () => {
  const selected = new Map();
  const galleryLinks = ["A/1.jpg", "B/2.jpg", "A/3.jpg"];
  const context = {
    galleryLinks, selected, choosing: "A", groupOf: path => path.split("/")[0],
    app: { vault: { getAbstractFileByPath: path => ({ path }) } }, render() {}
  };
  const toggle = vm.runInNewContext(source.slice(source.indexOf("const selectionPaths ="), source.indexOf("const bar =")) +
    source.slice(source.indexOf("const toggleAll ="), source.indexOf('all.addEventListener("click"')) + "\ntoggleAll", context);
  toggle();
  assert.deepEqual([...selected.keys()], ["A/1.jpg", "A/3.jpg"]);
  toggle();
  assert.equal(selected.size, 0);
  context.choosing = "B";
  toggle();
  assert.deepEqual([...selected.keys()], ["B/2.jpg"]);
});
