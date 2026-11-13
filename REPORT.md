# Project 13: Style Spy. Report

**What it is:** a Chrome extension (Manifest V3). Click it on any website and it shows the main colours, ranked by how much of the page they cover, and the fonts with their weights and sizes. Anything you click is copied. You can save the result as a named kit and export it as CSS variables.

**Kit tester:** https://style-spy.vercel.app. It is a plain page you paste a kit into, and it already holds the five kits from the tests below.

## What to build: all five done

| Feature | How |
|---|---|
| The page's main colours, ranked by how much they are used | **Backgrounds:** a 28 × 28 grid of points over what is on screen; at each point, the first solid background behind it (photos skipped). **Text colours:** weighted by characters. **Accents:** from buttons, links and borders. Near-identical colours are merged, then all are ranked by share and shown as a bar and swatches with percentages. Background, text and accent are labelled, and the main text-on-background contrast is checked against WCAG. |
| Its fonts, weights and sizes | Every family that renders text, ranked by how much text uses it. For each: the weights and sizes used, and whether it is the heading or body font, plus the h1, h2, h3 and p scale. It reports the font that actually rendered (the first one in the stack the page loaded), not just the first name in the CSS. |
| Click anything to copy it | **Popup:** swatch → hex; font row → `font-family` + `font-weight`; scale chip → the full style. **Pick from page:** hover any element, click to pin it, then click its text colour, background, font, size or radius to copy that. |
| Save kits under a name | A name box and Save. Kits are stored in `chrome.storage.local` and listed under **Kits** and in the kit library, which shows a live preview of each. |
| Export a kit as CSS variables | `:root` variables are exported for background, surface, text, accent, every ranked colour, heading and body fonts, weights, the type scale and radius. Base rules follow, so a plain page picks the kit up straight away, and an `@import` is added for any Google Fonts the site used. There is also **Copy Tailwind** and **Download .css**. |

## Done when

### 1. Check results by hand on 5 websites ✅

For each site, the test opened the popup and also checked the page directly, without Style Spy:
- **Background:** the most common pixel colour in a screenshot of the page.
- **Fonts:** the computed font of the first visible heading and of a paragraph.

| Site | Style Spy's top colours (share) | Accent it picked | Fonts it found | Checked directly on the page | Match |
|---|---|---|---|---|---|
| news.ycombinator.com | #f6f6ef 58%, #ffffff 15%, #828282 11%, #000000 9% | #ff6600 (the orange bar) | Verdana 400/700, 13/11/9 px | Top pixel rgb(248,248,240) on 60% of the screen; text in Verdana 13.3 px | ✅ |
| stripe.com | #ffffff 67%, #50617a 11%, #061b31 7%, #533afd 5% | #533afd (Stripe purple) | sohne-var 300/400/500, 56/48/32 px | Top pixel white on 52%; heading sohne-var 300 48 px; body sohne-var 300 | ✅ |
| linear.app | #08090a 71%, #d0d6e0 7%, #e4f222 7% | #e4f222 (Linear's yellow-green) | Inter Variable 300 to 600; Berkeley Mono | Top pixel rgb(8,8,8) on 60%; heading Inter Variable 64 px | ✅ |
| github.com/features/copilot | #000000 62%, #a4aea6 14%, #08872b 7% | #08872b (green) | Mona Sans; Mona Sans Mono | Top pixel black on 44%; body Mona Sans 16 px; heading stack "Mona Sans VF, Mona Sans" | ✅ |
| bill-book-jade.vercel.app (mine) | #f4f3f1 51%, #1f1a17 19%, #ffffff 18%, #b3261e 6% | #b3261e (the khata red I chose) | Inter Tight 400 to 600; Bricolage Grotesque 600 | Top pixel rgb(248,240,240) on 69%; heading Bricolage Grotesque 600 28 px; body Inter Tight 16 px | ✅ |

On every site, clicking a swatch copied its hex and clicking a font row copied its CSS. Screenshots of every page and popup are in [`tests/results/`](tests/results), and the raw numbers are in [`summary.json`](tests/results/summary.json).

Two judgement calls showed up while testing, and both were fixed:
- **Stripe's accent.** The first version chose a frequent grey-blue (#50617a) over Stripe's purple. The accent now favours strongly saturated colours, so it picks #533afd.
- **GitHub's heading font.** The heading's CSS names "Mona Sans VF" first, but the font that actually rendered is "Mona Sans". Style Spy reports the rendered one, and the check now accepts any name in the stack.

### 2. Saved kits survive a Chrome restart ✅

1. The test saved one kit per site in Chrome.
2. It closed the browser completely and reopened the same profile.
3. The kit library still listed all five: Bill Book (mine), Github, Linear, Stripe, Hackernews.

The screenshot is [library-after-restart.png](tests/results/library-after-restart.png).

### 3. Paste a kit into a plain page and it picks up the style ✅

Each of the five exported kits was pasted into a `<style>` tag on an HTML page with no other CSS. On all five, the page's computed background, text colour, body font, heading font and button colour came out equal to the kit's values.

| | | |
|---|---|---|
| ![](tests/results/github.plain-page.png) | ![](tests/results/linear.plain-page.png) | ![](tests/results/hackernews.plain-page.png) |

The live kit tester at https://style-spy.vercel.app does the same thing in the browser.

## Honest limits

- **Visible part only.** Colour shares come from the part of the page on screen when you open it. Scroll and open it again to include more.
- **Fonts not installed.** A kit names the site's fonts. If a font isn't installed on your computer or on Google Fonts (Stripe's licensed Söhne, for example), the kit falls back to a similar system font.
- **Pages it can't read.** Chrome doesn't let extensions read its own pages, the Web Store or PDFs.
- **Test-only access.** The automated test opens the popup as a tab, which needs host access that only the test copy has.
