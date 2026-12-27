// Static checks for the Reddit to Redlib extension.
// Run with: node tests/check.mjs
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (name) => readFileSync(join(root, name), "utf8");

// --- manifest.json -----------------------------------------------------------
const manifest = JSON.parse(read("manifest.json"));
assert.equal(manifest.manifest_version, 3);
assert.equal(manifest.action.default_popup, "popup.html");
assert.equal(manifest.background.service_worker, "background.js");
assert.ok(manifest.permissions.includes("declarativeNetRequest"));
assert.ok(manifest.permissions.includes("storage"));
assert.ok(!manifest.permissions.includes("tabs"), "tabs permission is not needed");
assert.ok(!manifest.permissions.includes("<all_urls>"), "broad host access is not needed");

// Every icon and popup asset referenced by the manifest must exist.
const referenced = [
  manifest.action.default_popup,
  manifest.background.service_worker,
  ...Object.values(manifest.action.default_icon),
  ...Object.values(manifest.icons),
];
for (const file of referenced) {
  assert.ok(existsSync(join(root, file)), `missing referenced file: ${file}`);
}

// --- instances.js ------------------------------------------------------------
const sandbox = { globalThis: {} };
sandbox.globalThis = sandbox;
vm.runInNewContext(read("instances.js"), sandbox);
const { REDLIB_INSTANCES, REDLIB_DEFAULT_HOST } = sandbox;

function parseInstanceTable() {
  const source = execFileSync(
    "curl",
    [
      "-fsSL",
      "--max-time",
      "20",
      "https://raw.githubusercontent.com/redlib-org/redlib-instances/main/instances.md",
    ],
    { encoding: "utf8" },
  );
  return source
    .split("\n")
    .filter((line) => line.startsWith("|"))
    .slice(2)
    .map((line) => {
      const cells = line.split("|").slice(1, -1).map((cell) => cell.trim());
      return {
        url: cells[0],
        network: cells[1],
        version: cells[2],
        location: cells[3],
        cloudflare: cells[4] === "✅",
      };
    });
}

const upstream = parseInstanceTable();
const webUpstream = upstream.filter((entry) => entry.network === "WWW");

assert.equal(REDLIB_INSTANCES.length, 6, "all six WWW instances should be listed");
assert.equal(webUpstream.length, 6, "upstream table should still have six WWW instances");
assert.ok(upstream.some((entry) => entry.network === "Tor"), "Tor row is expected upstream");

const expected = webUpstream.map((entry) => {
  const url = new URL(entry.url);
  const flagMatch = entry.location.match(/\p{Regional_Indicator}{2}/u);
  assert.ok(flagMatch, `could not parse flag for ${entry.url}`);
  const country = [...flagMatch[0]]
    .map((char) => String.fromCharCode(char.codePointAt(0) - 0x1f1e6 + 65))
    .join("");
  return {
    host: url.host,
    country,
    version: entry.version,
    cloudflare: entry.cloudflare,
  };
});

for (const entry of expected) {
  const local = REDLIB_INSTANCES.find((instance) => instance.host === entry.host);
  assert.ok(local, `missing upstream instance: ${entry.host}`);
  assert.equal(local.country, entry.country, `country mismatch for ${entry.host}`);
  assert.equal(local.version, entry.version, `version mismatch for ${entry.host}`);
  assert.equal(
    local.badges.includes("Cloudflare"),
    entry.cloudflare,
    `Cloudflare badge mismatch for ${entry.host}`,
  );
}
for (const instance of REDLIB_INSTANCES) {
  assert.ok(!instance.host.endsWith(".onion"), "Tor instances cannot work in Helium");
}

const hosts = REDLIB_INSTANCES.map((instance) => instance.host);
assert.equal(new Set(hosts).size, hosts.length, "instance hosts must be unique");
assert.ok(hosts.includes(REDLIB_DEFAULT_HOST), "default host must be in the instance list");

// Manifest host permissions must cover reddit.com and every selectable instance.
assert.ok(manifest.host_permissions.includes("*://reddit.com/*"));
assert.ok(manifest.host_permissions.includes("*://*.reddit.com/*"));
for (const host of hosts) {
  assert.ok(
    manifest.host_permissions.includes(`*://${host}/*`),
    `manifest is missing host permission for ${host}`,
  );
}
for (const permission of manifest.host_permissions) {
  const match = permission.match(/^\*:\/\/(?:\*\.)?([^/]+)\/\*$/);
  assert.ok(match, `unexpected host permission pattern: ${permission}`);
  assert.ok(
    match[1] === "reddit.com" || hosts.includes(match[1]),
    `host permission not needed: ${permission}`,
  );
}

// --- popup wiring ------------------------------------------------------------
const popupHtml = read("popup.html");
const popupJs = read("popup.js");
assert.ok(popupHtml.includes('src="instances.js"'));
assert.ok(popupHtml.includes('src="popup.js"'));
assert.ok(popupHtml.includes('id="instance-template"'));
assert.ok(popupJs.includes('type: "getState"'));
assert.ok(popupJs.includes('type: "selectInstance"'));
assert.ok(!/\sonclick=|javascript:/i.test(popupHtml), "popup must not use inline scripts");

// --- background rule building ------------------------------------------------
const backgroundSource = read("background.js");
const context = {
  console,
  Set,
  Promise,
  Error,
  chrome: {
    storage: {
      local: {
        _data: {},
        async get(key) {
          return { [key]: this._data[key] };
        },
        async set(values) {
          Object.assign(this._data, values);
        },
      },
    },
    declarativeNetRequest: {
      rules: [],
      writes: 0,
      async getDynamicRules() {
        return this.rules;
      },
      async updateDynamicRules({ removeRuleIds, addRules }) {
        this.writes += 1;
        this.rules = this.rules.filter((rule) => !removeRuleIds.includes(rule.id));
        this.rules.push(...addRules);
      },
    },
    action: {
      title: null,
      async setTitle({ title }) {
        this.title = title;
      },
    },
    runtime: {
      onInstalled: { addListener() {} },
      onStartup: { addListener() {} },
      onMessage: { addListener() {} },
    },
  },
  importScripts() {
    vm.runInContext(read("instances.js"), context);
  },
};
vm.createContext(context);
vm.runInContext(backgroundSource, context);

const rule = context.buildRedirectRule("redlib.cow.rip");
assert.equal(rule.action.type, "redirect");
assert.equal(rule.action.redirect.transform.scheme, "https");
assert.equal(rule.action.redirect.transform.host, "redlib.cow.rip");
assert.deepEqual([...rule.condition.requestDomains], ["reddit.com"]);
assert.deepEqual(
  [...rule.condition.excludedRequestDomains],
  ["developers.reddit.com", "ads.reddit.com", "accounts.reddit.com"],
);
assert.deepEqual([...rule.condition.resourceTypes], ["main_frame"]);

// Invalid stored values fall back to the default.
assert.equal(context.normalizeHost("evil.example"), REDLIB_DEFAULT_HOST);
assert.equal(context.normalizeHost(undefined), REDLIB_DEFAULT_HOST);
assert.equal(context.normalizeHost("redlib.cow.rip"), "redlib.cow.rip");

// Selection changes both the dynamic rule and storage.
await context.selectInstance("redlib.utilibre.org");
assert.equal(context.chrome.declarativeNetRequest.rules.length, 1);
assert.equal(context.chrome.declarativeNetRequest.rules[0].action.redirect.transform.host, "redlib.utilibre.org");
assert.equal(context.chrome.storage.local._data.selectedHost, "redlib.utilibre.org");
assert.match(context.chrome.action.title, /redlib\.utilibre\.org$/);

await assert.rejects(() => context.selectInstance("evil.example"), /not in the supported list/);
assert.equal(context.chrome.declarativeNetRequest.rules[0].action.redirect.transform.host, "redlib.utilibre.org");

// A corrupt stored value is normalized when syncing.
context.chrome.storage.local._data.selectedHost = "not-an-instance";
await context.syncFromStorage();
assert.equal(context.chrome.storage.local._data.selectedHost, REDLIB_DEFAULT_HOST);
assert.equal(context.chrome.declarativeNetRequest.rules[0].action.redirect.transform.host, REDLIB_DEFAULT_HOST);

// Startup leaves an up-to-date rule alone; install/update always rewrites it.
const dnr = context.chrome.declarativeNetRequest;
const writes = dnr.writes;
context.chrome.action.title = null;
await context.syncFromStorage();
assert.equal(dnr.writes, writes);
assert.ok(context.chrome.action.title.endsWith(REDLIB_DEFAULT_HOST));
await context.syncFromStorage({ force: true });
assert.equal(dnr.writes, writes + 1);

console.log(`Static checks passed: ${REDLIB_INSTANCES.length} WWW instances match the upstream list.`);
