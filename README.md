# Style Spy

A Chrome extension that grabs any website's colours and fonts in one click. It ranks the colours by how much of the page they cover, lists the fonts with their weights and sizes, and copies anything you click. You can save the result as a named kit and export it as CSS variables (or a Tailwind theme) that restyle a plain page the moment you paste it in.

**Kit tester (live):** https://style-spy.vercel.app. Paste a kit there and see a plain page take it on.

| The popup on Stripe and Linear | Your kits, still there after a restart |
|---|---|
| ![popup](docs/popups.png) | ![library](tests/results/library-after-restart.png) |

## Install

1. Download this repo (Code → Download ZIP) and unzip it.
2. Open `chrome://extensions` and switch on **Developer mode**.
3. Click **Load unpacked** and pick the `extension` folder.
4. Pin the icon from the puzzle-piece menu. **Ctrl + Shift + K** also opens it. If that shortcut is taken on your machine, set your own at `chrome://extensions/shortcuts`.

## Use

- **Open it on any site.** Click the icon to see the colours and fonts.
- **Colours.** The bar and swatches are ranked by how much of the page each colour covers. Labels mark the background, text and accent. A contrast line says whether the main text passes WCAG AA.
- **Fonts.** Each family is listed with the weights and sizes it uses, and which one is for headings and which for body text. Below them is the type scale (h1, h2, h3, p).
- **Click anything to copy it.** A swatch copies its hex. A font row copies its `font-family` and `font-weight`. A scale chip copies the full style.
- **Pick from page.** Hover any element to see its text colour, background, font, size and radius. Click to pin it, then click a value to copy it. Esc leaves.
- **Save kit.** Name it and press Save. Kits are kept in Chrome's storage, so they survive restarts.
- **Export.** **Copy as CSS** gives CSS variables plus base rules that use them; Google Fonts the site loads come with an `@import`. The **Kits** tab and the kit library (right-click the icon → Options) also do **Copy Tailwind** and **Download .css**, and show a live preview of each kit.

## How it decides

- **Colours by use.**
  - *Backgrounds* are sampled on a 28 × 28 grid over what is actually on screen. For each point it takes the first solid background behind it; photos and videos are skipped.
  - *Text colours* are weighted by how many characters use them.
  - *Accents* come from buttons, links and borders.
  - Near-identical colours are merged, then everything is ranked by share. The accent is the most used strongly saturated colour.
- **Fonts.** For each piece of text it takes the font that actually rendered: the first family in the CSS stack that the page loaded, not just the first one named. Families are ranked by the amount of text that uses them. Headings are taken from h1 to h3 and large bold text; body text from paragraphs and lists.

## Privacy

Style Spy has no network permission, and its pages block all connections (`connect-src 'none'`). It only reads a tab when you open it there. Kits are stored in your browser only.

## Files

```
extension/        the extension (load this folder)
  analyze.js      reads colours and fonts from the page
  popup.*         the popup
  picker.js       hover-and-copy picker
  kit.js          kit → CSS variables / Tailwind
  kits.*          kit library with live previews
site/             the kit tester page on Vercel
tests/run.cjs     the automated checks; results in tests/results/
REPORT.md         what was tested and how it did
```

## Licence

Copyright © 2026 Aditya Tomar. All rights reserved.

This repository is public so the work can be viewed as part of my portfolio. It is not open source: please don't copy, reuse or resubmit it without my permission. Details are in [LICENSE](LICENSE). Third-party parts keep their own licences.
