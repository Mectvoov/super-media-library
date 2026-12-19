#!/usr/bin/env node
"use strict";

// Local Chrome layout smoke test. No Obsidian writes, npm dependencies, or device claims.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const root = path.resolve(__dirname, "../..");
const read = rel => fs.readFileSync(path.join(root, rel), "utf8");
const baseline = read(".obsidian/snippets/media-library.css");
const mobile = read("媒体库/视图/主题/mobile.css");
const controls = `
  <main class="markdown-preview-sizer"><div class="media-library-nav-shell"><div class="media-library-nav-row">
    <nav class="media-library-primary-nav"><a class="media-library-nav-link" href="#home">首页</a></nav>
    <div class="media-library-nav-actions"><button class="media-library-nav-add">+</button></div>
  </div></div>
  <div class="media-search-app"><div class="media-search-panel">
    <div class="media-search-box"><span class="media-search-box-icon"></span>
      <input type="search" aria-label="搜索"><button class="media-search-clear">×</button>
    </div>
    <div class="media-search-secondary-filters"><select><option>全部状态</option></select>
      <select><option>全部评分</option></select><button class="media-search-favorite">仅收藏</button>
    </div>
  </div></div>
  <div class="media-library-note"><div class="callout" data-callout="media-control">
    <span class="media-progress-row"><strong class="media-progress-label">进度</strong>
      <span class="media-progress-control">
        <button class="media-progress-step">−</button><input class="media-progress-number" type="number">
        <span class="media-progress-suffix">/ 120000 页</span><button class="media-progress-step">+</button>
        <span class="media-progress-track"></span><output class="media-progress-output">100%</output>
        <button class="media-progress-complete">标记完成</button><span class="media-progress-hint">已保存</span>
      </span>
    </span>
  </div></div>
  <section class="media-category-page">
    <div class="media-category-toolbar">
      <div class="media-category-filters">${["全部","待体验","进行中","暂停","已完成","高分"].map(label =>
        '<button><span>'+label+'</span><span class="media-category-filter-count">1000</span></button>').join("")}</div>
      <div class="media-category-tools">
        <div class="media-category-search"><span class="media-category-tool-icon"></span><input type="search"></div>
        <div class="media-category-sort"><span>排序：</span><select><option>最近加入</option></select></div>
        <div class="media-category-view-switch"><button>▦</button><button>☰</button></div>
      </div>
    </div>
    <div class="media-category-gallery is-list"><a class="media-category-card">
      <div class="media-category-cover"></div><div class="media-category-card-copy">
        <div class="media-category-card-title">一部很长很长的电影：TheLongUnbrokenTitleForMobileLayout</div>
        <div class="media-category-card-secondary">2026 · 电影</div>
        <div class="media-category-card-status"><span>进行中</span><span class="media-category-rating">★ 4.5</span></div>
        <div class="media-category-progress"><span class="media-category-progress-track"></span><span>12 / 24</span></div>
      </div>
    </a></div>
  </section></main>`;

const cases = [];
for (const width of [320, 375, 430, 852]) {
  for (const theme of ["light", "dark"]) cases.push({ width, theme, phone: true, overlay: true });
}
for (const width of [393, 1280]) {
  for (const overlay of [false, true]) cases.push({ width, theme: "light", phone: false, overlay });
}

const source = value => JSON.stringify(value).replace(/</g, "\\u003c");
const fixture = `<!doctype html><meta charset="utf-8"><pre id="result"></pre><script>
(async () => {
  const cases = ${source(cases)}, base = ${source(baseline)}, mobile = ${source(mobile)}, markup = ${source(controls)};
  const rows = [];
  for (const c of cases) {
    const frame = document.createElement("iframe");
    frame.style.cssText = "display:block;border:0;width:" + c.width + "px;height:600px";
    const loaded = new Promise(resolve => frame.onload = resolve);
    frame.srcdoc = '<!doctype html><meta charset="utf-8"><style>' +
      ':root{--font-ui-small:12px;--font-ui-medium:14px}body{margin:0;padding:8px}*{box-sizing:border-box}' +
      base + (c.overlay ? mobile : "") + '</style><body class="theme-' + c.theme +
      (c.phone ? ' is-mobile is-phone is-floating-nav' : '') + '" data-media-library-theme="' + c.theme + '">' + markup;
    document.body.appendChild(frame);
    await loaded;
    const doc = frame.contentDocument, view = frame.contentWindow;
    const selectors = ['.media-library-nav-add','.media-search-box input','.media-search-clear',
      '.media-search-secondary-filters select','.media-search-favorite','.media-progress-step',
      '.media-progress-number','.media-progress-complete','.media-category-toolbar button',
      '.media-category-search input','.media-category-sort select'];
    const targets = selectors.flatMap(selector => {
      const matches = [...doc.querySelectorAll(selector)];
      if (!matches.length) throw new Error("Missing fixture control: " + selector);
      return matches.map((element, index) => {
        const { width, height, x, y } = element.getBoundingClientRect();
        return {
          selector, index, width, height, x, y,
          field: element.matches("input, select"),
          fontSize: parseFloat(view.getComputedStyle(element).fontSize)
        };
      });
    });
    const clearance = parseFloat(view.getComputedStyle(doc.querySelector(".markdown-preview-sizer")).paddingBlockEnd);
    const lines = [...doc.querySelector(".media-category-card-copy").children].map(e => e.getBoundingClientRect());
    const stacked = lines.every((b,i) => b.height > 0 && (!i || b.top >= lines[i-1].bottom));
    rows.push({ ...c, stacked, targets, clearance, fits: doc.documentElement.scrollWidth <= c.width });
    frame.remove();
  }
  document.getElementById("result").textContent = JSON.stringify(rows);
})().catch(e => { document.getElementById("result").textContent = String(e); });
</script>`;

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sml-phone-layout-"));
try {
  const file = path.join(dir, "check.html");
  fs.writeFileSync(file, fixture);
  const chrome = process.env.CHROME_BIN || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
  const result = spawnSync(chrome, ["--headless", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
    "--user-data-dir=" + path.join(dir, "profile"), "--virtual-time-budget=4000", "--dump-dom",
    require("node:url").pathToFileURL(file).href], { encoding: "utf8", timeout: 30000 });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  const output = result.stdout.match(/<pre id="result">([^<]+)<\/pre>/);
  assert.ok(output, "Chrome did not return layout measurements");
  const rows = JSON.parse(output[1]);
  assert.equal(rows.length, cases.length);
  for (const c of rows.filter(x => x.phone)) {
    assert.ok(c.clearance >= 64, "space for the floating Obsidian toolbar");
    assert.ok(c.fits, `${c.width}/${c.theme} has horizontal overflow`);
    for (const target of c.targets) {
      const { selector, index, width, height, field, fontSize } = target;
      const label = `${c.width}/${c.theme} ${selector}[${index}]`;
      assert.ok(width >= 44 && height >= 44, `${label}: ${width}×${height}, expected at least 44×44`);
      if (field) assert.ok(fontSize >= 16, `${label}: ${fontSize}px risks iOS input zoom`);
    }
    assert.ok(c.stacked, "category title, metadata, status and progress must remain visible and separate");
  }
  for (const width of [393, 1280]) {
    const [a, b] = rows.filter(x => !x.phone && x.width === width);
    assert.equal(a.clearance, b.clearance, "overlay changed desktop bottom spacing");
    assert.deepEqual(a.targets, b.targets, "overlay changed desktop controls");
  }
  console.log("8 phone layouts checked; desktop geometry unchanged at 2 widths.");
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
