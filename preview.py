"""Open the pilot's local preview. Close this window to stop serving it."""

from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Timer
import webbrowser


HOST, PORT = "127.0.0.1", 8765
URL = f"http://{HOST}:{PORT}/#home"

if __name__ == "__main__":
    handler = partial(SimpleHTTPRequestHandler, directory=Path(__file__).resolve().parent)
    try:
        server = ThreadingHTTPServer((HOST, PORT), handler)
    except OSError as error:
        if error.errno in (48, 98, 10048):
            webbrowser.open(URL)
        else:
            raise
    else:
        with server:
            print(URL, flush=True)
            Timer(0.15, webbrowser.open, args=(URL,)).start()
            try:
                server.serve_forever()
            except KeyboardInterrupt:
                pass
