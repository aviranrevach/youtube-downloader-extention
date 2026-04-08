#!/usr/bin/env python3
"""Chrome Native Messaging host for YT Downloader."""

import os
# Ensure user-installed binaries (yt-dlp) are on PATH
os.environ['PATH'] = '/Users/aviranrevach/Library/Python/3.9/bin:' + os.environ.get('PATH', '')

import json
import struct
import sys
from typing import IO, Any, Optional

from downloader import list_formats, download_video, download_audio
from frame_extractor import snap_frame, snap_frames_batch
from folder_picker import open_folder_picker


def read_message(stdin: IO[bytes] = None) -> Optional[dict]:
    """Read one length-prefixed JSON message from stdin."""
    if stdin is None:
        stdin = sys.stdin.buffer
    raw_length = stdin.read(4)
    if not raw_length or len(raw_length) < 4:
        return None
    length = struct.unpack('<I', raw_length)[0]
    raw = stdin.read(length)
    return json.loads(raw.decode('utf-8'))


def send_message(message: dict, stdout: IO[bytes] = None) -> None:
    """Write one length-prefixed JSON message to stdout."""
    if stdout is None:
        stdout = sys.stdout.buffer
    encoded = json.dumps(message).encode('utf-8')
    stdout.write(struct.pack('<I', len(encoded)))
    stdout.write(encoded)
    stdout.flush()


def dispatch(msg: dict) -> dict:
    """Route a command to the appropriate handler."""
    action = msg.get('action', '')
    try:
        if action == 'list_formats':
            return {'success': True, 'data': list_formats(msg['url'])}
        elif action == 'download_video':
            filename = download_video(msg['url'], msg['quality'], msg['savePath'])
            return {'success': True, 'data': {'filename': filename}}
        elif action == 'download_audio':
            filename = download_audio(msg['url'], msg['savePath'])
            return {'success': True, 'data': {'filename': filename}}
        elif action == 'snap_frame':
            filename = snap_frame(
                msg['url'], msg['timestamp'], msg['videoTitle'],
                msg['imageFormat'], msg['timestampFormat'], msg['savePath']
            )
            return {'success': True, 'data': {'filename': filename}}
        elif action == 'snap_frames_batch':
            filenames = snap_frames_batch(
                msg['url'], msg['timestamps'], msg['videoTitle'],
                msg['imageFormat'], msg['timestampFormat'], msg['savePath']
            )
            return {'success': True, 'data': {'filenames': filenames}}
        elif action == 'open_folder_picker':
            path = open_folder_picker(msg.get('defaultPath', ''))
            return {'success': True, 'data': {'path': path}}
        elif action == 'ping':
            return {'success': True, 'data': 'pong'}
        else:
            return {'success': False, 'error': f'Unknown action: {action}'}
    except Exception as exc:
        return {'success': False, 'error': str(exc)}


def main() -> None:
    while True:
        msg = read_message()
        if msg is None:
            break
        response = dispatch(msg)
        send_message(response)


if __name__ == '__main__':
    main()
