import { initPanel, destroyPanel } from './panel.js';

const BUTTON_ID = 'ytdl-save-btn';

function getVideoElement(): HTMLVideoElement | null {
  return document.querySelector('video');
}

function getCurrentVideoUrl(): string {
  return window.location.href;
}

function getCurrentVideoTitle(): string {
  const el = document.querySelector('h1.ytd-watch-metadata yt-formatted-string, h1.title');
  return el?.textContent?.trim() ?? document.title.replace(' - YouTube', '').trim();
}

function getCurrentTimestamp(): number {
  return getVideoElement()?.currentTime ?? 0;
}

// Expose helpers for use by child modules
export { getCurrentVideoUrl, getCurrentVideoTitle, getCurrentTimestamp };

let buttonObserver: MutationObserver | null = null;

function injectSaveButton(): void {
  const rightControls = document.querySelector('.ytp-right-controls');
  if (!rightControls) return;

  // Already there — nothing to do
  if (document.getElementById(BUTTON_ID)) return;

  const btn = document.createElement('button');
  btn.id = BUTTON_ID;
  btn.className = 'ytdl-save-btn ytp-button';
  btn.title = 'YT Downloader';
  btn.innerHTML = `
    <svg viewBox="0 0 24 24" width="18" height="18" fill="white">
      <path d="M19 9h-4V3H9v6H5l7 7 7-7z"/>
      <path d="M5 20h14v-2H5v2z"/>
    </svg>
  `;
  btn.addEventListener('click', () => togglePanel());

  const ccButton = rightControls.querySelector('.ytp-subtitles-button');
  if (ccButton) {
    rightControls.insertBefore(btn, ccButton);
  } else {
    rightControls.prepend(btn);
  }

  // Watch for YouTube removing our button and re-inject immediately
  buttonObserver?.disconnect();
  buttonObserver = new MutationObserver(() => {
    if (!document.getElementById(BUTTON_ID)) {
      const rc = document.querySelector('.ytp-right-controls');
      if (rc) injectSaveButton();
    }
  });
  buttonObserver.observe(rightControls, { childList: true, subtree: true });
}

let panelVisible = false;

function togglePanel(): void {
  panelVisible = !panelVisible;
  const btn = document.getElementById(BUTTON_ID);
  if (panelVisible) {
    btn?.classList.add('ytdl-save-btn--active');
    initPanel({ getUrl: getCurrentVideoUrl, getTitle: getCurrentVideoTitle, getTimestamp: getCurrentTimestamp });
  } else {
    btn?.classList.remove('ytdl-save-btn--active');
    destroyPanel();
  }
}

function cleanup(): void {
  document.getElementById(BUTTON_ID)?.remove();
  destroyPanel();
  panelVisible = false;
}

// YouTube is a SPA — watch for navigation
function observeNavigation(): void {
  document.addEventListener('yt-navigate-finish', () => {
    cleanup();
    // Re-inject after a short delay for the player to render
    setTimeout(() => {
      if (window.location.pathname === '/watch') {
        injectSaveButton();
      }
    }, 1500);
  });
}

// Initial injection
function init(): void {
  if (window.location.pathname !== '/watch') return;

  // Poll continuously — YouTube re-renders the player and removes injected elements
  setInterval(() => {
    if (window.location.pathname === '/watch') {
      injectSaveButton();
    }
  }, 1000);

  observeNavigation();
}

init();
