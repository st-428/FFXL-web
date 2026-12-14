"""Pass environment to Debian cron without exporting secrets in shell code."""
import json
import os
import sys
from pathlib import Path

ENV_FILE = Path('/run/ffxl-env.json')
KEYS = {
    'IG_ACCESS_TOKEN', 'IG_USER_ID', 'IG_API_VERSION', 'IG_TOKEN_ISSUED_AT',
    'FFXL_ROOT', 'FFXL_STATE_DIR', 'GIT_BRANCH', 'GIT_REMOTE',
    'GIT_AUTHOR_NAME', 'GIT_AUTHOR_EMAIL', 'GITHUB_PUSH_TOKEN',
}


def main():
    args = sys.argv[1:]
    if args == ['cron']:
        env = {key: os.environ[key] for key in KEYS if key in os.environ}
        fd = os.open(ENV_FILE, os.O_CREAT | os.O_TRUNC | os.O_WRONLY, 0o600)
        with os.fdopen(fd, 'w') as handle:
            json.dump(env, handle)
        os.execv('/usr/sbin/cron', ['cron', '-f'])
    if args and args[0] == 'cron-job':
        os.environ.update(json.loads(ENV_FILE.read_text()))
        args = args[1:]
    if args not in (['sync'], ['push-pending']):
        raise SystemExit('Usage: cron | sync | push-pending')

    root = Path(os.environ.get('FFXL_ROOT', '/workspace'))
    state = Path(os.environ.get('FFXL_STATE_DIR', '/state'))
    owner = root.stat()
    state.mkdir(mode=0o700, parents=True, exist_ok=True)
    # Cron runs as root; the worker uses the checkout owner's UID/GID so local Git stays writable.
    if os.geteuid() == 0:
        os.chown(state, owner.st_uid, owner.st_gid)
        state.chmod(0o700)
        os.setgroups([])
        os.setgid(owner.st_gid)
        os.setuid(owner.st_uid)
    os.environ.update(HOME=str(state), GIT_TERMINAL_PROMPT='0', PYTHONUNBUFFERED='1')
    os.execv(sys.executable, [sys.executable, '/opt/ffxl/sync_ig.py', *args])


if __name__ == '__main__':
    main()
