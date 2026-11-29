"""Serve only the public site, optionally beneath the requested URL prefix."""

import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

PUBLIC = Path(__file__).resolve().parents[1] / "docs"


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map,
                      ".webmanifest": "application/manifest+json"}
    prefix = ""

    def do_GET(self):
        self.dispatch(super().do_GET)

    def do_HEAD(self):
        self.dispatch(super().do_HEAD)

    def dispatch(self, respond):
        path = urlsplit(self.path).path
        if self.prefix and path == self.prefix:
            self.send_response(302)
            self.send_header("Location", self.prefix + "/")
            self.end_headers()
        elif path.startswith(self.prefix + "/"):
            self.path = self.path[len(self.prefix):]
            respond()
        else:
            self.send_error(404)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--prefix", default="")
    args = parser.parse_args()
    Handler.prefix = "/" + args.prefix.strip("/") if args.prefix.strip("/") else ""
    server = ThreadingHTTPServer(("127.0.0.1", args.port), partial(Handler, directory=PUBLIC))
    print(f"Site local : http://127.0.0.1:{args.port}{Handler.prefix}/", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.server_close()
