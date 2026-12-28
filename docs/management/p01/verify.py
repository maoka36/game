"""Re-run the P01 package checks against the exact archived game, entirely on loopback."""
import argparse
import hashlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import subprocess
import sys
import threading
from zipfile import ZipFile

HERE = Path(__file__).resolve().parent
BASELINE = json.loads((HERE / "routes.json").read_text())
OLD_HTML = "cc1eeabf315bd857d0662228a11f89bd3db7656cf1d6fc5d36928f070db84ff6"


def read_game(archive, expected):
    with ZipFile(archive) as payload:
        html = payload.read("index.html")
    if hashlib.sha256(html).hexdigest() != expected:
        raise ValueError(f"Unexpected page in {archive}")
    return html


def serve(pages):
    class LocalPage(BaseHTTPRequestHandler):
        def do_GET(self):
            if self.path not in pages:
                self.send_error(404)
                return
            body = pages[self.path]
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)

    server = ThreadingHTTPServer(("127.0.0.1", 0), LocalPage)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


def main():
    cases = [route["case"] for route in BASELINE["routes"]]
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("game", type=Path, help="clean cf41879 game worktree")
    parser.add_argument("--case", choices=cases, action="append", dest="cases")
    parser.add_argument("--old-zip", type=Path, help="also resume a three-strike draft from 9ab0700")
    parser.add_argument("--out", type=Path, default=Path("p01-checks"))
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    game_zip = args.game / "releases/forge-v01-db5df24.zip"
    if hashlib.sha256(game_zip.read_bytes()).hexdigest() != BASELINE["archive_sha256"]:
        parser.error("This is not the pinned P01 archive")
    pages = {"/new/": read_game(game_zip, BASELINE["html_sha256"])}
    if args.old_zip:
        pages["/previous/"] = read_game(args.old_zip, OLD_HTML)
    server = serve(pages)
    base = f"http://127.0.0.1:{server.server_port}"
    journey = args.game / "capital/tests/journey.py"

    def run(key, cmd, marker):
        output = args.out / (key + ".log")
        with output.open("w", encoding="utf-8") as log:
            subprocess.run([sys.executable, "-u", *cmd], check=True, stdout=log,
                           stderr=subprocess.STDOUT, timeout=450)
        if not output.read_text().strip().splitlines()[-1].startswith(marker):
            raise RuntimeError(f"Check did not finish, inspect {output}")
        print("PASS", key, flush=True)

    try:
        for case in args.cases or cases:
            route, size, *steel = case.split("-")
            cmd = [journey, base + "/new/", "--route", route, "--size", size,
                   "--standalone", "--out", args.out / case]
            if steel:
                cmd.extend(["--steel", steel[0]])
            if case == "tip-390x844-1":
                cmd.append("--followup")
            run(case, cmd, f"PASS {route} {size}")
        if args.old_zip:
            run("resume", [HERE / "resume.py", base + "/previous/", base + "/new/",
                           "--out", args.out / "resume"], "PASS preserved old")
    finally:
        server.shutdown()
        server.server_close()


if __name__ == "__main__":
    main()
