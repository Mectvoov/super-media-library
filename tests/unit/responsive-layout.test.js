"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const source = fs.readFileSync(path.join(__dirname, "../../媒体库/视图/主题/view.js"), "utf8");
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const load = new AsyncFunction("dv", "app", "window", "document", source);

test("shared layout coalesces concurrent views, supports popouts and retries failed reads", async () => {
  const doc = () => {
    const styles = [];
    return {
      styles, getElementById: id => styles.find(s => s.id === id),
      createElement: tag => ({ tag }), head: { appendChild: el => styles.push(el) }
    };
  };
  const main = doc(), floating = doc();
  const win = { __mediaLibraryThemeControllers: new Map([["test", { apply() {} }]]) };
  let reads = 0;
  const app = { vault: { getName: () => "test", adapter: {
    async read(file) {
      assert.equal(file, "媒体库/视图/主题/mobile.css");
      if (++reads === 1) throw new Error("simulated sync delay");
      return "/* layout */";
    }
  } } };
  const render = ownerDocument => load({ container: { ownerDocument }, view: async () => {} }, app, win, main);
  await render(main);
  assert.equal(main.styles.length, 0);
  await Promise.all([render(main), render(main), render(floating)]);
  await render(main);
  assert.equal(reads, 3);
  for (const target of [main, floating]) {
    assert.equal(target.styles.length, 1);
    assert.equal(target.styles[0].textContent, "/* layout */");
  }
});
