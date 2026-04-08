import json
import struct
import sys
import os
import io

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'native-host'))
import host


def make_message(data: dict) -> bytes:
    """Encode a message as Chrome native messaging format."""
    encoded = json.dumps(data).encode('utf-8')
    return struct.pack('<I', len(encoded)) + encoded


def test_read_message_returns_dict():
    data = {'action': 'list_formats', 'url': 'https://youtube.com/watch?v=abc'}
    raw = make_message(data)
    stdin = io.BytesIO(raw)
    result = host.read_message(stdin)
    assert result == data


def test_read_message_returns_none_on_empty():
    stdin = io.BytesIO(b'')
    result = host.read_message(stdin)
    assert result is None


def test_send_message_encodes_correctly():
    data = {'success': True, 'data': {'path': '/tmp/test.png'}}
    stdout = io.BytesIO()
    host.send_message(data, stdout)
    stdout.seek(0)
    length_bytes = stdout.read(4)
    length = struct.unpack('<I', length_bytes)[0]
    body = stdout.read(length)
    assert json.loads(body.decode('utf-8')) == data


def test_dispatch_unknown_action_returns_error():
    result = host.dispatch({'action': 'nonexistent_action'})
    assert result['success'] is False
    assert 'unknown action' in result['error'].lower()
