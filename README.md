# CryptoWave

**Free, browser-based developer tools. No uploads. No accounts. Tool inputs and files stay on your device.**

🌐 [cryptowaveapp.com](https://cryptowaveapp.com)

---

## Tools

PDF Merger accepts only unencrypted PDFs. Use an unencrypted copy you have permission to merge.

<!-- tools:start -->
- [AES Encryption / Decryption](https://cryptowaveapp.com/pages/aes)
- [Age Calculator](https://cryptowaveapp.com/pages/age)
- [Audio Cutter](https://cryptowaveapp.com/pages/audio-cut)
- [Audio Merger](https://cryptowaveapp.com/pages/audio-merge)
- [Audio Pitch Changer](https://cryptowaveapp.com/pages/audio-pitch)
- [Audio Reverser](https://cryptowaveapp.com/pages/audio-reverse)
- [Audio Volume Changer](https://cryptowaveapp.com/pages/audio-volume)
- [Audio Converter](https://cryptowaveapp.com/pages/audio)
- [Number Base Converter](https://cryptowaveapp.com/pages/base-convert)
- [Bcrypt Hash Generator](https://cryptowaveapp.com/pages/bcrypt)
- [Color Converter](https://cryptowaveapp.com/pages/color-convert)
- [Date Difference Calculator](https://cryptowaveapp.com/pages/date-diff)
- [DES Encryption / Decryption](https://cryptowaveapp.com/pages/des)
- [Encoding &amp; Decoding](https://cryptowaveapp.com/pages/encoding)
- [GIF to MP4](https://cryptowaveapp.com/pages/gif-to-mp4)
- [Hash Generator](https://cryptowaveapp.com/pages/hash)
- [Image to PDF](https://cryptowaveapp.com/pages/image-to-pdf)
- [Image to WebP](https://cryptowaveapp.com/pages/image-webp)
- [Image Compressor &amp; Converter](https://cryptowaveapp.com/pages/image)
- [JPG to PNG](https://cryptowaveapp.com/pages/jpg-to-png)
- [JPG to WebP](https://cryptowaveapp.com/pages/jpg-to-webp)
- [MOV to MP4 Converter](https://cryptowaveapp.com/pages/mov-to-mp4)
- [MP4 to GIF Converter](https://cryptowaveapp.com/pages/mp4-to-gif)
- [MP4 to MP3 Converter](https://cryptowaveapp.com/pages/mp4-to-mp3)
- [MP4 to WAV](https://cryptowaveapp.com/pages/mp4-to-wav)
- [Password &amp; Passphrase Generator](https://cryptowaveapp.com/pages/password)
- [PDF Compressor](https://cryptowaveapp.com/pages/pdf-compress)
- [PDF to Images](https://cryptowaveapp.com/pages/pdf-images)
- [PDF Merger](https://cryptowaveapp.com/pages/pdf-merge)
- [PDF Splitter](https://cryptowaveapp.com/pages/pdf-split)
- [PDF to JPG](https://cryptowaveapp.com/pages/pdf-to-jpg)
- [PDF to PNG](https://cryptowaveapp.com/pages/pdf-to-png)
- [PNG to JPG](https://cryptowaveapp.com/pages/png-to-jpg)
- [PNG to WebP](https://cryptowaveapp.com/pages/png-to-webp)
- [QR Code Generator &amp; Scanner](https://cryptowaveapp.com/pages/qrcode)
- [RSA Encryption / Decryption](https://cryptowaveapp.com/pages/rsa)
- [SHA-256 Hash Generator](https://cryptowaveapp.com/pages/sha256)
- [Triple DES Encryption / Decryption](https://cryptowaveapp.com/pages/tripledes)
- [Text to Speech Read Aloud](https://cryptowaveapp.com/pages/tts)
- [Video Crop](https://cryptowaveapp.com/pages/video-crop)
- [Video Loop Maker](https://cryptowaveapp.com/pages/video-loop)
- [Video Merger](https://cryptowaveapp.com/pages/video-merge)
- [Video Rotate &amp; Flip](https://cryptowaveapp.com/pages/video-rotate)
- [Video Speed Changer](https://cryptowaveapp.com/pages/video-speed)
- [Video Trimmer](https://cryptowaveapp.com/pages/video-trim)
- [Video Volume Changer](https://cryptowaveapp.com/pages/video-volume)
- [Video Converter](https://cryptowaveapp.com/pages/video)
- [WAV to MP3](https://cryptowaveapp.com/pages/wav-to-mp3)
- [WebP to JPG](https://cryptowaveapp.com/pages/webp-to-jpg)
- [WebP to PNG](https://cryptowaveapp.com/pages/webp-to-png)
- [Word Counter](https://cryptowaveapp.com/pages/word-count)
<!-- tools:end -->

## Maintaining the static site

No runtime includes or deployment build. Edit shared markup in `templates/*.inc`:
`head.inc` contains the theme bootstrap, icons, analytics and viewport.
Leave the shared head markers in each page; keep titles, descriptions, schema,
styles and tool content outside them. The 404 page skips analytics.
`navbar.inc` is the main menu. Use `data-icon` IDs from `css/fluent.svg`,
not emoji prefixes. Compact menus and footer variants have separate templates.
Keep local CSS and JS references relative to each page.
Edit visible FAQ entries in each tool's `details.faq-item` elements. Sync generates
FAQ structured data from these entries and the homepage ItemList from unique
tool card destinations. Keep each tool's WebApplication metadata in its JSON-LD graph.

1. Install the build-time HTML parser once with `npm ci --prefix scripts/i18n`. Run `node scripts/sync-site.cjs` to sync shared markup, localized pages, asset versions, this directory and redirects.
2. Stage the changed pages (including new tools), then run `node scripts/sitemap.cjs` and stage the sitemap if changed.
3. Before pushing, run `node scripts/sync-site.cjs --check` and `node scripts/sitemap.cjs --check`.

### Static translations

Edit English source pages and the matching dictionaries under `locales/`, not generated
`es/` files. Register each translated route in `locales/routes.json` for both English
and the target language. Use lower-case URL prefixes and BCP 47 language tags.
Only registered variants get alternate links and a language selector. Other links
stay in English. The generator validates visible text and registered runtime messages.
Use `Utils.t('English fallback', values)` for dynamic labels. Keep placeholders such
as `{count}` intact. Run sync before sitemap and browser checks.

Preview at `http://127.0.0.1:4174/es/` with `node scripts/preview.cjs`.
The preview sets isolation headers for FFmpeg and disables production analytics.

### Analytics events

GA4 events include `site_language` and, on tool pages, `tool_page`.
`tool_open` records page entry; `tool_used` is a button click, not a successful operation.
The D1 counter remains separate. Shared output boxes and instrumented conversions
report `tool_success` or `tool_error`; other actions may have clicks only.
Conversions add `conversion_started`, `conversion_result` (outcome, duration_ms,
size_band and operation) and `conversion_download` (first download trigger per
output, not confirmation of a saved file). PDF compression without savings is
`no_reduction`, neither success nor failure. Batch results are per output.

Directory searches send `site_search` with category and result_count only;
`search_no_result` is a subset. Navigation emits `language_switch` and
`related_tool_click`. A video marked `data-promo` emits `promo_video_play`
on first playback. Never add raw search terms, file names, inputs or error text.

### Browser regression checks

Install test dependencies locally once (not needed for deployment):

```sh
npm install --no-save --package-lock=false playwright@1.66.1
npx playwright install chromium
node scripts/test-site.cjs
```

Set `BROWSER_CHANNEL=msedge` to use installed Edge instead of downloading Chromium.
The test checks synchronization, internal links, menu selection, icons and layout
at mobile and desktop widths, then exercises mobile navigation and word counting.
External requests are blocked, so CDN-dependent conversions require separate testing.

## Dependencies (CDN, no npm/build step)

| Library | Version | Used For |
|---------|---------|----------|
| Web Crypto API | Browser native | AES, RSA, SHA, HMAC |
| CryptoJS | 4.2.0 | MD5 hashing |
| bcryptjs | 2.4.3 | Bcrypt |
| JSEncrypt | 3.3.2 | RSA PKCS#1 |
| FFmpeg.wasm | 0.11.6 | Audio/video conversion |
| pdf-lib | 1.17.1 | PDF merge/split |
| PDF.js | 3.11.174 | PDF to images |
| QRCode.js | — | QR code generation |
| html5-qrcode | — | QR code scanning |

---

## Deployment

Hosted on **Cloudflare Workers** (static assets). The `_headers` file sets the required Cross-Origin Isolation headers for FFmpeg.wasm.

### Local development
```bash
# Static preview only. For FFmpeg use a server with the headers below.
npx serve -C .
```

### _headers (Cloudflare Workers / Netlify)
```
/*
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Embedder-Policy: require-corp
```

### Nginx
```nginx
add_header Cross-Origin-Opener-Policy "same-origin";
add_header Cross-Origin-Embedder-Policy "require-corp";
```

### Apache
```apache
Header always set Cross-Origin-Opener-Policy "same-origin"
Header always set Cross-Origin-Embedder-Policy "require-corp"
```

---

## Themes

6 built-in themes, persisted in `localStorage`:

| Key | Label |
|-----|-------|
| `light` | ☀️ Light (default) |
| `dark` | 🌙 Dark |
| `ocean` | 🌊 Ocean |
| `ocean-light` | 🏖️ Ocean Light |
| `forest` | 🌿 Forest |
| `forest-light` | 🌱 Forest Light |

---

## Processing

Tool inputs are processed in the browser. Analytics and usage counters use network requests;
see the [privacy policy](https://cryptowaveapp.com/privacy).
