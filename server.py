import json
import os
import re
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PORT = int(os.environ.get("PORT", "5000"))


def load_env_key():
    # Prioritize environment variable (Replit Secrets) over .env file
    key = os.environ.get("OPENAI_API_KEY")
    if key:
        return key
    
    # Fallback to .env file for local development
    env_path = ROOT / ".env"
    if not env_path.exists():
        return None
    for line in env_path.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        name, value = line.split("=", 1)
        name = name.strip()
        value = value.strip().strip('"').strip("'")
        if name in ("OPENAI_API_KEY", "API_KEY"):
            return value
    return None


class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path == "/config":
            key = load_env_key()
            body = {"apiKey": key} if key else {}
            data = json.dumps(body).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        return super().do_GET()

    def log_message(self, format, *args):
        # Quieter logs; comment out to debug.
        return


if __name__ == "__main__":
    os.chdir(ROOT)
    with ThreadingHTTPServer(("0.0.0.0", PORT), Handler) as httpd:
        print(f"Serving on http://localhost:{PORT}")
        print(f"Note: In Replit, access via the webview preview")
        httpd.serve_forever()
