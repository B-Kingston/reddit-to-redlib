# Reddit → Redlib

A Chrome / Helium extension that redirects `reddit.com` pages to a Redlib instance of your choice. Left-click the toolbar button, pick an instance, and every Reddit page you open from then on goes to that instance.

![Reddit to Redlib popup](docs/popup.png)

## Features

- **Toolbar picker:** left-click the extension icon to switch between the six public Redlib instances from the [upstream list](https://github.com/redlib-org/redlib-instances/blob/main/instances.md).
- **Immediate switching:** choosing an instance replaces the active redirect rule right away; no reload needed.
- **Persistent choice:** the selected instance is saved in the browser profile across restarts.
- **Covers every Reddit subdomain:** `reddit.com`, `www.reddit.com`, `old.reddit.com`, `new.reddit.com`, `np.reddit.com`, `m.reddit.com`, and so on. The exceptions are `developers.reddit.com`, `ads.reddit.com` and `accounts.reddit.com`, which Redlib can't stand in for.
- **Keeps the page:** path, query string, and fragment are preserved, so sort options and comment permalinks work.
- **Minimal access:** only top-level Reddit navigations are rewritten, and host access is limited to Reddit and the six selectable instances.
- **Light and dark themes** that follow the browser's appearance setting.

## Install (unpacked)

Download the zip from the [latest release](https://github.com/B-Kingston/reddit-to-redlib/releases/latest) and unzip it to get a `reddit-to-redlib` folder, or clone this repository.

1. Open Helium (or Chrome) and go to `chrome://extensions`.
2. Turn on **Developer mode**.
3. Click **Load unpacked** and select this folder (the one containing `manifest.json`).
4. Make sure **Reddit to Redlib** is enabled, then pin it from the extensions menu if it is not already in the toolbar.

To update an existing copy, click the reload icon on the extension's card in `chrome://extensions`.

## Use

1. Left-click the **Reddit → Redlib** button in the toolbar.
2. Pick an instance from the list. The switch applies immediately.
3. Open any Reddit link. For example, with `redlib.cow.rip` selected:

   ```text
   https://www.reddit.com/r/programming/?sort=top
   → https://redlib.cow.rip/r/programming/?sort=top
   ```

The **Test redirect** link in the popup opens `https://www.reddit.com/` in a new tab so you can check the active instance.

## Included instances

Synced from the upstream list on **2026-12-27**. Only `WWW` instances are included; the list's Tor `.onion` instance is omitted because a normal browser cannot reach it without a Tor proxy.

| Instance | Location | Version | Notes |
| --- | --- | --- | --- |
| [redlib.catsarch.com](https://redlib.catsarch.com) | 🇺🇸 United States | v0.69.0 | Default |
| [redlib.cow.rip](https://redlib.cow.rip) | 🇮🇳 India | v0.69.0 | Behind Cloudflare |
| [redlib.nadeko.net](https://redlib.nadeko.net) | 🇨🇱 Chile | v0.40.0 | |
| [redlib.privadency.com](https://redlib.privadency.com) | 🇩🇪 Germany | v0.40.0 | |
| [redlib.hbubli.cc](https://redlib.hbubli.cc) | 🇩🇪 Germany | v0.36.0 | |
| [redlib.utilibre.org](https://redlib.utilibre.org) | 🇩🇪 Germany | v0.36.0 | Behind Cloudflare and Anubis |

Public instances come and go, and an instance may be rate-limited, slow, or protected by a bot challenge. If one misbehaves, pick another from the popup.

## Updating the instance list

1. Edit `instances.js` (host, country, version, badges).
2. If you add or remove a host, update the matching `https://<host>/*` entries in `host_permissions` in `manifest.json` as well.
3. Run the static checks (requires `curl` and Node.js 20+):

   ```sh
   node tests/check.mjs
   ```

   This compares `instances.js` and the manifest against the upstream `instances.md`.
4. Reload the extension in `chrome://extensions`.

## How it works

- `instances.js` holds the supported instances and the default host.
- `background.js` is the MV3 service worker. It keeps one dynamic `declarativeNetRequest` rule in sync with the saved selection. The rule matches `main_frame` requests whose domain is `reddit.com` or a subdomain (apart from the three exceptions above), then applies a redirect transform to `https://<selected-host>` with the original path and query intact.
- `popup.html`, `popup.css`, and `popup.js` render the picker. Selecting a radio sends the host to the service worker, which validates it against the supported list, replaces the rule, and saves it in `chrome.storage.local`.

### Permissions

| Permission | Why it is needed |
| --- | --- |
| `declarativeNetRequest` | Rewrites Reddit navigations before they hit the network. |
| `storage` | Remembers the selected instance. |
| `*://reddit.com/*`, `*://*.reddit.com/*` | Matches Reddit and its subdomains. |
| `*://<instance>/*` for each listed instance | Allows redirecting to that instance. |

There are no content scripts, analytics, remote code, or broad `<all_urls>` access. Nothing is sent anywhere except the page you asked the browser to open.

## Limitations

- **Only top-level navigations are redirected.** Embedded images, scripts, XHR/fetch calls, and other subresources on non-Reddit sites are untouched.
- **Short and media links depend on Reddit's own redirect.** `redd.it/...` and media hosts such as `i.redd.it` are not matched directly. If they bounce through `www.reddit.com` (common for short links and missing images), the extension catches that next hop; if they serve content directly, they are left alone.
- **Redlib is read-only.** Logging in, posting, voting, commenting, and messaging do not work through Redlib.
- **Instance availability is outside this extension's control.**
- **Not affiliated with Reddit or Redlib.**

## Development

```sh
node tests/check.mjs   # manifest, popup wiring, rule building, upstream instance sync
```

The extension was loaded and exercised in Helium 0.23.4.1 (Chromium 159) on macOS: popup rendering in light and dark modes, switching instances, URL rewriting, invalid-message rejection, and persistence across restarts.
