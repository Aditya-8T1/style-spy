// The kit library: live previews of each saved kit on a plain page, plus export.
const SAMPLE = `<h1>Good design is quiet</h1>
<p>This is a plain page. Nothing styles it except the kit pasted above. Headings, body text, <a href="#">links</a> and buttons all pick up the kit.</p>
<div class="card"><h3>A card</h3><p>Surface colour and radius come from the kit too.</p></div>
<p><button>Get started</button></p>`;

const grid = document.getElementById("grid");

function download(name, text) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/css" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function render(kits) {
  grid.innerHTML = "";
  if (!kits.length) {
    grid.innerHTML = '<div class="empty">No kits yet. Open Style Spy on a site you like and press Save kit.</div>';
    return;
  }
  for (const k of kits) {
    const css = StyleSpyKit.toCSS(k);
    const el = document.createElement("article");
    el.className = "kit";
    el.innerHTML = `<iframe sandbox title="Preview"></iframe><div class="body"><h2></h2><div class="meta"></div><div class="mini"></div>
      <div class="row"><button data-a="css">Copy CSS</button><button data-a="file">Download .css</button><button data-a="tw">Copy Tailwind</button><button data-a="del" class="del">Delete</button></div></div>`;
    // the preview is the plain page shrunk to fit the card
    el.querySelector("iframe").srcdoc = `<!doctype html><html><head><meta charset="utf-8"><style>${css}\nhtml{overflow:hidden;min-height:100%;background:var(--color-bg,#fff)} body{margin:0;padding:22px 26px;zoom:.5}</style></head><body>${SAMPLE}</body></html>`;
    el.querySelector("h2").textContent = k.name;
    el.querySelector(".meta").textContent = `${k.site} · saved ${new Date(k.savedAt).toLocaleDateString()} · ${(k.families || []).map((f) => f.family).join(", ")}`;
    for (const c of k.colors.slice(0, 10)) {
      const s = document.createElement("span");
      s.style.background = c.hex;
      s.title = `${c.hex} · ${Math.round(c.share * 100)}%`;
      el.querySelector(".mini").append(s);
    }
    const btn = (a) => el.querySelector(`[data-a="${a}"]`);
    const flash = (b, t) => {
      const old = b.textContent;
      b.textContent = t;
      setTimeout(() => (b.textContent = old), 1300);
    };
    btn("css").addEventListener("click", async (e) => {
      await navigator.clipboard.writeText(css);
      flash(e.target, "Copied ✓");
    });
    btn("tw").addEventListener("click", async (e) => {
      await navigator.clipboard.writeText(StyleSpyKit.toTailwind(k));
      flash(e.target, "Copied ✓");
    });
    btn("file").addEventListener("click", () => download(`${StyleSpyKit.slug(k.name)}.css`, css));
    btn("del").addEventListener("click", () => {
      chrome.storage.local.get({ kits: [] }, ({ kits }) => chrome.storage.local.set({ kits: kits.filter((x) => x.id !== k.id) }));
    });
    grid.append(el);
  }
}

chrome.storage.local.get({ kits: [] }, ({ kits }) => render(kits));
chrome.storage.onChanged.addListener((ch) => ch.kits && render(ch.kits.newValue || []));
