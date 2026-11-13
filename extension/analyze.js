// Style Spy: reads the page's colours and fonts. Injected only when you open the popup.
// Runs once and returns its findings to the popup; it never sends anything anywhere.
(() => {
  const MAX_ELEMENTS = 6000;

  /* ---------- colour helpers ---------- */
  const parse = (s) => {
    const m = s && s.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[ ,/]+/).filter(Boolean).map(parseFloat);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const hex = (c) => "#" + [c.r, c.g, c.b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
  const dist = (a, b) => Math.sqrt(2 * (a.r - b.r) ** 2 + 4 * (a.g - b.g) ** 2 + 3 * (a.b - b.b) ** 2);
  const sat = (c) => {
    const mx = Math.max(c.r, c.g, c.b), mn = Math.min(c.r, c.g, c.b);
    return mx === 0 ? 0 : (mx - mn) / mx;
  };
  const lum = (c) => {
    const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };

  const visible = (el, cs) => {
    if (cs.display === "none" || cs.visibility === "hidden" || +cs.opacity === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };

  /* ---------- 1. backgrounds: what you actually see, sampled on a grid over the viewport ---------- */
  const bgVotes = new Map(); // hex -> {c, w}
  const vote = (map, c, w, role) => {
    if (!c || c.a < 0.5 || w <= 0) return;
    const k = hex(c);
    const e = map.get(k) || { c, w: 0, roles: {} };
    e.w += w;
    e.roles[role] = (e.roles[role] || 0) + w;
    map.set(k, e);
  };
  const opaqueBg = (el) => {
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const c = parse(getComputedStyle(n).backgroundColor);
      if (c && c.a >= 0.5) return c;
    }
    const b = parse(getComputedStyle(document.body).backgroundColor);
    return b && b.a >= 0.5 ? b : { r: 255, g: 255, b: 255, a: 1 };
  };
  const G = 28;
  let samples = 0;
  for (let i = 0; i < G; i++)
    for (let j = 0; j < G; j++) {
      const x = (innerWidth * (i + 0.5)) / G, y = (innerHeight * (j + 0.5)) / G;
      const el = document.elementFromPoint(x, y);
      if (!el) continue;
      if (el.tagName === "IMG" || el.tagName === "VIDEO" || el.tagName === "CANVAS") continue; // photos aren't the palette
      vote(bgVotes, opaqueBg(el), 1, "background");
      samples++;
    }

  /* ---------- 2. walk the page: text colours, accents and fonts ---------- */
  const textVotes = new Map();
  const accentVotes = new Map();
  const fontUse = new Map(); // "family|weight|size" -> chars
  const familyRole = new Map(); // family -> {heading, body, chars}
  const radii = new Map();
  let walked = 0;

  const loadedFamilies = new Set();
  try {
    for (const f of document.fonts) if (f.status === "loaded") loadedFamilies.add(f.family.replace(/["']/g, "").trim().toLowerCase());
  } catch {}
  const GENERIC = new Set(["serif", "sans-serif", "monospace", "cursive", "fantasy", "system-ui", "ui-sans-serif", "ui-serif", "ui-monospace", "-apple-system", "blinkmacsystemfont", "emoji", "math"]);
  // the first family in the stack that the page actually loaded, else the first named one
  const rendered = (stack) => {
    const fams = stack.split(",").map((s) => s.replace(/["']/g, "").trim()).filter(Boolean);
    return fams.find((f) => loadedFamilies.has(f.toLowerCase())) || fams.find((f) => !GENERIC.has(f.toLowerCase())) || fams[0] || "serif";
  };

  for (const el of document.body ? document.body.querySelectorAll("*") : []) {
    if (walked++ > MAX_ELEMENTS) break;
    if (/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|META|LINK|BR|HEAD)$/.test(el.tagName)) continue;
    const cs = getComputedStyle(el);
    if (!visible(el, cs)) continue;
    let chars = 0;
    for (const n of el.childNodes) if (n.nodeType === 3) chars += n.textContent.trim().length;
    const interactive = el.matches("a, button, [role=button], input[type=submit], input[type=button]");
    if (chars) {
      vote(textVotes, parse(cs.color), chars, "text");
      const fam = rendered(cs.fontFamily);
      const w = Math.round(parseFloat(cs.fontWeight) / 100) * 100 || 400;
      const size = Math.round(parseFloat(cs.fontSize));
      const key = `${fam}|${w}|${size}`;
      fontUse.set(key, (fontUse.get(key) || 0) + chars);
      const fr = familyRole.get(fam) || { heading: 0, body: 0, chars: 0, stack: cs.fontFamily };
      fr.chars += chars;
      if (/^H[1-3]$/.test(el.tagName) || (size >= 28 && w >= 600)) fr.heading += chars;
      if (/^(P|LI|TD|DD|BLOCKQUOTE|SPAN|DIV|A)$/.test(el.tagName) && size <= 20) fr.body += chars;
      familyRole.set(fam, fr);
    }
    if (interactive) {
      const bg = parse(cs.backgroundColor);
      if (bg && bg.a >= 0.5 && sat(bg) > 0.15) vote(accentVotes, bg, 30, "accent");
      const c = parse(cs.color);
      if (c && sat(c) > 0.25 && chars) vote(accentVotes, c, chars, "accent");
      const r = parseFloat(cs.borderTopLeftRadius);
      if (bg && bg.a >= 0.5 && r >= 0) radii.set(r, (radii.get(r) || 0) + 1);
    }
    const bc = parse(cs.borderTopColor);
    if (parseFloat(cs.borderTopWidth) >= 1 && bc && bc.a >= 0.5) vote(accentVotes, bc, 2, "border");
  }

  /* ---------- 3. merge near-identical colours and rank by share ---------- */
  const totalText = [...textVotes.values()].reduce((s, e) => s + e.w, 0) || 1;
  const totalAccent = [...accentVotes.values()].reduce((s, e) => s + e.w, 0) || 1;
  // shares: backgrounds count by screen area; text and accents get a fixed slice so they show up at all
  const pool = [];
  for (const e of bgVotes.values()) pool.push({ c: e.c, share: (e.w / Math.max(1, samples)) * 0.7, role: "background" });
  for (const e of textVotes.values()) pool.push({ c: e.c, share: (e.w / totalText) * 0.2, role: "text" });
  for (const e of accentVotes.values()) pool.push({ c: e.c, share: (e.w / totalAccent) * 0.1, role: Object.keys(e.roles).includes("accent") ? "accent" : "border" });

  const merged = [];
  for (const p of pool.sort((a, b) => b.share - a.share)) {
    const m = merged.find((x) => dist(x.c, p.c) < 22);
    if (m) {
      m.share += p.share;
      m.roles[p.role] = (m.roles[p.role] || 0) + p.share;
    } else merged.push({ c: p.c, share: p.share, roles: { [p.role]: p.share } });
  }
  const sum = merged.reduce((s, m) => s + m.share, 0) || 1;
  const colors = merged
    .sort((a, b) => b.share - a.share)
    .filter((m) => m.share / sum >= 0.004)
    .slice(0, 10)
    .map((m) => ({ hex: hex(m.c), share: m.share / sum, role: Object.entries(m.roles).sort((a, b) => b[1] - a[1])[0][0], sat: sat(m.c), lum: lum(m.c) }));

  // named roles for the kit
  const pick = (role) => colors.filter((c) => c.role === role).sort((a, b) => b.share - a.share)[0];
  const bg = pick("background") || colors[0];
  const text = pick("text") || colors.find((c) => Math.abs(c.lum - (bg ? bg.lum : 1)) > 0.4) || colors[1];
  // the accent is the brand colour: strongly saturated beats merely frequent
  const accent = colors.filter((c) => c !== bg && c !== text && c.sat > 0.35).sort((a, b) => b.share * b.sat ** 3 - a.share * a.sat ** 3)[0];
  const surface = colors.find((c) => c.role === "background" && c !== bg && c !== accent && c.share >= 0.01);
  const roles = { background: bg && bg.hex, text: text && text.hex, accent: accent && accent.hex, surface: surface && surface.hex };
  const contrast = bg && text ? (Math.max(bg.lum, text.lum) + 0.05) / (Math.min(bg.lum, text.lum) + 0.05) : null;

  /* ---------- 4. fonts ---------- */
  const fontRows = [...fontUse.entries()].map(([k, chars]) => {
    const [family, weight, size] = k.split("|");
    return { family, weight: +weight, size: +size, chars };
  });
  const allChars = fontRows.reduce((s, f) => s + f.chars, 0) || 1;
  const families = [...familyRole.entries()]
    .map(([family, r]) => {
      const rows = fontRows.filter((f) => f.family === family);
      const weights = [...new Set(rows.map((f) => f.weight))].sort((a, b) => a - b);
      const sizes = [...new Set(rows.map((f) => f.size))].sort((a, b) => b - a);
      return { family, stack: r.stack, share: r.chars / allChars, weights, sizes, heading: r.heading, body: r.body };
    })
    .sort((a, b) => b.share - a.share)
    .filter((f) => f.share >= 0.01)
    .slice(0, 5);

  const headingFam = [...families].sort((a, b) => b.heading - a.heading)[0];
  const bodyFam = [...families].sort((a, b) => b.body - a.body)[0] || families[0];
  const hRows = (fam, tags) => {
    const out = {};
    for (const t of tags) {
      const el = [...document.querySelectorAll(t)].find((e) => visible(e, getComputedStyle(e)));
      if (el) {
        const cs = getComputedStyle(el);
        out[t] = { size: Math.round(parseFloat(cs.fontSize)), weight: Math.round(parseFloat(cs.fontWeight) / 100) * 100, family: rendered(cs.fontFamily), lineHeight: cs.lineHeight };
      }
    }
    return out;
  };
  const scale = hRows(null, ["h1", "h2", "h3", "p"]);
  const bodyCs = getComputedStyle(document.querySelector("p, li") || document.body);

  // Google Fonts the page links to, so the export can load the same ones
  const googleFamilies = new Set();
  for (const l of document.querySelectorAll('link[href*="fonts.googleapis.com"]')) {
    for (const m of l.href.matchAll(/family=([^&:]+)/g)) googleFamilies.add(decodeURIComponent(m[1]).replace(/\+/g, " "));
  }

  const commonRadius = [...radii.entries()].sort((a, b) => b[1] - a[1])[0];

  return {
    url: location.href,
    site: location.hostname.replace(/^www\./, ""),
    title: document.title,
    colors,
    roles,
    contrast,
    families,
    fonts: {
      heading: headingFam && headingFam.heading ? { family: headingFam.family, stack: headingFam.stack, weight: (scale.h1 || scale.h2 || {}).weight || Math.max(...headingFam.weights) } : null,
      body: bodyFam ? { family: bodyFam.family, stack: bodyFam.stack, weight: Math.round(parseFloat(bodyCs.fontWeight) / 100) * 100 || 400, size: Math.round(parseFloat(bodyCs.fontSize)), lineHeight: bodyCs.lineHeight } : null,
      scale,
      google: [...googleFamilies].filter((g) => families.some((f) => f.family.toLowerCase() === g.toLowerCase())),
    },
    radius: commonRadius ? commonRadius[0] : null,
    stats: { elements: Math.min(walked, MAX_ELEMENTS), samples },
  };
})();
