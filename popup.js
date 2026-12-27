/* global REDLIB_INSTANCES */
(() => {
  "use strict";

  const form = document.getElementById("instance-form");
  const list = document.getElementById("instance-list");
  const template = document.getElementById("instance-template");
  const feedback = document.getElementById("feedback");

  let currentHost = null;
  let busy = false;

  function renderInstances() {
    for (const instance of REDLIB_INSTANCES) {
      const row = template.content.firstElementChild.cloneNode(true);
      row.querySelector("input").value = instance.host;
      row.querySelector(".host").textContent = instance.host;
      row.querySelector(".meta").textContent = [...instance.badges, instance.country, instance.version].join(" · ");
      list.append(row);
    }
  }

  function markSelected(host) {
    currentHost = host;
    for (const input of list.querySelectorAll("input")) {
      input.checked = input.value === host;
    }
  }

  async function requestState(message) {
    const response = await chrome.runtime.sendMessage(message);
    if (!response || !response.ok) {
      throw new Error((response && response.error) || "The extension background is not responding.");
    }
    return response.host;
  }

  form.addEventListener("change", async (event) => {
    const input = event.target.closest('input[name="instance"]');
    if (!input || busy || input.value === currentHost) {
      return;
    }

    const previousHost = currentHost;
    busy = true;
    markSelected(input.value);
    feedback.textContent = "";

    try {
      markSelected(await requestState({ type: "selectInstance", host: input.value }));
    } catch (error) {
      markSelected(previousHost);
      feedback.textContent = `Couldn't save: ${error.message}`;
    } finally {
      busy = false;
    }
  });

  async function init() {
    renderInstances();
    try {
      const host = await requestState({ type: "getState" });
      // Don't overwrite a choice made while this was loading.
      if (currentHost === null) {
        markSelected(host);
      }
    } catch (error) {
      feedback.textContent = `Couldn't load settings: ${error.message}`;
    }
  }

  init();
})();
