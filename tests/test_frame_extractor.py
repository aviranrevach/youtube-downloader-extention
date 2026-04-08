import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'native-host'))
import frame_extractor


def test_format_timestamp_human():
    assert frame_extractor.format_timestamp(102.4, 'human') == '01m42s'


def test_format_timestamp_human_zero_hours():
    assert frame_extractor.format_timestamp(5.0, 'human') == '00m05s'


def test_format_timestamp_hms():
    assert frame_extractor.format_timestamp(3723.0, 'hms') == '01-02-03'


def test_format_timestamp_seconds():
    assert frame_extractor.format_timestamp(102.4, 'seconds') == '102s'


def test_sanitize_title_replaces_spaces():
    assert frame_extractor.sanitize_title('Hello World!') == 'Hello_World'


def test_sanitize_title_removes_special_chars():
    assert frame_extractor.sanitize_title('My Video: Part #1') == 'My_Video_Part_1'


def test_build_filename_human():
    name = frame_extractor.build_filename('My Video', 102.4, 'human', 'png')
    assert name == 'My_Video_01m42s.png'


def test_build_filename_jpg():
    name = frame_extractor.build_filename('My Video', 5.0, 'human', 'jpg')
    assert name == 'My_Video_00m05s.jpg'
