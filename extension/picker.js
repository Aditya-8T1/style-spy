// Style Spy picker: hover anything to see its colours and font, click to pin it, click a value to copy it. Esc to leave.
(() => {
  if (window.__styleSpyPicker) return;
  window.__styleSpyPicker = true;

  const host = document.createElement("style-spy-picker");
  host.style.cssText = "all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none;";
  const root = host.attachShadow({ mode: "closed" });
  root.innerHTML = `<style>
    * { box-sizing: border-box; font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; }
    .box { position: fixed; border: 2px solid #e8590c; background: rgb(232 89 12 / .08); border-radius: 3px; transition: all .05s; }
    .card { position: fixed; pointer-events: auto; width: 250px; background: #16151a; color: #f5f3f8; border-radius: 12px; padding: 10px 12px; font-size: 12.5px; box-shadow: 0 12px 30px rgb(0 0 0 / .35); }
    .card h4 { margin: 0 0 6px; font: 600 12px ui-monospace, monospace; color: #c9c4d4; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    button { all: unset; cursor: pointer; display: flex; align-items: center; gap: 8px; width: 100%; padding: 4px 6px; margin: 0 -6px; border-radius: 6px; }
    button:hover { background: #2b2933; }
    i { width: 16px; height: 16px; border-radius: 4px; box-shadow: inset 0 0 0 1px rgb(255 255 255 / .25); flex: none; }
    span { color: #a19bad; width: 60px; flex: none; }
    b { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .hint { margin-top: 6px; color: #8d879a; font-size: 11px; }
    .tip { position: fixed; left: 50%; top: 12px; transform: translateX(-50%); background: #16151a; color: #fff; padding: 7px 12px; border-radius: 9px; font-size: 12.5px; font-weight: 600; }
  </style><div class="box" hidden></div><div class="card" hidden></div><div class="tip">Style Spy: hover anything, click to pin it. Esc to finish.</div>`;
  document.documentElement.append(host);
  const box = root.querySelector(".box"), card = root.querySelector(".card"), tip = root.querySelector(".tip");
  let pinned = false;

  const hex = (s) => {
    const m = s.match(/rgba?\(([^)]+)\)/);
    if (!m) return s;
    const p = m[1].split(/[ ,/]+/).filter(Boolean).map(parseFloat);
    if (p.length > 3 && p[3] === 0) return "transparent";
    return "#" + p.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
  };
  const bgOf = (el) => {
    for (let n = el; n; n = n.parentElement) {
      const c = getComputedStyle(n).backgroundColor;
      if (hex(c) !== "transparent") return hex(c);
    }
    return "#ffffff";
  };

  function show(el, x, y) {
    const r = el.getBoundingClientRect();
    Object.assign(box.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" });
    box.hidden = false;
    const cs = getComputedStyle(el);
    const fam = cs.fontFamily.split(",")[0].replace(/["']/g, "").trim();
    const rows = [
      ["Text", hex(cs.color), hex(cs.color), true],
      ["Background", bgOf(el), bgOf(el), true],
      ["Font", `${fam} ${cs.fontWeight}`, `font-family: ${cs.fontFamily}; font-weight: ${cs.fontWeight};`],
      ["Size", `${Math.round(parseFloat(cs.fontSize))}px / ${cs.lineHeight}`, `font-size: ${cs.fontSize}; line-height: ${cs.lineHeight};`],
    ];
    if (parseFloat(cs.borderTopLeftRadius)) rows.push(["Radius", cs.borderTopLeftRadius, `border-radius: ${cs.borderTopLeftRadius};`]);
    card.innerHTML = `<h4></h4>`;
    card.querySelector("h4").textContent = el.tagName.toLowerCase() + [...el.classList].slice(0, 2).map((c) => "." + c).join("");
    for (const [k, v, css, swatch] of rows) {
      const b = document.createElement("button");
      b.innerHTML = `${swatch ? "<i></i>" : ""}<span></span><b></b>`;
      if (swatch) b.querySelector("i").style.background = v;
      b.querySelector("span").textContent = k;
      b.querySelector("b").textContent = v;
      b.addEventListener("click", async (e) => {
        e.stopPropagation();
        try {
          await navigator.clipboard.writeText(css);
          tip.textContent = `Copied ${k.toLowerCase()}: ${v}`;
        } catch {
          tip.textContent = "Couldn't copy on this page";
        }
      });
      card.append(b);
    }
    const hint = document.createElement("div");
    hint.className = "hint";
    hint.textContent = pinned ? "Click a value to copy it. Click the page to unpin." : "Click to pin, then copy a value.";
    card.append(hint);
    card.hidden = false;
    const cx = Math.min(innerWidth - 262, Math.max(8, x + 14));
    const cy = Math.min(innerHeight - card.offsetHeight - 8, Math.max(8, y + 14));
    Object.assign(card.style, { left: cx + "px", top: cy + "px" });
  }

  const under = (x, y) => {
    host.style.display = "none";
    const el = document.elementFromPoint(x, y);
    host.style.display = "";
    return el;
  };

  const move = (e) => {
    if (pinned) return;
    const el = under(e.clientX, e.clientY);
    if (el) show(el, e.clientX, e.clientY);
  };
  const click = (e) => {
    if (e.composedPath().includes(host)) return;
    e.preventDefault();
    e.stopPropagation();
    pinned = !pinned;
    const el = under(e.clientX, e.clientY);
    if (el) show(el, e.clientX, e.clientY);
  };
  const key = (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      stop();
    }
  };
  function stop() {
    removeEventListener("mousemove", move, true);
    removeEventListener("click", click, true);
    removeEventListener("keydown", key, true);
    host.remove();
    window.__styleSpyPicker = false;
  }
  addEventListener("mousemove", move, true);
  addEventListener("click", click, true);
  addEventListener("keydown", key, true);
})();
