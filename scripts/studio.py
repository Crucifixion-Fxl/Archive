"""Serve the editor on loopback. Never send the gh credential to a browser."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import subprocess
import re
import json
import webbrowser
import sys

ROOT = Path(__file__).resolve().parents[1] / 'dist'
HOST = '127.0.0.1:43871'
ROUTES = {
    'GET': r'Archive-drafts/git/blobs/[0-9a-f]{40}|Archive(?:-drafts)?(?:/contents/(?:drafts(?:/[a-z0-9-]+\.json)?|dist/archive\.html)(?:\?ref=[0-9a-f]{40})?|/commits\?path=drafts/[a-z0-9-]+\.json|/git/ref/heads/main)?',
    'DELETE': r'Archive-drafts/contents/drafts/[a-z0-9-]+\.json',
    'PUT': r'Archive-drafts/contents/drafts/[a-z0-9-]+\.json',
    'POST': r'Archive/git/(?:blobs|trees|commits)',
    'PATCH': r'Archive/git/refs/heads/main',
}

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args):
        super().__init__(*args, directory=str(ROOT))

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Frame-Options', 'DENY')
        super().end_headers()

    def api(self):
        path = self.path[len('/api/'):]
        if (self.headers.get('Host') != HOST or self.headers.get('X-Studio') != '1'
                or self.headers.get('Origin', 'http://' + HOST) != 'http://' + HOST
                or not self.path.startswith('/api/') or not re.fullmatch(ROUTES[self.command], path)):
            return self.send_error(403)
        size = int(self.headers.get('Content-Length', 0))
        if size > 12000000:
            return self.send_error(413)
        data = self.rfile.read(size)
        args = ['gh', 'api', '--hostname', 'github.com', '-X', self.command,
                'repos/Crucifixion-Fxl/' + path]
        if data:
            args += ['--input', '-']
        result = subprocess.run(args, input=data, capture_output=True, timeout=90)
        try:
            response = json.loads(result.stdout)
        except ValueError:
            response = {'message': 'GitHub unavailable. Check gh auth status.'}
        self.send_response(int(response.get('status', 502)) if result.returncode else 200)
        self.send_header('Content-Type', 'application/json')
        self.end_headers()
        self.wfile.write(json.dumps(response).encode())

    do_DELETE = do_POST = do_PUT = do_PATCH = api

    def do_GET(self):
        if self.path.startswith('/api/'):
            return self.api()
        return super().do_GET()

if __name__ == '__main__':
    server = ThreadingHTTPServer(('127.0.0.1', 43871), Handler)
    if '--no-open' not in sys.argv:
        webbrowser.open('http://' + HOST + '/studio/')
    server.serve_forever()
