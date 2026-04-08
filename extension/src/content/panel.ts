import { initSnapTab, destroySnapTab } from './snap-tab.js';
import { initDownloadTab, destroyDownloadTab } from './download-tab.js';
import { initTimeline, destroyTimeline } from './timeline.js';

export interface PanelContext {
  getUrl: () => string;
  getTitle: () => string;
  getTimestamp: () => number;
}

const PANEL_ID = 'ytdl-panel';

function getInsertionPoint(): Element | null {
  // Insert below the video player, above comments
  return document.querySelector('#below') ?? document.querySelector('#secondary');
}

export function initPanel(ctx: PanelContext): void {
  destroyPanel();

  const panel = document.createElement('div');
  panel.id = PANEL_ID;
  panel.innerHTML = `
    <div class="ytdl-tabs">
      <div class="ytdl-tab ytdl-tab--active" data-tab="snap">📷 Snap Images</div>
      <div class="ytdl-tab" data-tab="download">⬇ Download Video</div>
    </div>
    <div class="ytdl-tab-content ytdl-tab-content--active" id="ytdl-snap-content"></div>
    <div class="ytdl-tab-content" id="ytdl-download-content"></div>
  `;

  const insertionPoint = getInsertionPoint();
  if (!insertionPoint) return;
  insertionPoint.insertAdjacentElement('beforebegin', panel);

  // Tab switching
  panel.querySelectorAll<HTMLElement>('.ytdl-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      panel.querySelectorAll('.ytdl-tab').forEach(t => t.classList.remove('ytdl-tab--active'));
      panel.querySelectorAll('.ytdl-tab-content').forEach(c => c.classList.remove('ytdl-tab-content--active'));
      tab.classList.add('ytdl-tab--active');
      const target = panel.querySelector(`#ytdl-${tab.dataset['tab']}-content`);
      target?.classList.add('ytdl-tab-content--active');
    });
  });

  initSnapTab(document.getElementById('ytdl-snap-content')!, ctx);
  initDownloadTab(document.getElementById('ytdl-download-content')!, ctx);
  initTimeline(ctx);
}

export function destroyPanel(): void {
  document.getElementById(PANEL_ID)?.remove();
  destroySnapTab();
  destroyDownloadTab();
  destroyTimeline();
}

export function showToast(message: string, isError = false): void {
  const existing = document.querySelector('.ytdl-toast');
  existing?.remove();

  const toast = document.createElement('div');
  toast.className = `ytdl-toast${isError ? ' ytdl-toast--error' : ''}`;
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3500);
}
