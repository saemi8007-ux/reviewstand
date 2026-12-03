# ReviewStand

Print-ready Google review stands, with a real QR code and a private reply assistant.

**Live:** https://saemi8007-ux.github.io/reviewstand/

## What it does

- **Stand builder** — business name, Google review link, headline, supporting line, footer, brand colour, logo and four designs (Minimal, Warm Salon, Clinic Clean, Dark Boutique).
- **Four print formats** — 4 × 6 in counter card, A5 stand (148 × 210 mm), 6 × 4 in table tent (printed as a folded 6 × 8 in sheet), 4 in round sticker.
- **Real QR codes** — generated in the browser by `assets/js/qrcode-generator.js` (MIT, Kazuhiko Arase), rendered into a shared layout model so the preview, the 300 DPI PNG, the SVG and the print sheet are the same artwork.
- **Reply assistant (Pro)** — paste a review, pick a tone (Warm / Professional / Concise / Recovery), get a tailored reply. Detection, matching and templates all run locally in `assets/js/replies.js`; no review text is uploaded.
- **Script packs (Pro)** — 16 request scripts for salon, dental, pet grooming and café, across counter, text, email and receipt channels.

## Free vs Pro

| | Free | Pro ($29 once) |
|---|---|---|
| Builder, designs, formats, live QR | ✅ | ✅ |
| PNG export | ✅ with footer credit | ✅ watermark-free |
| SVG + print sheets | – | ✅ |
| Reply assistant | 3 starter replies | ✅ four tones |
| Script packs | – | ✅ 16 scripts |
| Account / subscription | none | none |

Licensing uses Polar's public customer-portal endpoints; the granted record is stored in `localStorage`. Like every static-site license check this is client-side and can be bypassed by a determined user — it keeps honest buyers honest, which is what a $29 one-time tool needs.

## Structure

```
index.html              landing page (live renders, comparison, pricing, FAQ)
app/index.html          studio: builder, reply assistant, scripts, plan
privacy.html, terms.html
404.html
assets/css/site.css     shared design system
assets/css/app.css      studio UI
assets/js/qrcode-generator.js   MIT QR encoder
assets/js/stand.js      layout model + canvas/SVG/print renderers
assets/js/replies.js    reply generator, starter replies, script packs
assets/js/license.js    Polar license activation/deactivation
assets/js/polar-config.js       ← the only file to edit for checkout
assets/js/app.js        studio logic
assets/js/landing.js    landing page renders
```

## Local preview

```bash
cd projects/reviewstand
python3 -m http.server 8899
# open http://localhost:8899/
```

No build step, no dependencies, no server code.

## Connecting Polar checkout

Until these four values are filled in, the app says checkout is being connected and everything free still works. Fill them in `assets/js/polar-config.js`:

```js
polar: {
  organizationId: "",   // Polar → Settings → Organization → Organization ID
  productId: "",        // Product ID (prod_...) of ReviewStand Pro
  benefitId: "",        // License-keys benefit attached to the product
  checkoutUrl: "",      // Product → Share → checkout link (https://buy.polar.sh/...)
  customerPortalUrl: "" // optional: https://polar.sh/<org>/portal
}
```

Suggested product setup:

- **Name:** ReviewStand Pro
- **Type:** one-time purchase, USD $29
- **License benefit description (42 char limit):** `Watermark-free exports, replies, scripts`
- **Activations:** 3 devices per key

No other change is needed — the upgrade buttons, modal and Plan tab read from this file.

## Deploy

The site is served from the `gh-pages` branch:

```bash
git subtree push --prefix projects/reviewstand origin gh-pages
# or, from this folder:
git push origin gh-pages
```

`.nojekyll` is included so files are served as-is.

## Notes

- Competitor prices on the landing page are dated (Podium Core $399/mo, Birdeye reported ~$299/location/mo, December 2026) and footnoted on the page. Re-check them before publishing again.
- Sample businesses in previews (Lumina Hair Studio, Oakridge Dental, Paws & Polish, The Daily Grind) are fictional, and their QR codes point back to this demo site.
- Google and Google Maps are trademarks of Google LLC. ReviewStand is not affiliated with Google.
