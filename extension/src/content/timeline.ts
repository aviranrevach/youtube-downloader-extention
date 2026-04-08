import type { PanelContext } from './panel.js';
import { getMarkedFrames } from '../shared/storage.js';

let activeMarkers: HTMLElement[] = [];

export function initTimeline(_ctx: PanelContext): void {
  renderMarkers();
  // Re-render when storage changes (e.g. after marking)
  chrome.storage.onChanged.addListener((_changes, area) => {
    if (area === 'local') renderMarkers();
  });
}

export function destroyTimeline(): void {
  activeMarkers.forEach(m => m.remove());
  activeMarkers = [];
}

async function renderMarkers(): Promise<void> {
  destroyTimeline();

  const progressBar = document.querySelector<HTMLElement>('.ytp-progress-bar-container');
  const video = document.querySelector<HTMLVideoElement>('video');
  if (!progressBar || !video || !video.duration) return;

  const frames = await getMarkedFrames();
  const currentUrl = window.location.href;
  const relevant = frames.filter(f => f.videoUrl === currentUrl);

  for (const frame of relevant) {
    const pct = (frame.timestamp / video.duration) * 100;
    const marker = document.createElement('div');
    marker.className = 'ytdl-marker';
    marker.style.left = `${pct}%`;
    marker.title = formatTime(frame.timestamp);
    progressBar.appendChild(marker);
    activeMarkers.push(marker);
  }
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}
