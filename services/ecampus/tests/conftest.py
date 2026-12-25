"""A stand-in for the eCampus portal and the database, on localhost."""

import json
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

SECRET = "test-secret-0123456789"
PASSWORDS = {"R001": "correct horse", "R002": "05mar03", "R003": "stale"}

LOGIN = '<form><input name="__RequestVerificationToken" value="tok"><input id="rollno"><input id="password"></form>'
OLD_LOGIN = '<form><input id="__VIEWSTATE" value="vs"><input name="txtusercheck"><input name="txtpwdcheck"></form>'
ATTENDANCE = """<table class="table"><tbody>
<tr><td>CS101</td><td>40</td><td>0</td><td>8</td><td>32</td><td>80</td><td>80</td><td>80</td><td>01-07</td><td>30-07</td></tr>
<tr><td>CS102</td><td>40</td><td></td><td>20</td><td>20</td><td>50</td><td>50</td><td>50</td></tr>
<tr><td>broken</td><td>x</td><td></td><td></td><td></td><td></td><td></td><td></td></tr>
</tbody></table>"""
TIMETABLE = """<table id="TbCourDesc"><tr><th>Code</th><th>Name</th></tr><tr><td>CS101</td><td>Data Structures</td></tr></table>
<table><tr><th>Day</th><th>1</th><th>2</th></tr><tr><td>MON</td><td>CS101</td></tr><tr><td>TUE</td><td>CS102</td><td>CS101</td></tr>
<tr><td>WED</td><td></td><td>CS101</td></tr></table>"""


class Backend(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def reply(self, body, status=200, cookie=None, kind="text/html"):
        data = body.encode()
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(data)))
        if cookie:
            self.send_header("Set-Cookie", f"{cookie}=1; Path=/")
        self.end_headers()
        self.wfile.write(data)

    def body(self):
        return self.rfile.read(int(self.headers.get("Content-Length") or 0)).decode()

    def signed_in(self, cookie):
        return f"{cookie}=1" in (self.headers.get("Cookie") or "")

    def do_GET(self):
        state = self.server.state
        url = urlsplit(self.path)
        if url.path in ("/rest/v1/users", "/rest/v1/whitelist"):
            reg_no = parse_qs(url.query)["reg_no"][0].removeprefix("eq.")
            rows = [{"dob": "2003-03-05"}] if reg_no == "R002" and url.path.endswith("whitelist") else []
            return self.reply(json.dumps(rows), kind="application/json")
        if url.path == "/students/":
            return self.reply(LOGIN)
        if url.path == "/students/Attendance/StudentPercentage":
            return self.reply(state["attendance"] if self.signed_in("new") else LOGIN)
        if url.path == "/classic/":
            return self.reply(OLD_LOGIN, status=state["classic_status"])
        if url.path == "/classic/AttWfStudTimtab.aspx":
            return self.reply(TIMETABLE if self.signed_in("old") else OLD_LOGIN)
        return self.reply("not found", 404)

    def do_POST(self):
        state = self.server.state
        url = urlsplit(self.path)
        if url.path.startswith("/rest/v1/"):
            assert self.headers["Authorization"] == "Bearer service-key"
            payload = json.loads(self.body())
            if url.path.endswith("rpc/get_ecampus_password"):
                return self.reply(json.dumps(state["saved"].get(payload["p_reg_no"])), kind="application/json")
            state["written"][url.path.rsplit("/", 1)[1]] = payload
            return self.reply("", state["write_status"])
        form = {key: value[0] for key, value in parse_qs(self.body()).items()}
        if url.path == "/students":
            if form["__RequestVerificationToken"] == "tok" and PASSWORDS.get(form["rollno"]) == form["password"]:
                return self.reply("<h1>Welcome</h1>", cookie="new")
            return self.reply(LOGIN)
        if url.path == "/classic/":
            if form["__VIEWSTATE"] == "vs" and PASSWORDS.get(form["txtusercheck"]) == form["txtpwdcheck"]:
                return self.reply("<h1>Welcome</h1>", cookie="old")
            return self.reply(OLD_LOGIN)
        return self.reply("not found", 404)


@pytest.fixture
def backend():
    server = ThreadingHTTPServer(("127.0.0.1", 0), Backend)
    server.state = {
        "saved": {"R001": "correct horse", "R003": "wrong"}, "written": {},
        "attendance": ATTENDANCE, "classic_status": 200, "write_status": 201,
    }
    server.url = f"http://127.0.0.1:{server.server_port}"
    threading.Thread(target=server.serve_forever, daemon=True).start()
    yield server
    server.shutdown()
    server.server_close()


@pytest.fixture
def env(backend):
    return {
        "SUPABASE_URL": backend.url, "SUPABASE_SERVICE_KEY": "service-key", "API_SECRET": SECRET,
        "ECAMPUS_BASE_URL": backend.url, "ECAMPUS_ALLOW_HTTP": "true",
        "ECAMPUS_ATTENDANCE_PORTAL_PATH": "/students", "ECAMPUS_TIMETABLE_PORTAL_PATH": "/classic/",
    }


@pytest.fixture
def start(env, monkeypatch):
    """Start the app with the given extra settings; returns a function that syncs one student."""
    clients = []

    def run(**extra):
        from main import app
        for name, value in {**env, **extra}.items():
            monkeypatch.setenv(name, value)
        client = TestClient(app)
        client.__enter__()
        clients.append(client)
        return lambda reg_no="R001", secret=SECRET: client.post(
            "/api/ecampus/sync", params={"rollno": reg_no}, headers={"X-Api-Secret": secret} if secret else {},
        )

    yield run
    for client in clients:
        client.__exit__(None, None, None)
