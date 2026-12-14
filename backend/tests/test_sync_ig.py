import io
import json
import os
import subprocess
import sys
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import sync_ig


class Response:
    status_code = 200

    def __init__(self, payload):
        self.payload = payload

    def json(self):
        return self.payload

    def iter_content(self, _):
        yield self.payload

    def __enter__(self):
        return self

    def __exit__(self, *_):
        pass


class MetaSession:
    def __init__(self, fail_url=None):
        self.calls = []
        self.fail_url = fail_url
        self.photo = io.BytesIO()
        Image.new('RGB', (1000, 500), 'orange').save(self.photo, 'JPEG')
        self.rows = [
            self.post('101', 'IMAGE', media_url='https://cdn.test/image'),
            self.post('102', 'CAROUSEL_ALBUM', children={'data': [{'media_type': 'IMAGE', 'media_url': 'https://cdn.test/child'}]}),
            self.post('103', 'VIDEO', thumbnail_url='https://cdn.test/video', media_url='https://cdn.test/mp4'),
        ]

    def post(self, id_, media_type, **kwargs):
        return dict(id=id_, media_type=media_type, caption='旗足', timestamp=f'2026-12-0{id_[-1]}T01:00:00Z',
                    permalink=f'https://www.instagram.com/p/{id_}/', **kwargs)

    def get(self, url, **kwargs):
        self.calls.append((url, kwargs.get('params')))
        if url.endswith('/refresh_access_token'):
            return Response({'access_token': 'renewed', 'expires_in': 60 * 86400})
        if url.endswith('/media'):
            return Response({'data': self.rows})
        result = Response(self.photo.getvalue())
        if url == self.fail_url:
            result.status_code = 503
        return result

    def __enter__(self):
        return self

    def __exit__(self, *_):
        pass


class SyncTest(unittest.TestCase):
    def setUp(self):
        temp = self.enterContext(tempfile.TemporaryDirectory())
        parent = Path(temp)
        self.root = parent / 'checkout'
        self.upstream = parent / 'remote.git'
        self.state = parent / 'state'
        self.state.mkdir()
        self.feed = self.root / sync_ig.FEED
        self.images = self.root / sync_ig.IMAGES
        self.images.mkdir(parents=True)
        self.feed.parent.mkdir(parents=True)
        self.initial = '[{"id":"99"}]\n'
        self.feed.write_text(self.initial)
        (self.images / '99.png').write_bytes(b'old placeholder')
        self.git('init', '-q', '-b', 'main')
        self.git('init', '-q', '--bare', str(self.upstream))
        self.git('remote', 'add', 'origin', str(self.upstream))
        self.git('add', '.')
        self.git('-c', 'user.name=Test', '-c', 'user.email=test@example.org', 'commit', '-qm', 'initial')
        self.git('push', '-q', 'origin', 'main')
        age = datetime.now(timezone.utc).date() - timedelta(days=46)
        self.enterContext(patch.dict(os.environ, dict(IG_ACCESS_TOKEN='bootstrap', IG_USER_ID='99',
                          IG_TOKEN_ISSUED_AT=age.isoformat(), GIT_REMOTE='origin', GIT_BRANCH='main')))

    def git(self, *args):
        return subprocess.check_output(['git', '-C', str(self.root), *args], text=True, stderr=subprocess.PIPE).strip()

    def run_sync(self, meta):
        with patch.object(sync_ig.requests, 'Session', return_value=meta):
            sync_ig.sync(self.root, self.state)

    def test_download_publish_refresh_and_unchanged_ids(self):
        meta = MetaSession()
        self.run_sync(meta)
        self.assertEqual([x['id'] for x in json.loads(self.feed.read_text())], ['103', '102', '101'])
        self.assertEqual([url for url, _ in meta.calls[2:]], ['https://cdn.test/video', 'https://cdn.test/child', 'https://cdn.test/image'])
        self.assertEqual(meta.calls[1][1]['access_token'], 'renewed')
        self.assertEqual((self.state / 'token.json').stat().st_mode & 0o777, 0o600)
        self.assertEqual({p.name for p in self.images.glob('*.png')}, {'101.png', '102.png', '103.png'})
        with Image.open(self.images / '103.png') as photo:
            self.assertEqual((photo.format, photo.size), ('PNG', (800, 400)))
        self.assertEqual(self.git('rev-parse', 'HEAD'), self.git('ls-remote', 'origin', 'refs/heads/main').split()[0])
        meta.calls.clear()
        with patch.object(sync_ig, 'git', side_effect=AssertionError('unchanged IDs must not invoke Git')):
            self.run_sync(meta)
        self.assertEqual(len(meta.calls), 1)

    def test_download_failure_leaves_public_cache_intact(self):
        with self.assertRaises(sync_ig.SyncError):
            self.run_sync(MetaSession(fail_url='https://cdn.test/child'))
        self.assertEqual(self.feed.read_text(), self.initial)
        self.assertEqual(self.git('status', '--porcelain'), '')
        self.assertEqual({p.name for p in self.images.glob('*.png')}, {'99.png'})

    def test_push_retry_does_not_make_second_commit(self):
        hook = self.upstream / 'hooks' / 'pre-receive'
        hook.write_text('#!/bin/sh\nexit 1\n')
        hook.chmod(0o755)
        with self.assertRaisesRegex(sync_ig.SyncError, 'git push'):
            self.run_sync(MetaSession())
        committed = self.git('rev-parse', 'HEAD')
        hook.unlink()
        sync_ig.push_pending(self.root, self.state)
        self.assertEqual(committed, self.git('ls-remote', 'origin', 'refs/heads/main').split()[0])
        self.assertFalse((self.state / 'pending-push.json').exists())
