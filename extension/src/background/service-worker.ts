import type {
  ExtMessage, NativeCommand, NativeResponse,
  AppState, MarkedFrame, DownloadRecord,
} from '../shared/types.js';
import {
  getSettings, getMarkedFrames, saveMarkedFrames,
  addMarkedFrame, clearMarkedFrames, addDownloadRecord, getRecentDownloads,
} from '../shared/storage.js';

const NATIVE_HOST = 'com.ytdownloader.host';

function connectNativeHost(): chrome.runtime.Port {
  return chrome.runtime.connectNative(NATIVE_HOST);
}

async function sendToNativeHost(command: NativeCommand): Promise<NativeResponse> {
  return new Promise((resolve) => {
    const port = connectNativeHost();
    port.onMessage.addListener((response: NativeResponse) => {
      port.disconnect();
      resolve(response);
    });
    port.onDisconnect.addListener(() => {
      if (chrome.runtime.lastError) {
        resolve({ success: false, error: chrome.runtime.lastError.message ?? 'Native host disconnected' });
      }
    });
    port.postMessage(command);
  });
}

async function getFullState(): Promise<AppState> {
  const [settings, markedFrames, recentDownloads] = await Promise.all([
    getSettings(),
    getMarkedFrames(),
    getRecentDownloads(),
  ]);
  return { settings, markedFrames, recentDownloads };
}

chrome.runtime.onMessage.addListener(
  (message: ExtMessage, _sender, sendResponse) => {
    handleMessage(message).then(sendResponse);
    return true; // Keep message channel open for async response
  }
);

async function handleMessage(message: ExtMessage): Promise<unknown> {
  const settings = await getSettings();

  switch (message.type) {
    case 'GET_STATE':
      return getFullState();

    case 'MARK_FRAME': {
      const frame = message.payload as MarkedFrame;
      const updated = await addMarkedFrame(frame);
      return { success: true, data: { markedFrames: updated } };
    }

    case 'SNAP_FRAME': {
      const payload = message.payload as {
        url: string; timestamp: number; videoTitle: string; savePath?: string;
      };
      const response = await sendToNativeHost({
        action: 'snap_frame',
        url: payload.url,
        timestamp: payload.timestamp,
        videoTitle: payload.videoTitle,
        imageFormat: settings.defaultImageFormat,
        timestampFormat: settings.defaultTimestampFormat,
        savePath: payload.savePath ?? settings.defaultSavePath,
      });
      if (response.success) {
        const data = response.data as { filename: string };
        await addDownloadRecord({ filename: data.filename, completedAt: Date.now(), type: 'frame' });
      }
      return response;
    }

    case 'SNAP_ALL_MARKED': {
      const payload = message.payload as { savePath?: string; imageFormat?: string; timestampFormat?: string };
      const frames = await getMarkedFrames();
      if (frames.length === 0) return { success: false, error: 'No marked frames' };

      // Group by video URL (in practice usually one video)
      const byUrl = frames.reduce<Record<string, MarkedFrame[]>>((acc, f) => {
        (acc[f.videoUrl] ??= []).push(f);
        return acc;
      }, {});

      const allFilenames: string[] = [];
      for (const [url, group] of Object.entries(byUrl)) {
        const response = await sendToNativeHost({
          action: 'snap_frames_batch',
          url,
          timestamps: group.map(f => f.timestamp),
          videoTitle: group[0]!.videoTitle,
          imageFormat: (payload.imageFormat ?? settings.defaultImageFormat) as 'png' | 'jpg',
          timestampFormat: (payload.timestampFormat ?? settings.defaultTimestampFormat) as 'human' | 'hms' | 'seconds',
          savePath: payload.savePath ?? settings.defaultSavePath,
        });
        if (response.success) {
          const data = response.data as { filenames: string[] };
          allFilenames.push(...data.filenames);
          for (const filename of data.filenames) {
            await addDownloadRecord({ filename, completedAt: Date.now(), type: 'frame' });
          }
        }
      }
      await clearMarkedFrames();
      return { success: true, data: { filenames: allFilenames } };
    }

    case 'DOWNLOAD_VIDEO': {
      const payload = message.payload as { url: string; quality?: string; savePath?: string };
      const response = await sendToNativeHost({
        action: 'download_video',
        url: payload.url,
        quality: payload.quality ?? settings.defaultQuality,
        savePath: payload.savePath ?? settings.defaultSavePath,
      });
      if (response.success) {
        const data = response.data as { filename: string };
        await addDownloadRecord({ filename: data.filename, completedAt: Date.now(), type: 'video' });
      }
      return response;
    }

    case 'DOWNLOAD_AUDIO': {
      const payload = message.payload as { url: string; savePath?: string };
      const response = await sendToNativeHost({
        action: 'download_audio',
        url: payload.url,
        savePath: payload.savePath ?? settings.defaultSavePath,
      });
      if (response.success) {
        const data = response.data as { filename: string };
        await addDownloadRecord({ filename: data.filename, completedAt: Date.now(), type: 'audio' });
      }
      return response;
    }

    case 'LIST_FORMATS': {
      const payload = message.payload as { url: string };
      return sendToNativeHost({ action: 'list_formats', url: payload.url });
    }

    case 'OPEN_FOLDER_PICKER': {
      const payload = message.payload as { defaultPath: string };
      return sendToNativeHost({ action: 'open_folder_picker', defaultPath: payload.defaultPath });
    }

    default:
      return { success: false, error: `Unknown message type: ${message.type}` };
  }
}

// Check native host availability on startup and store result
async function checkNativeHostAvailable(): Promise<void> {
  try {
    const port = chrome.runtime.connectNative(NATIVE_HOST);
    port.onMessage.addListener(() => {
      port.disconnect();
      chrome.storage.local.set({ nativeHostAvailable: true });
    });
    port.onDisconnect.addListener(() => {
      const available = !chrome.runtime.lastError;
      chrome.storage.local.set({ nativeHostAvailable: available });
    });
    // Send a harmless ping — if host is running, it'll respond
    // If not, onDisconnect fires immediately with lastError
    port.postMessage({ action: 'ping' });
  } catch {
    chrome.storage.local.set({ nativeHostAvailable: false });
  }
}

chrome.runtime.onInstalled.addListener(checkNativeHostAvailable);
chrome.runtime.onStartup.addListener(checkNativeHostAvailable);
