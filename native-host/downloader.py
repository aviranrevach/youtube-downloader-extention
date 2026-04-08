"""yt-dlp wrapper for video/audio downloading."""

import json
import os
import subprocess
import shutil
from typing import Any


def _ytdlp() -> str:
    """Return path to yt-dlp binary, raising if not found."""
    path = shutil.which('yt-dlp') or '/usr/local/bin/yt-dlp'
    if not os.path.exists(path):
        raise RuntimeError('yt-dlp not found. Install with: pip install yt-dlp')
    return path


def _base_args() -> list:
    """Common yt-dlp args."""
    return ['--remote-components', 'ejs:github']


def format_selector(quality: str) -> str:
    """Convert a quality string to a yt-dlp format selector."""
    mapping = {
        '1080p': 'bestvideo[height<=1080]+bestaudio/best[height<=1080]',
        '720p':  'bestvideo[height<=720]+bestaudio/best[height<=720]',
        '480p':  'bestvideo[height<=480]+bestaudio/best[height<=480]',
        '360p':  'bestvideo[height<=360]+bestaudio/best[height<=360]',
        'best':  'bestvideo+bestaudio/best',
    }
    return mapping.get(quality, quality)


def parse_format(raw: dict) -> dict:
    """Extract display info from a yt-dlp format dict."""
    note = raw.get('format_note') or ''
    resolution = raw.get('resolution', '')
    label = note if note else resolution if resolution else raw.get('format_id', '')
    return {
        'formatId': str(raw.get('format_id', '')),
        'resolution': resolution,
        'ext': str(raw.get('ext', '')),
        'label': label,
    }


def list_formats(url: str) -> list:
    """Return available formats for a YouTube URL."""
    result = subprocess.run(
        [_ytdlp()] + _base_args() + ['--dump-json', '--no-download', url],
        capture_output=True, text=True, check=True
    )
    info = json.loads(result.stdout)
    formats = info.get('formats', [])
    seen: set = set()
    out = []
    for f in reversed(formats):
        fid = str(f.get('format_id', ''))
        if fid not in seen:
            seen.add(fid)
            out.append(parse_format(f))
    return out


def download_video(url: str, quality: str, save_path: str) -> str:
    """Download video, return the output filename."""
    selector = format_selector(quality)
    save_path = os.path.expanduser(save_path or '~/Downloads')
    os.makedirs(save_path, exist_ok=True)
    output_template = os.path.join(save_path, '%(title)s.%(ext)s')
    # Get the output filename first (dry run)
    result = subprocess.run(
        [_ytdlp()] + _base_args() + ['-f', selector, '--merge-output-format', 'mp4',
         '-o', output_template, '--print', 'filename', '--no-download', url],
        capture_output=True, text=True, check=True
    )
    predicted_filename = os.path.basename(result.stdout.strip())
    # Actually download
    subprocess.run(
        [_ytdlp()] + _base_args() + [
            '-f', selector,
            '--merge-output-format', 'mp4',
            '-o', output_template,
            url,
        ],
        check=True
    )
    return predicted_filename


def download_audio(url: str, save_path: str) -> str:
    """Download audio-only as MP3, return the output filename."""
    save_path = os.path.expanduser(save_path or '~/Downloads')
    os.makedirs(save_path, exist_ok=True)
    output_template = os.path.join(save_path, '%(title)s.%(ext)s')
    # Get the output filename first (dry run) — note: ext will be mp3 after conversion
    result = subprocess.run(
        [_ytdlp()] + _base_args() + [
            '-f', 'bestaudio',
            '--extract-audio', '--audio-format', 'mp3',
            '-o', output_template,
            '--print', 'filename',
            '--no-download',
            url,
        ],
        capture_output=True, text=True, check=True
    )
    predicted_filename = os.path.basename(result.stdout.strip())
    # Actually download
    subprocess.run(
        [_ytdlp()] + _base_args() + [
            '-f', 'bestaudio',
            '--extract-audio', '--audio-format', 'mp3',
            '-o', output_template,
            url,
        ],
        check=True
    )
    return predicted_filename
