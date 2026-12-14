"""Supply the automation token only for HTTPS credentials on github.com."""
import os
import sys

if sys.argv[1:] == ['get']:
    query = dict(line.rstrip('\n').split('=', 1) for line in sys.stdin if '=' in line)
    if query.get('protocol') == 'https' and query.get('host') == 'github.com':
        token = os.environ.get('GITHUB_PUSH_TOKEN', '')
        if token and '\n' not in token and '\r' not in token:
            print(f'username=x-access-token\npassword={token}')
