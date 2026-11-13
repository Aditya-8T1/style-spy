// Style Spy popup: reads the current tab, shows its colours and fonts, saves and exports kits.
const $ = (id) => document.getElementById(id);
let found = null;

function toast(text) {
  const t = $("toast");
  t.textContent = text;
  t.classList.add("show");
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove("show"), 1400);
}

async function copy(text, label) {
  window.__lastCopied = text;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const t = document.createElement("textarea");
    t.value = text;
    document.body.append(t);
    t.select();
    document.execCommand("copy");
    t.remove();
  }
  window.__lastCopied = text;
  toast(label ? `Copied ${label}` : "Copied");
}

async function currentTab() {
  const id = +new URLSearchParams(location.search).get("tab"); // the tests open the popup as a page
  if (id) return chrome.tabs.get(id);
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

/* ---------- this page ---------- */
const ROLE = { background: "Bg", text: "Text", accent: "Accent", border: "Line", surface: "Surface" };

function render(r) {
  found = r;
  $("site").innerHTML = "";
  const b = document.createElement("b");
  b.textContent = r.site;
  $("site").append(b, ` · ${r.title || ""}`);
  $("kitName").value = r.site.split(".")[0].replace(/^./, (c) => c.toUpperCase());

  // colours
  $("bar").innerHTML = "";
  $("swatches").innerHTML = "";
  const named = Object.fromEntries(Object.entries(r.roles).filter(([, v]) => v).map(([k, v]) => [v, k]));
  for (const c of r.colors) {
    const seg = document.createElement("span");
    seg.style.background = c.hex;
    seg.style.width = `${Math.max(1.5, c.share * 100)}%`;
    seg.title = `${c.hex} · ${Math.round(c.share * 100)}%`;
    $("bar").append(seg);

    const sw = document.createElement("button");
    sw.className = "sw";
    sw.title = `Copy ${c.hex}`;
    const role = named[c.hex];
    sw.innerHTML = `<span class="chip"></span><b></b><span></span>`;
    sw.querySelector(".chip").style.background = c.hex;
    if (role) {
      const i = document.createElement("i");
      i.textContent = ROLE[role] || role;
      sw.querySelector(".chip").append(i);
    }
    sw.querySelector("b").textContent = c.hex;
    sw.querySelector("span:last-child").textContent = `${c.share >= 0.01 ? Math.round(c.share * 100) : "<1"}%`;
    sw.addEventListener("click", () => copy(c.hex, c.hex));
    $("swatches").append(sw);
  }
  $("contrast").textContent = r.contrast
    ? `Main text on background: ${r.contrast.toFixed(1)}:1 contrast, ${r.contrast >= 7 ? "AAA" : r.contrast >= 4.5 ? "passes AA" : "below AA (4.5:1)"}.`
    : "";

  // fonts
  $("fonts").innerHTML = "";
  const h = r.fonts.heading && r.fonts.heading.family;
  const bo = r.fonts.body && r.fonts.body.family;
  for (const f of r.families) {
    const row = document.createElement("button");
    row.className = "font";
    const role = [f.family === h && "Headings", f.family === bo && "Body"].filter(Boolean).join(" + ");
    row.innerHTML = "<b></b><em></em><span></span>";
    row.querySelector("b").textContent = f.family;
    row.querySelector("em").textContent = role || `${Math.round(f.share * 100)}% of text`;
    row.querySelector("span").textContent = `${f.weights.join(", ")} weight · ${f.sizes.slice(0, 6).join(" / ")}px${f.sizes.length > 6 ? "…" : ""}`;
    const css = `font-family: ${f.stack};\nfont-weight: ${f.weights.includes(400) ? 400 : f.weights[0]};`;
    row.title = "Copy the CSS for this font";
    row.addEventListener("click", () => copy(css, f.family));
    $("fonts").append(row);
  }
  if (!r.families.length) $("fonts").innerHTML = '<p class="note">No text found on this page.</p>';

  $("scale").innerHTML = "";
  for (const [tag, s] of Object.entries(r.fonts.scale)) {
    const chip = document.createElement("button");
    chip.textContent = `${tag} ${s.size}px · ${s.weight}`;
    chip.title = `Copy the ${tag} style`;
    chip.addEventListener("click", () => copy(`font-family: ${s.family}; font-size: ${s.size}px; font-weight: ${s.weight}; line-height: ${s.lineHeight};`, `${tag} style`));
    $("scale").append(chip);
  }
}

async function scan() {
  const tab = await currentTab();
  try {
    const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["analyze.js"] });
    if (!result) throw new Error("nothing came back");
    render(result);
  } catch (e) {
    $("page").innerHTML = `<p class="error">Style Spy can't read this page. Chrome doesn't let extensions into its own pages (chrome://, the Web Store) or PDFs. Open a normal website and try again.</p>`;
  }
}

/* ---------- kits ---------- */
const getKits = () => new Promise((r) => chrome.storage.local.get({ kits: [] }, (s) => r(s.kits)));
const setKits = (kits) => new Promise((r) => chrome.storage.local.set({ kits }, r));

function kitFrom(name) {
  const f = found;
  return {
    id: Date.now().toString(36),
    name: name || f.site,
    site: f.site,
    url: f.url,
    savedAt: Date.now(),
    colors: f.colors.map(({ hex, share, role }) => ({ hex, share, role })),
    roles: f.roles,
    fonts: f.fonts,
    families: f.families.map(({ family, weights, sizes, share }) => ({ family, weights, sizes, share })),
    radius: f.radius,
  };
}

async function renderKits() {
  const kits = await getKits();
  $("kitCount").textContent = kits.length ? `(${kits.length})` : "";
  const list = $("kitList");
  list.innerHTML = "";
  if (!kits.length) {
    list.innerHTML = '<p class="empty">No kits yet. Open a site you like, then press Save kit.</p>';
    return;
  }
  for (const k of kits) {
    const el = document.createElement("div");
    el.className = "kit";
    el.innerHTML = `<header><h3></h3></header><p></p><div class="mini"></div>
      <div class="row"><button data-a="css">Copy CSS</button><button data-a="tw">Copy Tailwind</button><button data-a="del" class="del" title="Delete">✕</button></div>`;
    el.querySelector("h3").textContent = k.name;
    el.querySelector("p").textContent = `${k.site} · ${[k.fonts.heading && k.fonts.heading.family, k.fonts.body && k.fonts.body.family].filter((v, i, a) => v && a.indexOf(v) === i).join(" + ")}`;
    for (const c of k.colors.slice(0, 8)) {
      const s = document.createElement("span");
      s.style.background = c.hex;
      el.querySelector(".mini").append(s);
    }
    el.querySelector('[data-a="css"]').addEventListener("click", () => copy(StyleSpyKit.toCSS(k), `"${k.name}" as CSS`));
    el.querySelector('[data-a="tw"]').addEventListener("click", () => copy(StyleSpyKit.toTailwind(k), "Tailwind theme"));
    el.querySelector('[data-a="del"]').addEventListener("click", async () => {
      await setKits((await getKits()).filter((x) => x.id !== k.id));
      renderKits();
      toast(`Deleted "${k.name}"`);
    });
    list.append(el);
  }
}

$("saveForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!found) return;
  const kit = kitFrom($("kitName").value.trim());
  const kits = await getKits();
  kits.unshift(kit);
  await setKits(kits);
  await renderKits();
  toast(`Saved "${kit.name}"`);
});

$("copyCss").addEventListener("click", () => found && copy(StyleSpyKit.toCSS(kitFrom($("kitName").value.trim())), "CSS variables"));

$("pick").addEventListener("click", async () => {
  const tab = await currentTab();
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["picker.js"] });
  window.close();
});

document.querySelectorAll("[data-tab]").forEach((b) =>
  b.addEventListener("click", () => {
    document.querySelectorAll("[data-tab]").forEach((x) => x.setAttribute("aria-selected", String(x === b)));
    $("page").hidden = b.dataset.tab !== "page";
    $("kits").hidden = b.dataset.tab !== "kits";
  })
);

renderKits();
scan();
