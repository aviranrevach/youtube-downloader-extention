import type { PanelContext } from './panel.js';
import type { ExtMessage, FormatInfo } from '../shared/types.js';
import { getSettings, saveSettings } from '../shared/storage.js';
import { showToast } from './panel.js';

let container: HTMLElement | null = null;
let ctx: PanelContext | null = null;

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function initDownloadTab(el: HTMLElement, panelCtx: PanelContext): void {
  container = el;
  ctx = panelCtx;
  render();
}

export function destroyDownloadTab(): void {
  container = null;
  ctx = null;
}

async function render(): Promise<void> {
  if (!container) return;
  const settings = await getSettings();

  container.innerHTML = `
    <div class="ytdl-download-row">
      <select class="ytdl-select" id="ytdl-quality-select">
        <option value="1080p" ${settings.defaultQuality === '1080p' ? 'selected' : ''}>1080p MP4 (default)</option>
        <option value="720p"  ${settings.defaultQuality === '720p'  ? 'selected' : ''}>720p MP4</option>
        <option value="480p"  ${settings.defaultQuality === '480p'  ? 'selected' : ''}>480p MP4</option>
        <option value="360p"  ${settings.defaultQuality === '360p'  ? 'selected' : ''}>360p MP4</option>
        <option value="best"                                                          >Best available</option>
      </select>
      <button class="ytdl-btn ytdl-btn--primary" id="ytdl-dl-video">⬇ Video</button>
      <button class="ytdl-btn ytdl-btn--secondary" id="ytdl-dl-audio">🎵 Audio</button>
    </div>
    <div class="ytdl-save-path">
      Save to: <span id="ytdl-save-path-display">${settings.defaultSavePath || '(not set)'}</span>
      &nbsp;<a id="ytdl-change-folder">Change…</a>
    </div>
    <div id="ytdl-dl-status" style="margin-top:10px;font-size:12px;color:#888;"></div>
  `;

  // Load real formats in background
  loadFormats();

  bindDownloadEvents();
}

async function loadFormats(): Promise<void> {
  if (!ctx || !container) return;
  const select = container.querySelector<HTMLSelectElement>('#ytdl-quality-select');
  if (!select) return;

  const response = await chrome.runtime.sendMessage({
    type: 'LIST_FORMATS',
    payload: { url: ctx.getUrl() },
  } as ExtMessage);

  if (!response?.success) return;

  const formats = (response.data as FormatInfo[]).filter(f =>
    f.resolution && f.resolution !== 'audio only' && f.ext !== 'mhtml'
  );
  if (formats.length === 0) return;

  select.innerHTML = formats.map(f =>
    `<option value="${escapeHtml(f.formatId)}">${escapeHtml(f.label || f.resolution)} (${escapeHtml(f.ext)})</option>`
  ).join('');

  // Select the best 1080p option if available
  const opt1080 = Array.from(select.options).find(o => o.text.includes('1080'));
  if (opt1080) opt1080.selected = true;
}

function bindDownloadEvents(): void {
  if (!container || !ctx) return;

  container.querySelector('#ytdl-dl-video')?.addEventListener('click', () => handleDownload('video'));
  container.querySelector('#ytdl-dl-audio')?.addEventListener('click', () => handleDownload('audio'));
  container.querySelector('#ytdl-change-folder')?.addEventListener('click', handleChangeFolder);
}

async function handleDownload(type: 'video' | 'audio'): Promise<void> {
  if (!ctx || !container) return;
  const settings = await getSettings();
  const select = container.querySelector<HTMLSelectElement>('#ytdl-quality-select');
  const quality = select?.value ?? settings.defaultQuality;
  const status = container.querySelector<HTMLElement>('#ytdl-dl-status')!;
  status.textContent = type === 'video' ? '⏳ Downloading video…' : '⏳ Extracting audio…';

  const msgType: ExtMessage['type'] = type === 'video' ? 'DOWNLOAD_VIDEO' : 'DOWNLOAD_AUDIO';
  const payload = type === 'video'
    ? { url: ctx.getUrl(), quality, savePath: settings.defaultSavePath }
    : { url: ctx.getUrl(), savePath: settings.defaultSavePath };

  const response = await chrome.runtime.sendMessage({ type: msgType, payload } as ExtMessage);
  status.textContent = '';

  if (response?.success) {
    const data = response.data as { filename: string };
    showToast(`✓ Saved: ${data.filename}`);
  } else {
    showToast(`Error: ${response?.error ?? 'Download failed'}`, true);
    status.textContent = `Error: ${response?.error ?? 'Download failed'}`;
  }
}

async function handleChangeFolder(): Promise<void> {
  const settings = await getSettings();
  const response = await chrome.runtime.sendMessage({
    type: 'OPEN_FOLDER_PICKER',
    payload: { defaultPath: settings.defaultSavePath },
  } as ExtMessage);

  if (response?.success) {
    const data = response.data as { path: string };
    if (data.path) {
      settings.defaultSavePath = data.path;
      await saveSettings(settings);
      const display = container?.querySelector('#ytdl-save-path-display');
      if (display) display.textContent = data.path;
    }
  }
}
