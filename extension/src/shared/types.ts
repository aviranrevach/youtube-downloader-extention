export type TimestampFormat = 'human' | 'hms' | 'seconds';
export type ImageFormat = 'png' | 'jpg';
export type VideoQuality = '1080p' | '720p' | '480p' | '360p' | 'best' | string;

// ── Native host commands ──────────────────────────────────────────────────────

export interface SnapFrameCommand {
  action: 'snap_frame';
  url: string;
  timestamp: number;
  videoTitle: string;
  imageFormat: ImageFormat;
  timestampFormat: TimestampFormat;
  savePath: string;
}

export interface SnapFramesBatchCommand {
  action: 'snap_frames_batch';
  url: string;
  timestamps: number[];
  videoTitle: string;
  imageFormat: ImageFormat;
  timestampFormat: TimestampFormat;
  savePath: string;
}

export interface DownloadVideoCommand {
  action: 'download_video';
  url: string;
  quality: VideoQuality;
  savePath: string;
}

export interface DownloadAudioCommand {
  action: 'download_audio';
  url: string;
  savePath: string;
}

export interface ListFormatsCommand {
  action: 'list_formats';
  url: string;
}

export interface OpenFolderPickerCommand {
  action: 'open_folder_picker';
  defaultPath: string;
}

export type NativeCommand =
  | SnapFrameCommand
  | SnapFramesBatchCommand
  | DownloadVideoCommand
  | DownloadAudioCommand
  | ListFormatsCommand
  | OpenFolderPickerCommand;

// ── Native host responses ─────────────────────────────────────────────────────

export interface NativeResponse<T = unknown> {
  success: boolean;
  error?: string;
  data?: T;
}

export interface FormatInfo {
  formatId: string;
  resolution: string;
  ext: string;
  label: string;
}

// ── Extension internal messages (content ↔ service worker ↔ popup) ───────────

export type ExtMessageType =
  | 'SNAP_FRAME'
  | 'MARK_FRAME'
  | 'SNAP_ALL_MARKED'
  | 'DOWNLOAD_VIDEO'
  | 'DOWNLOAD_AUDIO'
  | 'LIST_FORMATS'
  | 'OPEN_FOLDER_PICKER'
  | 'GET_STATE'
  | 'STATE_UPDATE';

export interface ExtMessage {
  type: ExtMessageType;
  payload?: unknown;
}

// ── App state ─────────────────────────────────────────────────────────────────

export interface Settings {
  defaultSavePath: string;
  defaultQuality: VideoQuality;
  defaultImageFormat: ImageFormat;
  defaultTimestampFormat: TimestampFormat;
}

export const DEFAULT_SETTINGS: Settings = {
  defaultSavePath: '~/Downloads',
  defaultQuality: '1080p',
  defaultImageFormat: 'png',
  defaultTimestampFormat: 'human',
};

export interface MarkedFrame {
  timestamp: number;
  videoUrl: string;
  videoTitle: string;
}

export interface DownloadRecord {
  filename: string;
  completedAt: number;
  type: 'video' | 'audio' | 'frame';
}

export interface AppState {
  markedFrames: MarkedFrame[];
  recentDownloads: DownloadRecord[];
  settings: Settings;
}
