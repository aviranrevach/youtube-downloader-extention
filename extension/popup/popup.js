"use strict";
(() => {
  // extension/src/shared/types.ts
  var DEFAULT_SETTINGS = {
    defaultSavePath: "",
    defaultQuality: "1080p",
    defaultImageFormat: "png",
    defaultTimestampFormat: "human"
  };

  // extension/src/shared/storage.ts
  async function getSettings() {
    const result = await chrome.storage.sync.get("settings");
    return { ...DEFAULT_SETTINGS, ...result["settings"] ?? {} };
  }
  async function saveSettings(settings) {
    await chrome.storage.sync.set({ settings });
  }

  // extension/src/popup/popup.ts
  async function getActiveYouTubeTab() {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const tab = tabs[0];
    if (!tab?.url?.includes("youtube.com/watch"))
      return null;
    return tab;
  }
  function formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s.toString().padStart(2, "0")}`;
  }
  function renderMarkedFrames(frames, videoUrl) {
    const section = document.getElementById("marked-section");
    const relevant = frames.filter((f) => f.videoUrl === videoUrl);
    if (relevant.length === 0) {
      section.style.display = "none";
      return;
    }
    section.style.display = "block";
    document.getElementById("mark-count").textContent = String(relevant.length);
    const list = document.getElementById("mark-list");
    list.innerHTML = relevant.map(
      (f) => `<div class="mark-item">${formatTime(f.timestamp)}</div>`
    ).join("");
  }
  function renderRecentDownloads(records) {
    const list = document.getElementById("recent-list");
    if (records.length === 0) {
      list.innerHTML = '<div class="muted">No downloads yet.</div>';
      return;
    }
    list.innerHTML = records.slice(0, 8).map(
      (r) => `<div class="recent-item"><div class="recent-dot"></div><div class="recent-name" title="${r.filename}">${r.filename}</div></div>`
    ).join("");
  }
  async function init() {
    const tab = await getActiveYouTubeTab();
    const state = await chrome.runtime.sendMessage({ type: "GET_STATE" });
    const hostCheck = await chrome.storage.local.get("nativeHostAvailable");
    if (hostCheck["nativeHostAvailable"] === false) {
      document.getElementById("install-banner").style.display = "block";
    }
    const videoSection = document.getElementById("video-controls");
    const noVideo = document.getElementById("no-video");
    if (tab?.title) {
      noVideo.style.display = "none";
      videoSection.style.display = "block";
      document.getElementById("video-title").textContent = tab.title.replace(" - YouTube", "").trim();
    }
    renderMarkedFrames(state.markedFrames, tab?.url ?? "");
    renderRecentDownloads(state.recentDownloads);
    const settings = state.settings;
    document.getElementById("settings-quality").value = settings.defaultQuality;
    document.getElementById("settings-image-format").value = settings.defaultImageFormat;
    document.getElementById("settings-ts-format").value = settings.defaultTimestampFormat;
    document.getElementById("save-path").value = settings.defaultSavePath;
    bindEvents(tab, settings);
  }
  function bindEvents(tab, settings) {
    document.getElementById("settings-toggle")?.addEventListener("click", () => {
      const main = document.getElementById("main-view");
      const settingsView = document.getElementById("settings-view");
      const isSettings = settingsView.style.display !== "none";
      main.style.display = isSettings ? "block" : "none";
      settingsView.style.display = isSettings ? "none" : "block";
    });
    document.getElementById("save-settings")?.addEventListener("click", async () => {
      const updated = {
        defaultSavePath: document.getElementById("save-path").value,
        defaultQuality: document.getElementById("settings-quality").value,
        defaultImageFormat: document.getElementById("settings-image-format").value,
        defaultTimestampFormat: document.getElementById("settings-ts-format").value
      };
      await saveSettings(updated);
      document.getElementById("settings-toggle")?.click();
    });
    document.getElementById("pick-folder")?.addEventListener("click", async () => {
      const currentSettings = await getSettings();
      const response = await chrome.runtime.sendMessage({
        type: "OPEN_FOLDER_PICKER",
        payload: { defaultPath: currentSettings.defaultSavePath }
      });
      if (response?.success) {
        const data = response.data;
        if (data.path)
          document.getElementById("save-path").value = data.path;
      }
    });
    if (!tab?.id)
      return;
    document.getElementById("dl-video")?.addEventListener("click", async () => {
      const quality = document.getElementById("quality-select").value;
      const status = document.getElementById("dl-status");
      status.textContent = "\u23F3 Downloading\u2026";
      const response = await chrome.runtime.sendMessage({
        type: "DOWNLOAD_VIDEO",
        payload: { url: tab.url, quality, savePath: settings.defaultSavePath }
      });
      status.textContent = response?.success ? `\u2713 ${response.data.filename}` : `Error: ${response?.error ?? "Failed"}`;
    });
    document.getElementById("dl-audio")?.addEventListener("click", async () => {
      const status = document.getElementById("dl-status");
      status.textContent = "\u23F3 Extracting audio\u2026";
      const response = await chrome.runtime.sendMessage({
        type: "DOWNLOAD_AUDIO",
        payload: { url: tab.url, savePath: settings.defaultSavePath }
      });
      status.textContent = response?.success ? `\u2713 ${response.data.filename}` : `Error: ${response?.error ?? "Failed"}`;
    });
    document.getElementById("dl-all-frames")?.addEventListener("click", async () => {
      const response = await chrome.runtime.sendMessage({
        type: "SNAP_ALL_MARKED",
        payload: {}
      });
      if (response?.success)
        window.close();
    });
  }
  document.addEventListener("DOMContentLoaded", init);
})();
//# sourceMappingURL=popup.js.map
