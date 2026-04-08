import os
import sys
import re

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'native-host'))
import downloader


def test_format_selector_1080p():
    sel = downloader.format_selector('1080p')
    assert '1080' in sel


def test_format_selector_best():
    sel = downloader.format_selector('best')
    assert sel == 'bestvideo+bestaudio/best'


def test_format_selector_720p():
    sel = downloader.format_selector('720p')
    assert '720' in sel


def test_parse_formats_extracts_resolution():
    # Simulate yt-dlp JSON output for one format
    raw = {
        'format_id': '137',
        'resolution': '1920x1080',
        'ext': 'mp4',
        'format_note': '1080p',
    }
    result = downloader.parse_format(raw)
    assert result['formatId'] == '137'
    assert result['resolution'] == '1920x1080'
    assert result['ext'] == 'mp4'
    assert '1080' in result['label']


def test_parse_format_handles_missing_note():
    raw = {'format_id': '140', 'resolution': 'audio only', 'ext': 'm4a', 'format_note': ''}
    result = downloader.parse_format(raw)
    assert result['formatId'] == '140'
    assert result['label']  # Should not be empty
