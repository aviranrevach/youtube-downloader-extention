import type { ExtMessage, AppState, Settings, MarkedFrame, DownloadRecord } from '../shared/types.js';
import { getSettings, saveSettings } from '../shared/storage.js';

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function getActiveYouTubeTab(): Promise<chrome.tabs.Tab | null> {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const tab = tabs[0];
  if (!tab?.url?.includes('youtube.com/watch')) return null;
  return tab;
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function renderMarkedFrames(frames: MarkedFrame[], videoUrl: string): void {
  const section = document.getElementById('marked-section')!;
  const relevant = frames.filter(f => f.videoUrl === videoUrl);
  if (relevant.length === 0) { section.style.display = 'none'; return; }
  section.style.display = 'block';
  document.getElementById('mark-count')!.textContent = String(relevant.length);
  const list = document.getElementById('mark-list')!;
  list.innerHTML = relevant.map(f =>
    `<div class="mark-item">${formatTime(f.timestamp)}</div>`
  ).join('');
}

function renderRecentDownloads(records: DownloadRecord[]): void {
  const list = document.getElementById('recent-list')!;
  if (records.length === 0) {
    list.innerHTML = '<div class="muted">No downloads yet.</div>';
    return;
  }
  list.innerHTML = records.slice(0, 8).map(r =>
    `<div class="recent-item"><div class="recent-dot"></div><div class="recent-name" title="${escapeHtml(r.filename)}">${escapeHtml(r.filename)}</div></div>`
  ).join('');
}

async function init(): Promise<void> {
  const tab = await getActiveYouTubeTab();
  const state: AppState = await chrome.runtime.sendMessage({ type: 'GET_STATE' } as ExtMessage);

  // Check native host availability
  const hostCheck = await chrome.storage.local.get('nativeHostAvailable');
  if (hostCheck['nativeHostAvailable'] === false) {
    document.getElementById('install-banner')!.style.display = 'block';
  }

  // Current video section
  const videoSection = document.getElementById('video-controls')!;
  const noVideo = document.getElementById('no-video')!;
  if (tab?.title) {
    noVideo.style.display = 'none';
    videoSection.style.display = 'block';
    document.getElementById('video-title')!.textContent =
      tab.title.replace(' - YouTube', '').trim();
  }

  renderMarkedFrames(state.markedFrames, tab?.url ?? '');
  renderRecentDownloads(state.recentDownloads);

  // Populate settings form
  const settings = state.settings;
  (document.getElementById('settings-quality') as HTMLSelectElement).value = settings.defaultQuality;
  (document.getElementById('settings-image-format') as HTMLSelectElement).value = settings.defaultImageFormat;
  (document.getElementById('settings-ts-format') as HTMLSelectElement).value = settings.defaultTimestampFormat;
  (document.getElementById('save-path') as HTMLInputElement).value = settings.defaultSavePath;

  bindEvents(tab, settings);
}

function bindEvents(tab: chrome.tabs.Tab | null, settings: Settings): void {
  // Settings toggle
  document.getElementById('settings-toggle')?.addEventListener('click', () => {
    const main = document.getElementById('main-view')!;
    const settingsView = document.getElementById('settings-view')!;
    const isSettings = settingsView.style.display !== 'none';
    main.style.display = isSettings ? 'block' : 'none';
    settingsView.style.display = isSettings ? 'none' : 'block';
  });

  // Save settings
  document.getElementById('save-settings')?.addEventListener('click', async () => {
    const updated: Settings = {
      defaultSavePath: (document.getElementById('save-path') as HTMLInputElement).value,
      defaultQuality: (document.getElementById('settings-quality') as HTMLSelectElement).value,
      defaultImageFormat: (document.getElementById('settings-image-format') as HTMLSelectElement).value as 'png' | 'jpg',
      defaultTimestampFormat: (document.getElementById('settings-ts-format') as HTMLSelectElement).value as 'human' | 'hms' | 'seconds',
    };
    await saveSettings(updated);
    document.getElementById('settings-toggle')?.click();
  });

  // Pick folder
  document.getElementById('pick-folder')?.addEventListener('click', async () => {
    const currentSettings = await getSettings();
    const response = await chrome.runtime.sendMessage({
      type: 'OPEN_FOLDER_PICKER',
      payload: { defaultPath: currentSettings.defaultSavePath },
    } as ExtMessage);
    if (response?.success) {
      const data = response.data as { path: string };
      if (data.path) (document.getElementById('save-path') as HTMLInputElement).value = data.path;
    }
  });

  if (!tab?.id) return;

  // Download video
  document.getElementById('dl-video')?.addEventListener('click', async () => {
    const quality = (document.getElementById('quality-select') as HTMLSelectElement).value;
    const status = document.getElementById('dl-status')!;
    status.textContent = '⏳ Downloading…';
    const response = await chrome.runtime.sendMessage({
      type: 'DOWNLOAD_VIDEO',
      payload: { url: tab.url, quality, savePath: settings.defaultSavePath },
    } as ExtMessage);
    if (response?.success) {
      status.style.color = '#4caf50';
      status.textContent = `✓ ${(response.data as { filename: string }).filename}`;
    } else {
      status.style.color = '#e94560';
      status.textContent = `⚠ ${response?.error ?? 'Failed'}`;
    }
  });

  // Download audio
  document.getElementById('dl-audio')?.addEventListener('click', async () => {
    const status = document.getElementById('dl-status')!;
    status.style.color = '#888';
    status.textContent = '⏳ Extracting audio…';
    const response = await chrome.runtime.sendMessage({
      type: 'DOWNLOAD_AUDIO',
      payload: { url: tab.url, savePath: settings.defaultSavePath },
    } as ExtMessage);
    if (response?.success) {
      status.style.color = '#4caf50';
      status.textContent = `✓ ${(response.data as { filename: string }).filename}`;
    } else {
      status.style.color = '#e94560';
      status.textContent = `⚠ ${response?.error ?? 'Failed'}`;
    }
  });

  // Download all frames
  document.getElementById('dl-all-frames')?.addEventListener('click', async () => {
    const response = await chrome.runtime.sendMessage({
      type: 'SNAP_ALL_MARKED',
      payload: {},
    } as ExtMessage);
    if (response?.success) window.close();
  });
}

document.addEventListener('DOMContentLoaded', init);
