import type { Settings, MarkedFrame, DownloadRecord } from './types.js';
import { DEFAULT_SETTINGS as DEFAULTS } from './types.js';

export async function getSettings(): Promise<Settings> {
  const result = await chrome.storage.sync.get('settings');
  return { ...DEFAULTS, ...(result['settings'] as Partial<Settings> ?? {}) };
}

export async function saveSettings(settings: Settings): Promise<void> {
  await chrome.storage.sync.set({ settings });
}

export async function getMarkedFrames(): Promise<MarkedFrame[]> {
  const result = await chrome.storage.local.get('markedFrames');
  return (result['markedFrames'] as MarkedFrame[]) ?? [];
}

export async function saveMarkedFrames(frames: MarkedFrame[]): Promise<void> {
  await chrome.storage.local.set({ markedFrames: frames });
}

export async function addMarkedFrame(frame: MarkedFrame): Promise<MarkedFrame[]> {
  const existing = await getMarkedFrames();
  const updated = [...existing, frame];
  await saveMarkedFrames(updated);
  return updated;
}

export async function clearMarkedFrames(): Promise<void> {
  await chrome.storage.local.set({ markedFrames: [] });
}

export async function getRecentDownloads(): Promise<DownloadRecord[]> {
  const result = await chrome.storage.local.get('recentDownloads');
  return (result['recentDownloads'] as DownloadRecord[]) ?? [];
}

export async function addDownloadRecord(record: DownloadRecord): Promise<void> {
  const existing = await getRecentDownloads();
  const updated = [record, ...existing].slice(0, 20); // keep last 20
  await chrome.storage.local.set({ recentDownloads: updated });
}
