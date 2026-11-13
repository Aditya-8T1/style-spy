// Turns a saved kit into CSS variables (plus base rules that use them) or a Tailwind theme.
// Shared by the popup and the kit library page. No network.
(function (root) {
  const quote = (f) => (/^[a-z-]+$/i.test(f) && !/\s/.test(f) ? f : `"${f}"`);
  const fallback = (f) => (/serif|georgia|times|lora|merriweather|playfair|garamond|tiempos|source serif/i.test(f) && !/sans/i.test(f) ? "Georgia, serif" : "system-ui, -apple-system, \"Segoe UI\", sans-serif");
  const stack = (f) => (f ? `${quote(f)}, ${fallback(f)}` : "system-ui, sans-serif");
  const onColor = (h) => {
    if (!h) return "#ffffff";
    const n = parseInt(h.slice(1), 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? "#111111" : "#ffffff";
  };
  const slug = (s) => (s || "kit").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "kit";

  function toCSS(kit) {
    const r = kit.roles || {};
    const f = kit.fonts || {};
    const sc = f.scale || {};
    const heading = (f.heading || f.body || {}).family;
    const body = (f.body || f.heading || {}).family;
    const lines = [];
    lines.push(`/* Style kit "${kit.name}" from ${kit.site}, made with Style Spy on ${new Date(kit.savedAt || Date.now()).toDateString()} */`);
    if (f.google && f.google.length) {
      const fams = f.google.map((g) => `family=${g.replace(/ /g, "+")}:wght@400;500;600;700`).join("&");
      lines.push(`@import url("https://fonts.googleapis.com/css2?${fams}&display=swap");`);
    }
    lines.push(":root {");
    if (r.background) lines.push(`  --color-bg: ${r.background};`);
    if (r.surface) lines.push(`  --color-surface: ${r.surface};`);
    if (r.text) lines.push(`  --color-text: ${r.text};`);
    if (r.accent) lines.push(`  --color-accent: ${r.accent};`, `  --color-on-accent: ${onColor(r.accent)};`);
    (kit.colors || []).forEach((c, i) => lines.push(`  --color-${i + 1}: ${c.hex}; /* ${Math.round(c.share * 100)}% · ${c.role} */`));
    lines.push(`  --font-heading: ${stack(heading)};`);
    lines.push(`  --font-body: ${stack(body)};`);
    lines.push(`  --font-heading-weight: ${(f.heading && f.heading.weight) || 700};`);
    lines.push(`  --font-body-weight: ${(f.body && f.body.weight) || 400};`);
    lines.push(`  --text-base: ${(f.body && f.body.size) || 16}px;`);
    for (const t of ["h1", "h2", "h3"]) if (sc[t]) lines.push(`  --text-${t}: ${sc[t].size}px;`);
    lines.push(`  --radius: ${kit.radius != null ? kit.radius : 8}px;`);
    lines.push("}");
    lines.push("");
    lines.push("/* Base styles that use the kit, so a plain page picks it up as soon as this is pasted in */");
    lines.push("body { background: var(--color-bg, #fff); color: var(--color-text, #111); font-family: var(--font-body); font-weight: var(--font-body-weight); font-size: var(--text-base); line-height: 1.6; }");
    lines.push("h1, h2, h3, h4 { font-family: var(--font-heading); font-weight: var(--font-heading-weight); line-height: 1.15; }");
    for (const t of ["h1", "h2", "h3"]) if (sc[t]) lines.push(`${t} { font-size: var(--text-${t}); }`);
    lines.push("a { color: var(--color-accent, inherit); }");
    lines.push("button, .button { background: var(--color-accent, var(--color-text)); color: var(--color-on-accent, #fff); border: 0; border-radius: var(--radius); padding: 0.65em 1.2em; font: inherit; font-weight: 600; cursor: pointer; }");
    if (r.surface) lines.push(".card { background: var(--color-surface); border-radius: min(var(--radius), 16px); padding: 1.25rem; }");
    return lines.join("\n");
  }

  function toTailwind(kit) {
    const r = kit.roles || {};
    const f = kit.fonts || {};
    const colors = {};
    if (r.background) colors.background = r.background;
    if (r.surface) colors.surface = r.surface;
    if (r.text) colors.foreground = r.text;
    if (r.accent) colors.accent = r.accent;
    (kit.colors || []).forEach((c, i) => (colors[`brand-${i + 1}`] = c.hex));
    const theme = {
      extend: {
        colors,
        fontFamily: {
          heading: [(f.heading || f.body || {}).family || "system-ui", "sans-serif"],
          body: [(f.body || f.heading || {}).family || "system-ui", "sans-serif"],
        },
        borderRadius: { kit: `${kit.radius != null ? kit.radius : 8}px` },
      },
    };
    return `// tailwind.config.js, theme from "${kit.name}" (${kit.site})\nmodule.exports = {\n  theme: ${JSON.stringify(theme, null, 2).replace(/\n/g, "\n  ")},\n};`;
  }

  root.StyleSpyKit = { toCSS, toTailwind, slug, onColor };
})(typeof window !== "undefined" ? window : globalThis);
