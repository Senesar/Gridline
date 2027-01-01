"""Run one Chromium tablet pass using the full suite's local web fixture."""
import functools
import os
import sys
import json
from pathlib import Path
import threading
from http.server import ThreadingHTTPServer

from browser import Quiet, check, check_reconnect, sync_playwright
from audit import audit


if __name__ == '__main__':
    handler = functools.partial(Quiet, directory='public')
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with pw.chromium.launch(executable_path=os.getenv('GRIDLINE_CHROMIUM')) as browser:
                url = f'http://127.0.0.1:{server.server_port}/'
                for route in sys.argv[1:] or ['tablet']:
                    if route == 'rooms':
                        totals = check_reconnect(browser)
                        folder = Path('.gridline-cache')
                        folder.mkdir(exist_ok=True)
                        (folder / 'rooms.json').write_text(json.dumps(totals))
                    elif route == 'audit':
                        samples = audit(browser, url)
                        folder = Path('.gridline-cache')
                        folder.mkdir(exist_ok=True)
                        (folder / 'benchmark.json').write_text(json.dumps(samples, indent=2))
                    elif route == 'offline':
                        check(browser, Path('Gridline-24.html').resolve().as_uri(), 1280, 800, True)
                    else:
                        size = {'phone':(390,844), 'tablet':(820,1180), 'desktop':(1440,900)}[route]
                        check(browser, url, *size)
        finally:
            server.shutdown()
