#!/usr/bin/env python3
"""Rendert catalog/thumb/{id}.webp für alle Formen aus data/forms.json (Headless-Chrome).

  python3 tools/make_thumbs.py [id,id,...]
"""
import shutil, functools, http.server, json, os, re, subprocess, sys, tempfile, threading
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = f'{ROOT}/catalog/thumb'; os.makedirs(OUT, exist_ok=True)
done = threading.Event()


class H(http.server.SimpleHTTPRequestHandler):
    def do_POST(self):
        body = self.rfile.read(int(self.headers['Content-Length']))
        m = re.fullmatch(r'/save/([\w.-]+)', self.path)
        if m: open(f'{OUT}/{m[1]}.webp', 'wb').write(body)
        elif self.path == '/done': print('Fehler:', json.loads(body)); done.set()
        self.send_response(204); self.end_headers()
    def end_headers(self): self.send_header('Cache-Control', 'no-store'); super().end_headers()
    def log_message(self, *a): pass


srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
q = f'?only={sys.argv[1]}' if len(sys.argv) > 1 else ''
tmp = tempfile.mkdtemp()
c = subprocess.Popen(['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '--headless=new', '--use-angle=metal', '--no-first-run',
                      '--disable-background-timer-throttling', '--disable-renderer-backgrounding', f'--user-data-dir={tmp}',
                      f'http://127.0.0.1:{srv.server_port}/tools/thumbs.html{q}'], stderr=subprocess.DEVNULL)
ok = done.wait(int(os.environ.get("TIMEOUT", 1500))); c.terminate(); c.wait(); shutil.rmtree(tmp, ignore_errors=True)
print('fertig' if ok else 'ZEITÜBERSCHREITUNG', len(os.listdir(OUT)))
