#!/usr/bin/env python3
"""Sync the newest three Instagram posts through the Instagram Login Graph API."""
import argparse
import fcntl
import hashlib
import io
import json
import os
import re
import subprocess
import tempfile
import warnings
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlsplit

import requests
from PIL import Image, ImageOps

GRAPH = 'https://graph.instagram.com'
POST_ID = re.compile(r'[0-9]+\Z')
FEED = 'frontend/public/data/ig_feed.json'
IMAGES = 'frontend/public/images/ig'
TIMEOUT = (8, 30)
MAX_BYTES = 25 * 1024 * 1024
Image.MAX_IMAGE_PIXELS = 30_000_000


class SyncError(RuntimeError):
    pass


def read_json(path, default):
    if not path.exists():
        return default
    try:
        return json.loads(path.read_text(encoding='utf-8'))
    except (OSError, ValueError) as exc:
        raise SyncError(f'無法讀取 JSON：{path.name}') from exc


def atomic_write(path, payload, mode=0o644):
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, name = tempfile.mkstemp(prefix='.ffxl-', dir=path.parent)
    temp = Path(name)
    try:
        with os.fdopen(fd, 'wb') as handle:
            os.fchmod(handle.fileno(), mode)
            handle.write(payload)
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(temp, path)
    finally:
        temp.unlink(missing_ok=True)


def json_bytes(value):
    return (json.dumps(value, indent=2, ensure_ascii=False) + '\n').encode()


def api_json(http, path, params):
    try:
        response = http.get(GRAPH + path, params=params, timeout=TIMEOUT, allow_redirects=False)
        if response.status_code != 200:
            raise SyncError(f'Meta API 請求失敗（HTTP {response.status_code}）。')
        payload = response.json()
        if not isinstance(payload, dict) or 'error' in payload:
            raise SyncError('Meta API 未回傳可用資料。')
        return payload
    except (requests.RequestException, ValueError) as exc:
        # Request exception text can contain token-bearing query strings.
        raise SyncError('無法讀取 Meta API 回應。') from exc


def current_token(http, state):
    bootstrap = os.environ.get('IG_ACCESS_TOKEN', '').strip()
    if not bootstrap:
        raise SyncError('請設定 IG_ACCESS_TOKEN。')
    fingerprint = hashlib.sha256(bootstrap.encode()).hexdigest()
    token_path = state / 'token.json'
    record = read_json(token_path, {})
    now = datetime.now(timezone.utc)
    if record.get('bootstrap_sha256') != fingerprint:
        try:
            issued = date.fromisoformat(os.environ.get('IG_TOKEN_ISSUED_AT', ''))
        except ValueError as exc:
            raise SyncError('請設定 IG_TOKEN_ISSUED_AT（UTC YYYY-MM-DD）。') from exc
        if issued > now.date():
            raise SyncError('IG_TOKEN_ISSUED_AT 不可晚於今天（UTC）。')
        updated = datetime.combine(issued, datetime.min.time(), timezone.utc)
        record = dict(bootstrap_sha256=fingerprint, access_token=bootstrap, updated_at=updated.isoformat())
        atomic_write(token_path, json_bytes(record), 0o600)

    if now - datetime.fromisoformat(record['updated_at']) >= timedelta(days=45):
        try:
            refreshed = api_json(http, '/refresh_access_token', {
                'grant_type': 'ig_refresh_token', 'access_token': record['access_token'],
            })
            access_token, expires_in = refreshed.get('access_token'), refreshed.get('expires_in')
            if not isinstance(access_token, str) or not access_token or not isinstance(expires_in, int) or expires_in <= 0:
                raise SyncError('Meta 未回傳有效的續期權杖與效期。')
        except SyncError as exc:
            print(f'權杖續期失敗，嘗試使用現有權杖：{exc}', flush=True)
        else:
            record.update(access_token=access_token, updated_at=now.isoformat(),
                          expires_at=(now + timedelta(seconds=expires_in)).isoformat())
            atomic_write(token_path, json_bytes(record), 0o600)
            print('Instagram 權杖已續期。', flush=True)
    return record['access_token']


def posts(http, token, user_id, version):
    payload = api_json(http, f'/{version}/{user_id}/media', {
        'access_token': token, 'limit': 3,
        'fields': 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,children.limit(1){media_type,media_url,thumbnail_url}',
    })
    if not isinstance(payload.get('data'), list):
        raise SyncError('Meta 回應缺少貼文清單。')
    try:
        rows = sorted(payload['data'], key=lambda post: datetime.fromisoformat(post['timestamp']), reverse=True)[:3]
        ids = [str(row['id']) for row in rows]
        if len(set(ids)) != len(ids) or not all(POST_ID.fullmatch(post_id) for post_id in ids):
            raise ValueError('invalid ID')
        return rows
    except (KeyError, TypeError, ValueError) as exc:
        raise SyncError('Meta 貼文的 ID 或時間格式不正確。') from exc


def media_url(post):
    item = post
    if post.get('media_type') == 'CAROUSEL_ALBUM':
        children = (post.get('children') or {}).get('data') or []
        item = children[0] if children else {}
    media_type = item.get('media_type')
    url = item.get('thumbnail_url') if media_type == 'VIDEO' else item.get('media_url') if media_type == 'IMAGE' else None
    if not isinstance(url, str) or urlsplit(url).scheme != 'https' or not urlsplit(url).hostname:
        raise SyncError(f'貼文 {post["id"]} 缺少可用圖片或影片縮圖。')
    return url


def png_bytes(http, url):
    try:
        with http.get(url, stream=True, timeout=TIMEOUT, allow_redirects=False) as response:
            if response.status_code != 200:
                raise SyncError(f'圖片下載失敗（HTTP {response.status_code}）。')
            buffer = io.BytesIO()
            for chunk in response.iter_content(64 * 1024):
                if buffer.tell() + len(chunk) > MAX_BYTES:
                    raise SyncError('圖片超過 25 MiB 下載上限。')
                buffer.write(chunk)
            buffer.seek(0)
        with warnings.catch_warnings():
            warnings.simplefilter('error', Image.DecompressionBombWarning)
            with Image.open(buffer) as source:
                image = ImageOps.exif_transpose(source)
                image.thumbnail((800, max(1, round(image.height * 800 / image.width))), Image.Resampling.LANCZOS)
                image = image.convert('RGBA' if 'A' in image.getbands() or 'transparency' in image.info else 'RGB')
                image.info.clear()
                output = io.BytesIO()
                image.save(output, 'PNG', optimize=True)
                return output.getvalue()
    except (requests.RequestException, OSError, ValueError, Image.DecompressionBombWarning, Image.DecompressionBombError) as exc:
        raise SyncError('無法下載或解碼 Instagram 圖片。') from exc


def git(root, *args, ok=(0,)):
    env = os.environ.copy()
    env['GIT_COMMITTER_NAME'] = env.get('GIT_AUTHOR_NAME') or 'FFXL Automation'
    env['GIT_COMMITTER_EMAIL'] = env.get('GIT_AUTHOR_EMAIL') or 'automation@example.com'
    env['GIT_AUTHOR_NAME'] = env['GIT_COMMITTER_NAME']
    env['GIT_AUTHOR_EMAIL'] = env['GIT_COMMITTER_EMAIL']
    config = []
    if env.get('GITHUB_PUSH_TOKEN'):
        helper = Path(__file__).with_name('git_credential.py').resolve()
        config = ['-c', 'credential.helper=', '-c', f'credential.helper=!/usr/bin/python3 {helper}']
    result = subprocess.run(['git', '-C', str(root), *config, *args], env=env, text=True, capture_output=True, timeout=120)
    if result.returncode not in ok:
        # Remote diagnostics can contain credentials embedded in remote URLs.
        raise SyncError(f'git {args[0]} 失敗（exit {result.returncode}）。')
    return result.stdout.strip()


def git_target():
    remote = os.environ.get('GIT_REMOTE') or 'origin'
    branch = os.environ.get('GIT_BRANCH') or 'main'
    if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9._/-]*', remote) or not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9._/-]*', branch):
        raise SyncError('GIT_REMOTE 或 GIT_BRANCH 格式不正確。')
    return remote, branch


def push_pending(root, state):
    pending = state / 'pending-push.json'
    record = read_json(pending, None)
    if not record:
        return
    remote, branch = git_target()
    if (record['remote'], record['branch']) != (remote, branch):
        raise SyncError('待推送紀錄與目前的遠端／分支設定不同。')
    commit = record['commit']
    if not re.fullmatch(r'(?:[0-9a-f]{40}|[0-9a-f]{64})', commit):
        raise SyncError('待推送紀錄的 commit ID 無效。')
    git(root, 'push', remote, f"{commit}:refs/heads/{branch}")
    pending.unlink()
    print('Instagram 快取已推送。', flush=True)


def publish(root, state, writes, stale):
    remote, branch = git_target()
    if (git(root, 'rev-parse', '--show-toplevel') != str(root)
            or git(root, 'symbolic-ref', '--short', 'HEAD') != branch):
        raise SyncError(f'請在儲存庫根目錄檢出 {branch} 分支。')
    git(root, 'check-ref-format', f'refs/heads/{branch}')
    git(root, 'remote', 'get-url', remote)
    if git(root, 'status', '--porcelain', '--', FEED, IMAGES):
        raise SyncError('IG 快取目錄有未提交的變更，請先處理。')

    paths = list(writes) + stale
    relative = [path.relative_to(root).as_posix() for path in paths]
    backups = {path: path.read_bytes() if path.exists() else None for path in paths}
    staged = False
    try:
        for path, payload in writes.items():
            atomic_write(path, payload)
        for path in stale:
            path.unlink()
        staged = True
        git(root, 'add', '-A', '--', *relative)
        git(root, 'commit', '--only', '-m', 'chore: sync Instagram feed', '--', *relative)
    except (OSError, SyncError, subprocess.SubprocessError):
        for path, payload in backups.items():
            if payload is None:
                path.unlink(missing_ok=True)
            else:
                atomic_write(path, payload)
        if staged:
            git(root, 'reset', '-q', 'HEAD', '--', *relative)
        raise
    atomic_write(state / 'pending-push.json', json_bytes(dict(remote=remote, branch=branch,
                 commit=git(root, 'rev-parse', 'HEAD'))), 0o600)
    push_pending(root, state)


def sync(root, state):
    user_id = os.environ.get('IG_USER_ID', '')
    version = os.environ.get('IG_API_VERSION') or 'v25.0'
    if not POST_ID.fullmatch(user_id) or not re.fullmatch(r'v[0-9]+\.[0-9]+', version):
        raise SyncError('請設定有效的 IG_USER_ID 與 IG_API_VERSION。')
    feed_path = root / FEED
    with requests.Session() as http:
        token = current_token(http, state)
        latest = posts(http, token, user_id, version)
        current = read_json(feed_path, [])
        ids = [str(post['id']) for post in latest]
        if not ids or ids == [str(post['id']) for post in current]:
            print('沒有新貼文，略過下載與 Git。', flush=True)
            return
        image_dir = root / IMAGES
        wanted = {f'{post_id}.png' for post_id in ids}
        stale = sorted(path for path in image_dir.glob('*.png') if path.name not in wanted and path.is_file())
        writes = {}
        feed = []
        for post, post_id in zip(latest, ids):
            path = image_dir / f'{post_id}.png'
            if not path.is_file():
                writes[path] = png_bytes(http, media_url(post))
            permalink = post.get('permalink', '')
            target = urlsplit(permalink)
            if target.scheme != 'https' or target.hostname not in {'www.instagram.com', 'instagram.com'}:
                raise SyncError(f'貼文 {post_id} 缺少有效的 Instagram 永久連結。')
            feed.append(dict(id=post_id, caption=post.get('caption') or '', permalink=permalink,
                             image_path=f'./images/ig/{post_id}.png', timestamp=post['timestamp']))
        writes[feed_path] = json_bytes(feed)
        publish(root, state, writes, stale)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=('sync', 'push-pending'), default='sync', nargs='?')
    action = parser.parse_args().action
    root = Path(os.environ.get('FFXL_ROOT', Path(__file__).resolve().parents[2])).resolve()
    state = Path(os.environ.get('FFXL_STATE_DIR', root / '.ig-state')).resolve()
    state.mkdir(mode=0o700, parents=True, exist_ok=True)
    try:
        with (state / 'sync.lock').open('a', encoding='utf-8') as lock:
            try:
                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except BlockingIOError:
                print('已有另一個同步程序執行中。', flush=True)
                return
            (sync if action == 'sync' else push_pending)(root, state)
    except SyncError as exc:
        parser.exit(1, f'IG 同步失敗：{exc}\n')
    except (OSError, subprocess.SubprocessError, KeyError, ValueError, TypeError):
        parser.exit(1, 'IG 同步失敗：本地狀態、資料格式或 Git 指令異常。\n')


if __name__ == '__main__':
    main()
