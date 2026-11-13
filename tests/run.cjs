// Loads Style Spy into Chromium and checks every "done when" item.
//   node tests/run.cjs
// 1. Five live websites: opens the popup on each, saves a screenshot, and checks its answer against the page itself
//    (the most common pixel colour of a screenshot, and the computed font of the h1 and body text).
// 2. Saves a kit per site, closes Chrome, reopens the same profile and checks the kits are still there.
// 3. Pastes an exported kit into a plain page and checks the page picks it up.
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const os = require("os");

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "tests", "results");
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

// test copy: host access so the popup can be opened as a page, and an empty worker so we can read the extension id
const EXT = fs.mkdtempSync(path.join(os.tmpdir(), "spy-ext-"));
fs.cpSync(path.join(ROOT, "extension"), EXT, { recursive: true });
const man = JSON.parse(fs.readFileSync(path.join(EXT, "manifest.json")));
man.host_permissions = ["<all_urls>"];
man.background = { service_worker: "test-bg.js" };
fs.writeFileSync(path.join(EXT, "manifest.json"), JSON.stringify(man));
fs.writeFileSync(path.join(EXT, "test-bg.js"), "");
const PROFILE = fs.mkdtempSync(path.join(os.tmpdir(), "spy-prof-"));

const SITES = [
  { name: "hackernews", url: "https://news.ycombinator.com/" },
  { name: "stripe", url: "https://stripe.com/" },
  { name: "linear", url: "https://linear.app/" },
  { name: "github", url: "https://github.com/features/copilot" },
  { name: "bill-book", url: "https://bill-book-jade.vercel.app/" },
];

const launch = () =>
  chromium.launchPersistentContext(PROFILE, {
    headless: true, channel: "chromium", ignoreHTTPSErrors: true,
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
  });

async function extId(ctx) {
  let [sw] = ctx.serviceWorkers();
  if (!sw) sw = await ctx.waitForEvent("serviceworker");
  return sw.url().split("/")[2];
}

// most common colour in a screenshot, ignoring tiny differences: a check that doesn't use Style Spy at all
let blank;
async function dominantPixel(page, file) {
  await page.screenshot({ path: file });
  if (!blank || blank.isClosed()) blank = await page.context().newPage(); // a blank page, so the site's security policy can't interfere
  return blank.evaluate(async (b64) => {
    const img = new Image();
    img.src = "data:image/png;base64," + b64;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = 160; c.height = 100;
    const g = c.getContext("2d");
    g.drawImage(img, 0, 0, 160, 100);
    const d = g.getImageData(0, 0, 160, 100).data;
    const n = new Map();
    for (let i = 0; i < d.length; i += 4) {
      const k = [d[i], d[i + 1], d[i + 2]].map((v) => Math.round(v / 8) * 8).join(",");
      n.set(k, (n.get(k) || 0) + 1);
    }
    const [k, count] = [...n.entries()].sort((a, b) => b[1] - a[1])[0];
    return { rgb: k.split(",").map(Number), share: count / 16000 };
  }, fs.readFileSync(file).toString("base64"));
}

const toRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const close = (a, b, tol = 20) => a.every((v, i) => Math.abs(v - b[i]) <= tol);

(async () => {
  let ctx = await launch();
  const id = await extId(ctx);
  const report = [];

  for (const site of SITES) {
    const r = { site: site.name, url: site.url };
    try {
      const page = await ctx.newPage();
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(site.url, { waitUntil: "domcontentloaded", timeout: 60000 });
      await page.waitForTimeout(3500);
      // independent check
      const pix = await dominantPixel(page, path.join(OUT, `${site.name}.page.png`));
      const truth = await page.evaluate(() => {
        const font = (el) => {
          if (!el) return null;
          const cs = getComputedStyle(el);
          return { family: cs.fontFamily.split(",")[0].replace(/["']/g, "").trim(), stack: cs.fontFamily.toLowerCase(), weight: cs.fontWeight, size: cs.fontSize };
        };
        const h = [...document.querySelectorAll("h1, h2")].find((e) => e.getBoundingClientRect().height > 0);
        const p = [...document.querySelectorAll("p, li, td")].find((e) => e.innerText && e.innerText.trim().length > 30 && e.getBoundingClientRect().height > 0);
        return { heading: font(h), body: font(p) };
      });

      const popup = await ctx.newPage();
      await popup.goto(`chrome-extension://${id}/popup.html`);
      const tid = await popup.evaluate(async (u) => (await chrome.tabs.query({})).find((t) => t.url && t.url.startsWith(u.slice(0, 22))).id, site.url);
      await popup.goto(`chrome-extension://${id}/popup.html?tab=${tid}`);
      await popup.setViewportSize({ width: 380, height: 640 });
      await popup.waitForSelector(".sw", { timeout: 30000 });
      await popup.screenshot({ path: path.join(OUT, `${site.name}.popup.png`), fullPage: true });
      const found = await popup.evaluate(() => found);

      // click a swatch and a font row: both should copy
      await popup.click(".sw");
      const copiedHex = await popup.evaluate(() => window.__lastCopied);
      await popup.click(".font");
      const copiedFont = await popup.evaluate(() => window.__lastCopied);
      // save the kit
      await popup.fill("#kitName", site.name === "bill-book" ? "Bill Book (mine)" : site.name[0].toUpperCase() + site.name.slice(1));
      await popup.click("#saveForm button");
      await popup.waitForTimeout(300);

      const top = found.colors[0];
      const bgRole = found.roles.background;
      Object.assign(r, {
        colours: found.colors.map((c) => `${c.hex} ${Math.round(c.share * 100)}%`).join(", "),
        roles: found.roles,
        fonts: found.families.map((f) => `${f.family} (${f.weights.join("/")}; ${f.sizes.slice(0, 5).join("/")}px)`).join(" · "),
        check_dominant_pixel: `rgb(${pix.rgb}) covers ${Math.round(pix.share * 100)}% of the screenshot`,
        check_background_matches: close(toRgb(bgRole || top.hex), pix.rgb, 24),
        check_heading_font: truth.heading ? `${truth.heading.family} ${truth.heading.weight} ${truth.heading.size}` : "no h1/h2",
        check_heading_found: !truth.heading || found.families.some((f) => truth.heading.stack.includes(f.family.toLowerCase())),
        check_body_font: truth.body ? `${truth.body.family} ${truth.body.weight} ${truth.body.size}` : "no paragraph",
        check_body_found: !truth.body || found.families.some((f) => truth.body.stack.includes(f.family.toLowerCase())),
        click_copies_colour: copiedHex === top.hex,
        click_copies_font: /font-family/.test(copiedFont || ""),
      });
      await popup.close();
      await page.close();
    } catch (e) {
      r.error = e.message.split("\n")[0];
    }
    report.push(r);
    console.log(JSON.stringify(r));
  }

  // restart Chrome with the same profile
  await ctx.close();
  ctx = await launch();
  await extId(ctx);
  const lib = await ctx.newPage();
  await lib.setViewportSize({ width: 1180, height: 900 });
  await lib.goto(`chrome-extension://${id}/kits.html`);
  await lib.waitForTimeout(4000);
  const kits = await lib.evaluate(() => new Promise((r) => chrome.storage.local.get({ kits: [] }, (s) => r(s.kits))));
  await lib.screenshot({ path: path.join(OUT, "library-after-restart.png"), fullPage: true });
  const restart = { kitsAfterRestart: kits.map((k) => k.name), survived: kits.length === report.filter((r) => !r.error).length };
  console.log(JSON.stringify(restart));

  // paste a kit into a plain page
  const pasted = [];
  for (const k of kits.slice(0, 5)) {
    const css = await lib.evaluate((kit) => StyleSpyKit.toCSS(kit), k);
    const slug = k.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    fs.writeFileSync(path.join(OUT, `${slug}.css`), css);
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Plain page</title><style>\n${css}\n</style></head><body style="margin:0;padding:32px 40px">
<h1>Plain page, one paste</h1><p>This page had no styles at all. Only the ${k.name} kit's CSS was pasted into a style tag, and the page took on its background, text colour, fonts, links (<a href="#">like this</a>) and buttons.</p><p><button>Get started</button></p></body></html>`;
    const p = await ctx.newPage();
    await p.setViewportSize({ width: 900, height: 420 });
    await p.setContent(html);
    await p.waitForTimeout(800);
    await p.screenshot({ path: path.join(OUT, `${slug}.plain-page.png`) });
    const got = await p.evaluate(() => {
      const b = getComputedStyle(document.body), h = getComputedStyle(document.querySelector("h1")), btn = getComputedStyle(document.querySelector("button"));
      return { bg: b.backgroundColor, color: b.color, bodyFont: b.fontFamily, headFont: h.fontFamily, button: btn.backgroundColor };
    });
    const rgb = (h) => (h ? `rgb(${toRgb(h).join(", ")})` : null);
    pasted.push({
      kit: k.name,
      background: got.bg === rgb(k.roles.background),
      text: got.color === rgb(k.roles.text),
      bodyFont: !k.fonts.body || got.bodyFont.toLowerCase().includes(k.fonts.body.family.toLowerCase()),
      headingFont: !k.fonts.heading || got.headFont.toLowerCase().includes(k.fonts.heading.family.toLowerCase()),
      button: !k.roles.accent || got.button === rgb(k.roles.accent),
    });
    await p.close();
  }
  console.log(JSON.stringify(pasted));
  fs.writeFileSync(path.join(OUT, "summary.json"), JSON.stringify({ sites: report, restart, pasted }, null, 2));
  await ctx.close();
})();
