# Reddit to Redlib (Helium / Chromium extension)

Redirects any page you open on `reddit.com` — including `www.reddit.com`,
`old.reddit.com` and every other subdomain — to the same path on
**https://redlib.catsarch.com/**.

Examples:

- `https://www.reddit.com/r/programming/` → `https://redlib.catsarch.com/r/programming/`
- `https://old.reddit.com/r/mac/comments/abc123/some_title/?sort=top` → `https://redlib.catsarch.com/r/mac/comments/abc123/some_title/?sort=top`
- `http://reddit.com/user/someone` → `https://redlib.catsarch.com/user/someone`

## Install (unpacked)

1. Open Helium and go to `chrome://extensions` (Helium menu → Extensions also works).
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and select this folder (`reddit-to-redlib`).
4. Make sure the **Reddit to Redlib** card is enabled.

Then open any Reddit link to test.

## Change the Redlib instance

Edit `rules.json`, change the `host` value from `redlib.catsarch.com` to your
preferred instance, then click the reload icon on the extension card in
`chrome://extensions`.

## Scope / limitations

- Only top-level page navigations are redirected (`main_frame`), so embedded
  images, API calls and media are untouched.
- Path and query string are preserved (sort options, comment permalinks, etc.).
- Media hosts (`i.redd.it`, `v.redd.it`, `preview.redd.it`) are intentionally
  not redirected.
- `redd.it` short links are not redirected — Redlib cannot resolve those codes.
- Redlib is read-only: logging in, posting, voting and messaging do not work
  through it.

## How it works

`manifest.json` loads `rules.json` as a static `declarativeNetRequest` ruleset.
The single rule matches main-frame requests whose domain is `reddit.com` or a
subdomain, and applies a redirect transform: scheme `https`, host
`redlib.catsarch.com`, with path and query kept as-is.
