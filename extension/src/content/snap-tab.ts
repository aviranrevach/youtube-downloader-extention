import type { PanelContext } from './panel.js';
import type { ExtMessage, ImageFormat, TimestampFormat, MarkedFrame } from '../shared/types.js';
import { getSettings } from '../shared/storage.js';
import { getMarkedFrames } from '../shared/storage.js';
import { showToast } from './panel.js';

let container: HTMLElement | null = null;
let ctx: PanelContext | null = null;
let dropdownOpen = false;
let storageListener: ((changes: { [key: string]: chrome.storage.StorageChange }, area: string) => void) | null = null;
let clickOutsideListener: ((e: MouseEvent) => void) | null = null;

export function initSnapTab(el: HTMLElement, panelCtx: PanelContext): void {
  container = el;
  ctx = panelCtx;
  render();
  storageListener = (_changes, area) => {
    if (area === 'local') updateMarkCount();
  };
  chrome.storage.onChanged.addListener(storageListener);
}

export function destroySnapTab(): void {
  if (storageListener) {
    chrome.storage.onChanged.removeListener(storageListener);
    storageListener = null;
  }
  if (clickOutsideListener) {
    document.removeEventListener('click', clickOutsideListener);
    clickOutsideListener = null;
  }
  container = null;
  ctx = null;
}

async function render(): Promise<void> {
  if (!container) return;
  const settings = await getSettings();
  const frames = await getMarkedFrames();
  const currentUrl = ctx!.getUrl();
  const relevantFrames = frames.filter(f => f.videoUrl === currentUrl);

  container.innerHTML = `
    <div class="ytdl-snap-actions">
      <button class="ytdl-btn ytdl-btn--snap" id="ytdl-snap-now">📷 Snap Now</button>
      <button class="ytdl-btn ytdl-btn--mark" id="ytdl-mark">📌 Mark</button>
      <span class="ytdl-mark-count" id="ytdl-mark-count">${relevantFrames.length > 0 ? `${relevantFrames.length} marked` : ''}</span>
      <div class="ytdl-split-btn" style="position:relative">
        <button class="ytdl-split-btn__main" id="ytdl-save-all">
          ⬇ Save all [${settings.defaultImageFormat.toUpperCase()}]
        </button>
        <button class="ytdl-split-btn__arrow" id="ytdl-save-all-arrow">▾</button>
        <div class="ytdl-dropdown" id="ytdl-save-dropdown">
          <div class="ytdl-dropdown-section">
            <div class="ytdl-dropdown-label">Image Format</div>
            <div class="ytdl-format-toggle">
              <button class="ytdl-format-toggle__btn ${settings.defaultImageFormat === 'png' ? 'ytdl-format-toggle__btn--active' : ''}" data-format="png">PNG</button>
              <button class="ytdl-format-toggle__btn ${settings.defaultImageFormat === 'jpg' ? 'ytdl-format-toggle__btn--active' : ''}" data-format="jpg">JPG</button>
            </div>
          </div>
          <div class="ytdl-dropdown-section">
            <div class="ytdl-dropdown-label">Filename Timestamp</div>
            <div class="ytdl-radio-group">
              ${radioOption('ts-format', 'human', 'Human-readable', '01m42s', settings.defaultTimestampFormat)}
              ${radioOption('ts-format', 'hms', 'HH-MM-SS', '00-01-42', settings.defaultTimestampFormat)}
              ${radioOption('ts-format', 'seconds', 'Total seconds', '102s', settings.defaultTimestampFormat)}
            </div>
          </div>
          <div class="ytdl-filename-preview" id="ytdl-filename-preview">
            ${buildPreview(ctx!.getTitle(), ctx!.getTimestamp(), settings.defaultTimestampFormat, settings.defaultImageFormat)}
          </div>
        </div>
      </div>
    </div>
  `;

  bindEvents();
}

function radioOption(name: string, value: string, label: string, desc: string, current: string): string {
  return `
    <label class="ytdl-radio-option">
      <input type="radio" name="${name}" value="${value}" ${current === value ? 'checked' : ''}/>
      <div>
        <div>${label}</div>
        <div class="ytdl-radio-desc">${desc}</div>
      </div>
    </label>
  `;
}

function buildPreview(title: string, timestamp: number, tsFmt: string, imgFmt: string): string {
  const safe = title.replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '_');
  const ts = formatTimestampPreview(timestamp, tsFmt);
  return `${safe}_${ts}.${imgFmt}`;
}

function formatTimestampPreview(seconds: number, fmt: string): string {
  const total = Math.floor(seconds);
  if (fmt === 'human') {
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${String(m).padStart(2, '0')}m${String(s).padStart(2, '0')}s`;
  }
  if (fmt === 'hms') {
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return `${String(h).padStart(2, '0')}-${String(m).padStart(2, '0')}-${String(s).padStart(2, '0')}`;
  }
  return `${total}s`;
}

function bindEvents(): void {
  if (!container || !ctx) return;

  container.querySelector('#ytdl-snap-now')?.addEventListener('click', handleSnapNow);
  container.querySelector('#ytdl-mark')?.addEventListener('click', handleMark);
  container.querySelector('#ytdl-save-all')?.addEventListener('click', handleSaveAll);

  const arrow = container.querySelector('#ytdl-save-all-arrow');
  const dropdown = container.querySelector<HTMLElement>('#ytdl-save-dropdown');
  arrow?.addEventListener('click', (e) => {
    e.stopPropagation();
    dropdownOpen = !dropdownOpen;
    dropdown?.classList.toggle('ytdl-dropdown--open', dropdownOpen);
  });

  // Close dropdown on outside click
  if (clickOutsideListener) {
    document.removeEventListener('click', clickOutsideListener);
  }
  clickOutsideListener = (e: MouseEvent) => {
    if (!container?.contains(e.target as Node)) {
      dropdownOpen = false;
      dropdown?.classList.remove('ytdl-dropdown--open');
    }
  };
  document.addEventListener('click', clickOutsideListener);

  container.querySelectorAll<HTMLButtonElement>('.ytdl-format-toggle__btn').forEach(btn => {
    btn.addEventListener('click', () => {
      container?.querySelectorAll('.ytdl-format-toggle__btn').forEach(b => b.classList.remove('ytdl-format-toggle__btn--active'));
      btn.classList.add('ytdl-format-toggle__btn--active');
      updatePreview();
      updateSaveAllLabel(btn.dataset['format'] as ImageFormat);
    });
  });

  container.querySelectorAll<HTMLInputElement>('input[name="ts-format"]').forEach(radio => {
    radio.addEventListener('change', () => updatePreview());
  });
}

function getSelectedFormat(): ImageFormat {
  const active = container?.querySelector<HTMLButtonElement>('.ytdl-format-toggle__btn--active');
  return (active?.dataset['format'] as ImageFormat) ?? 'png';
}

function getSelectedTsFormat(): TimestampFormat {
  const checked = container?.querySelector<HTMLInputElement>('input[name="ts-format"]:checked');
  return (checked?.value as TimestampFormat) ?? 'human';
}

function updatePreview(): void {
  const preview = container?.querySelector('#ytdl-filename-preview');
  if (!preview || !ctx) return;
  preview.textContent = buildPreview(ctx.getTitle(), ctx.getTimestamp(), getSelectedTsFormat(), getSelectedFormat());
}

function updateSaveAllLabel(fmt: ImageFormat): void {
  const btn = container?.querySelector('#ytdl-save-all');
  if (btn) btn.textContent = `⬇ Save all [${fmt.toUpperCase()}]`;
}

async function updateMarkCount(): Promise<void> {
  const frames = await getMarkedFrames();
  const currentUrl = ctx?.getUrl() ?? '';
  const count = frames.filter(f => f.videoUrl === currentUrl).length;
  const el = container?.querySelector('#ytdl-mark-count');
  if (el) el.textContent = count > 0 ? `${count} marked` : '';
}

async function handleSnapNow(): Promise<void> {
  if (!ctx) return;
  const settings = await getSettings();
  const msg: ExtMessage = {
    type: 'SNAP_FRAME',
    payload: {
      url: ctx.getUrl(),
      timestamp: ctx.getTimestamp(),
      videoTitle: ctx.getTitle(),
      savePath: settings.defaultSavePath,
    },
  };
  const response = await chrome.runtime.sendMessage(msg);
  if (response?.success) {
    showToast(`✓ Saved: ${(response.data as { filename: string }).filename}`);
  } else {
    showToast(`Error: ${response?.error ?? 'Unknown error'}`, true);
  }
}

async function handleMark(): Promise<void> {
  if (!ctx) return;
  const frame: MarkedFrame = {
    timestamp: ctx.getTimestamp(),
    videoUrl: ctx.getUrl(),
    videoTitle: ctx.getTitle(),
  };
  const response = await chrome.runtime.sendMessage({ type: 'MARK_FRAME', payload: frame } as ExtMessage);
  if (response?.success) {
    showToast(`📌 Marked at ${formatTimestampPreview(frame.timestamp, 'human')}`);
  }
}

async function handleSaveAll(): Promise<void> {
  const msg: ExtMessage = {
    type: 'SNAP_ALL_MARKED',
    payload: {
      imageFormat: getSelectedFormat(),
      timestampFormat: getSelectedTsFormat(),
    },
  };
  const response = await chrome.runtime.sendMessage(msg);
  if (response?.success) {
    const data = response.data as { filenames: string[] };
    showToast(`✓ Saved ${data.filenames.length} frame(s)`);
  } else {
    showToast(`Error: ${response?.error ?? 'Unknown error'}`, true);
  }
}
