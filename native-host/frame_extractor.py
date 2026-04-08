"""ffmpeg wrapper for exact-frame extraction."""

import os
import re
import shutil
import subprocess


def _ffmpeg() -> str:
    path = shutil.which('ffmpeg')
    if not path:
        raise RuntimeError('ffmpeg not found. Install with: brew install ffmpeg')
    return path


def _get_stream_url(youtube_url: str) -> str:
    """Get the direct video stream URL from yt-dlp for use with ffmpeg."""
    import shutil
    yt = shutil.which('yt-dlp')
    if not yt:
        raise RuntimeError('yt-dlp not found. Install with: pip install yt-dlp')
    result = subprocess.run(
        [yt, '--get-url', '-f', 'bestvideo', youtube_url],
        capture_output=True, text=True, check=True
    )
    return result.stdout.strip()


def format_timestamp(seconds: float, fmt: str) -> str:
    """Format seconds into a filename-safe timestamp string."""
    total = int(seconds)
    if fmt == 'human':
        m, s = divmod(total, 60)
        return f'{m:02d}m{s:02d}s'
    elif fmt == 'hms':
        h, remainder = divmod(total, 3600)
        m, s = divmod(remainder, 60)
        return f'{h:02d}-{m:02d}-{s:02d}'
    else:  # 'seconds'
        return f'{total}s'


def sanitize_title(title: str) -> str:
    """Make a video title safe for use in a filename."""
    cleaned = re.sub(r'[^\w\s-]', '', title).strip()
    return re.sub(r'[\s]+', '_', cleaned)


def build_filename(video_title: str, timestamp: float, ts_format: str, image_format: str) -> str:
    """Build the output filename for a snapped frame."""
    safe_title = sanitize_title(video_title)
    ts_str = format_timestamp(timestamp, ts_format)
    return f'{safe_title}_{ts_str}.{image_format}'


def snap_frame(
    url: str,
    timestamp: float,
    video_title: str,
    image_format: str,
    ts_format: str,
    save_path: str,
) -> str:
    """Extract one frame at `timestamp` seconds and save it. Returns filename."""
    filename = build_filename(video_title, timestamp, ts_format, image_format)
    output_path = os.path.join(save_path, filename)
    stream_url = _get_stream_url(url)
    subprocess.run(
        [
            _ffmpeg(), '-ss', str(timestamp),
            '-i', stream_url,
            '-frames:v', '1',
            '-q:v', '2',
            '-y', output_path,
        ],
        check=True, capture_output=True
    )
    return filename


def snap_frames_batch(
    url: str,
    timestamps: list,
    video_title: str,
    image_format: str,
    ts_format: str,
    save_path: str,
) -> list:
    """Extract multiple frames. Returns list of filenames."""
    filenames = []
    for ts in timestamps:
        filename = snap_frame(url, ts, video_title, image_format, ts_format, save_path)
        filenames.append(filename)
    return filenames
