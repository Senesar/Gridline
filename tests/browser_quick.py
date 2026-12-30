"""Run one Chromium tablet pass using the full suite's local web fixture."""
import functools
import threading
from http.server import ThreadingHTTPServer

from browser import Quiet, check, sync_playwright


if __name__ == '__main__':
    handler = functools.partial(Quiet, directory='public')
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with pw.chromium.launch() as browser:
                check(browser, f'http://127.0.0.1:{server.server_port}/', 820, 1180)
        finally:
            server.shutdown()
