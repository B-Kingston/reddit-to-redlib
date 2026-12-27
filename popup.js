/* global REDLIB_INSTANCES, REDLIB_DEFAULT_HOST */
(() => {
  "use strict";

  const form = document.getElementById("instance-form");
  const list = document.getElementById("instance-list");
  const template = document.getElementById("instance-template");
  const subtitle = document.getElementById("hero-subtitle");
  const feedback = document.getElementById("feedback");
  const statusPill = document.getElementById("status-pill");
  const statusLabel = document.getElementById("status-label");

  let currentHost = null;
  let busy = false;

  function countryFlag(code) {
    return String.fromCodePoint(
      ...Array.from(code.toUpperCase(), (letter) => 0x1f1e6 + letter.charCodeAt(0) - 65),
    );
  }

  function renderInstances() {
    for (const instance of REDLIB_INSTANCES) {
      const card = template.content.firstElementChild.cloneNode(true);
      const input = card.querySelector("input");
      const badges = card.querySelector(".badges");

      input.value = instance.host;
      input.setAttribute("aria-label", `${instance.host}, ${instance.countryName}, ${instance.version}`);

      card.querySelector(".host").textContent = instance.host;
      card.querySelector(".flag").textContent = countryFlag(instance.country);
      card.querySelector(".country-code").textContent = instance.country;
      card.querySelector(".country-name").textContent = instance.countryName;
      card.querySelector(".version").textContent = instance.version;

      for (const badgeName of instance.badges) {
        const badge = document.createElement("span");
        badge.className = `badge badge--${badgeName.toLowerCase()}`;
        badge.textContent = badgeName;
        badges.append(badge);
      }

      list.append(card);
    }
  }

  function setPillState(state) {
    statusPill.classList.toggle("is-saving", state === "saving");
    statusLabel.textContent = state === "saving" ? "Saving" : "Active";
  }

  function setFeedback(text, tone = "") {
    feedback.textContent = text;
    feedback.classList.toggle("is-success", tone === "success");
    feedback.classList.toggle("is-error", tone === "error");
  }

  function markSelected(host) {
    currentHost = host;
    for (const card of list.querySelectorAll(".instance")) {
      const input = card.querySelector("input");
      const selected = input.value === host;
      input.checked = selected;
      card.classList.toggle("is-selected", selected);
    }
    subtitle.textContent = `reddit.com → ${host}`;
    subtitle.title = subtitle.textContent;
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
    const nextHost = input.value;
    busy = true;
    markSelected(nextHost);
    setPillState("saving");
    setFeedback(`Switching to ${nextHost}…`);

    try {
      const savedHost = await requestState({ type: "selectInstance", host: nextHost });
      markSelected(savedHost);
      setFeedback(`Now redirecting reddit.com to ${savedHost}`, "success");
    } catch (error) {
      markSelected(previousHost);
      setFeedback(`Couldn't save: ${error.message}`, "error");
    } finally {
      busy = false;
      setPillState("active");
    }
  });

  async function init() {
    renderInstances();
    markSelected(REDLIB_DEFAULT_HOST);
    setPillState("saving");
    try {
      const host = await requestState({ type: "getState" });
      markSelected(host);
      setFeedback(`Ready — reddit.com goes to ${host}`, "success");
    } catch (error) {
      setFeedback(`Couldn't load settings: ${error.message}`, "error");
    } finally {
      setPillState("active");
    }
  }

  init();
})();
