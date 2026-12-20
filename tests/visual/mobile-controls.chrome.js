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
  </section>
  <div class="media-work-relations-editor">
    ${["系列（单选）","系列继承 · 自动","直接加入","相关作品（双向）"].map((label,i) =>
      '<div class="media-work-relation-row"><span class="media-work-relation-label">'+label+'</span>'+
      '<div class="media-work-relation-values"><span class="media-work-relation-placeholder">未设置</span></div>'+
      (i === 1 ? '' : '<button class="media-work-relation-action fixture-action">'+(i ? '添加' : '选择')+'</button>')+'</div>').join("")}
  </div>
  <section class="media-work-gallery">
    <div class="media-gallery-toolbar"><span class="media-gallery-count">120 张 · 12 组</span>
      <div class="media-gallery-actions"><button class="media-gallery-add">导入图片</button><button class="media-gallery-add">导入图组</button><button class="media-gallery-add">新建图组</button></div></div>
    <div class="media-gallery-group"><div class="media-gallery-group-header">
      <span class="media-gallery-group-toggle" role="button">⌄</span>
      <span class="media-gallery-group-name">2026-11-06 17:52:13 VeryLongUnbrokenGroupNameWithoutSpaces</span>
      <span class="media-gallery-group-count">120 张</span><div class="media-gallery-group-actions">
      ${["✓","↗","✎","×"].map(x => '<button class="media-gallery-group-action">'+x+'</button>').join("")}</div></div>
      <div class="media-gallery-actions"><span>已选 120 张</span>
      ${["取消全选","移动到…","删除","取消"].map(x => '<button class="media-gallery-add">'+x+'</button>').join("")}</div>
      <div class="media-gallery-grid"><div class="media-gallery-card"><div class="media-gallery-card-actions">
      ${["设为封面","移动到…","移除"].map(x => '<button class="media-gallery-action">'+x+'</button>').join("")}</div></div></div>
    </div>
  </section>
  ${["media-review-app","media-health-page","media-collection-frame","media-collection-index-app","media-experience-detail"].map(cls =>
    '<section class="'+cls+'"><button class="fixture-action">编辑</button></section>').join("")}
  <section style="width:min(100%,330px)">
    <div class="media-collection-index-app is-compact-pane">
      <aside class="media-collection-index-sidebar">合集</aside>
      <div class="media-collection-index-panel"><div class="media-collection-index-mobile-back">返回</div>详情</div>
    </div>
  </section></main>`;

const cases = [];
for (const width of [320, 375, 430, 852]) {
  for (const theme of ["light", "dark"]) cases.push({ width, theme, phone: true, overlay: true });
}
for (const width of [393, 1280]) {
  for (const overlay of [false, true]) cases.push({ width, theme: "light", phone: false, overlay });
}

for (const width of [600, 768, 1024]) {
  for (const theme of ["light", "dark"]) cases.push({ width, theme, tablet: true, overlay: true });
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
      (c.phone ? ' is-mobile is-phone is-floating-nav' : c.tablet ? ' is-mobile is-tablet is-floating-nav' : '') + '" data-media-library-theme="' + c.theme + '">' + markup;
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
    const steps = targets.filter(t => t.selector === ".media-progress-step");
    const amount = targets.find(t => t.selector === ".media-progress-number");
    const separated = steps[0].x + steps[0].width <= amount.x && amount.x + amount.width <= steps[1].x;
    const clearance = parseFloat(view.getComputedStyle(doc.querySelector(".markdown-preview-sizer")).paddingBlockEnd);
    const lines = [...doc.querySelector(".media-category-card-copy").children].map(e => e.getBoundingClientRect());
    const stacked = lines.every((b,i) => b.height > 0 && (!i || b.top >= lines[i-1].bottom));
    const buttons = [...doc.querySelectorAll(".media-work-gallery button,.media-gallery-group-toggle,.fixture-action")];
    const small = buttons.filter(el => el.offsetWidth < 44 || el.offsetHeight < 44).map(el => el.className);
    const visible = view.getComputedStyle(doc.querySelector(".media-gallery-card-actions")).opacity === "1";
    const index = doc.querySelector(".is-compact-pane");
    const shown = selector => index.querySelector(selector).getClientRects().length > 0;
    const listOnly = shown("aside") && !shown(".media-collection-index-panel");
    index.classList.add("is-mobile-detail");
    const detailOnly = !shown("aside") && shown(".media-collection-index-mobile-back");
    const relations = [...doc.querySelectorAll(".media-work-relation-row")];
    const relationsFit = relations.length === 4 && relations.every(row => {
      const rect = row.getBoundingClientRect();
      return [...row.children].every(child => {
        const box = child.getBoundingClientRect();
        return box.width > 0 && box.left >= rect.left - 1 && box.right <= rect.right + 1;
      });
    });
    rows.push({ ...c, relationsFit, separated, listOnly, detailOnly, small, visible, stacked, targets, clearance, fits: doc.documentElement.scrollWidth <= c.width });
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
  for (const c of rows.filter(x => x.overlay)) {
    assert.ok(c.relationsFit, c.width + " relationship labels or buttons outside their rows");
    assert.ok(c.listOnly && c.detailOnly, c.width + " split-pane list/detail visibility");
  }
  for (const c of rows.filter(x => x.tablet || x.phone)) {
    assert.deepEqual(c.small, [], c.width + " undersized: " + c.small.join(", "));
    assert.ok(c.visible, c.width + " touch actions hidden");
    assert.ok(c.fits, c.width + " overflow");
  }
  for (const c of rows.filter(x => x.phone || x.tablet)) {
    assert.ok(c.separated, c.width + " progress controls overlap");
    assert.ok(c.clearance >= 64, "space for the floating Obsidian toolbar");
    assert.ok(c.fits, `${c.width}/${c.theme} has horizontal overflow`);
    for (const target of c.targets) {
      const { selector, index, width, height, field, fontSize } = target;
      const label = `${c.width}/${c.theme} ${selector}[${index}]`;
      assert.ok(width >= 44 && height >= 44, `${label}: ${width}×${height}, expected at least 44×44`);
      if (field) assert.ok(fontSize >= 16, `${label}: ${fontSize}px risks iOS input zoom`);
    }
    if (c.phone) assert.ok(c.stacked, "category title, metadata, status and progress must remain visible and separate");
  }
  for (const width of [393, 1280]) {
    const [a, b] = rows.filter(x => !x.phone && !x.tablet && x.width === width);
    assert.equal(a.clearance, b.clearance, "overlay changed desktop bottom spacing");
    assert.deepEqual(a.targets, b.targets, "overlay changed desktop controls");
  }
  console.log("8 phone and 6 tablet layouts checked; desktop geometry unchanged at 2 widths.");
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
