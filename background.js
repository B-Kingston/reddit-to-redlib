/* global REDLIB_INSTANCES, REDLIB_DEFAULT_HOST */
importScripts("instances.js");

const STORAGE_KEY = "selectedHost";
const RULE_ID = 1001;
const ALLOWED_HOSTS = new Set(REDLIB_INSTANCES.map((instance) => instance.host));

function normalizeHost(value) {
  return typeof value === "string" && ALLOWED_HOSTS.has(value)
    ? value
    : REDLIB_DEFAULT_HOST;
}

function buildRedirectRule(host) {
  return {
    id: RULE_ID,
    priority: 1,
    action: {
      type: "redirect",
      redirect: {
        transform: {
          scheme: "https",
          host,
          port: "443",
        },
      },
    },
    condition: {
      // Matches reddit.com and every subdomain, e.g. www, old, new, np, m.
      requestDomains: ["reddit.com"],
      resourceTypes: ["main_frame"],
    },
  };
}

async function getSelectedHost() {
  const stored = await chrome.storage.local.get(STORAGE_KEY);
  return normalizeHost(stored[STORAGE_KEY]);
}

async function applyRedirect(host) {
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: [RULE_ID],
    addRules: [buildRedirectRule(host)],
  });
  await chrome.action.setTitle({ title: `Reddit → Redlib · ${host}` });
}

async function syncFromStorage() {
  let host = await getSelectedHost();
  const stored = await chrome.storage.local.get(STORAGE_KEY);
  if (stored[STORAGE_KEY] !== host) {
    await chrome.storage.local.set({ [STORAGE_KEY]: host });
  }
  await applyRedirect(host);
  return host;
}

async function selectInstance(value) {
  const host = normalizeHost(value);
  if (host !== value) {
    throw new Error("That instance is not in the supported list.");
  }
  await applyRedirect(host);
  await chrome.storage.local.set({ [STORAGE_KEY]: host });
  return host;
}

chrome.runtime.onInstalled.addListener(() => {
  syncFromStorage().catch((error) => console.error("Redlib install sync failed:", error));
});

chrome.runtime.onStartup.addListener(() => {
  syncFromStorage().catch((error) => console.error("Redlib startup sync failed:", error));
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || typeof message !== "object") {
    sendResponse({ ok: false, error: "Unknown request." });
    return false;
  }

  if (message.type === "getState") {
    getSelectedHost()
      .then((host) => sendResponse({ ok: true, host }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  if (message.type === "selectInstance") {
    selectInstance(message.host)
      .then((host) => sendResponse({ ok: true, host }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  sendResponse({ ok: false, error: "Unknown request." });
  return false;
});
