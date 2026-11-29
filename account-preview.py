"""Loopback-only account pilot. Run with Python 3.11 or later."""
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import sqlite3
import time
from threading import Lock
from contextlib import closing
from datetime import datetime, timedelta, timezone
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from mimetypes import guess_type
from urllib.parse import urlsplit
from google_drive_store import DriveStore
import webbrowser

ROOT = Path(__file__).resolve().parent
RENDER_ORIGIN = os.environ.get("RENDER_EXTERNAL_URL", "")
EXTERNAL_ORIGIN = RENDER_ORIGIN or os.environ.get("FLOWER_TEST_ORIGIN", "")
HOSTED_OPERATION = bool(RENDER_ORIGIN and os.environ.get("FLOWER_ACCOUNT_ROSTER"))
DRIVE = DriveStore(json.loads(os.environ["FLOWER_DRIVE_OAUTH_JSON"]),
                   os.environ["FLOWER_DRIVE_FOLDER"]) if HOSTED_OPERATION else None

if EXTERNAL_ORIGIN and not re.fullmatch(r"https://[a-z0-9-]+\.(?:trycloudflare\.com|onrender\.com)", EXTERNAL_ORIGIN):
    raise ValueError("Invalid external test origin")
DRIVE_TEST = os.environ.get("FLOWER_TEST_DRIVE") if EXTERNAL_ORIGIN else None
DATA = Path(os.environ.get("LOCALAPPDATA", Path.home())) / "FlowerPath" / (
    "external-preview" if EXTERNAL_ORIGIN else "account-pilot"
)
HOST = "0.0.0.0" if RENDER_ORIGIN else "127.0.0.1"
PORT = int(os.environ.get("PORT", "10000")) if RENDER_ORIGIN else (8767 if EXTERNAL_ORIGIN else 8766)
ORIGIN = EXTERNAL_ORIGIN or f"http://{HOST}:{PORT}"
COOKIE_SECURE = "; Secure" if EXTERNAL_ORIGIN else ""
ATTEMPTS = {}
ATTEMPTS_LOCK = Lock()
MAX_AUDIO = 5 * 1024 * 1024
PAGES_ORIGIN = "https://knuekim91.github.io"


def allow_login(address):
    if not EXTERNAL_ORIGIN:
        return True
    now = time.monotonic()
    with ATTEMPTS_LOCK:
        for key in tuple(ATTEMPTS):
            if ATTEMPTS[key][0] <= now:
                del ATTEMPTS[key]
        deadline, count = ATTEMPTS.get(address, (now + 300, 0))
        if count >= 30 or len(ATTEMPTS) >= 1000:
            return False
        ATTEMPTS[address] = (deadline, count + 1)
        return True


def save_test_copy(student, name, contents):
    if not DRIVE_TEST:
        return
    folder = Path(DRIVE_TEST) / student
    folder.mkdir(parents=True, exist_ok=True)
    pending = folder / (secrets.token_hex(8) + ".tmp")
    try:
        pending.write_bytes(contents)
        pending.replace(folder / name)
    finally:
        pending.unlink(missing_ok=True)


def lesson_available(number):
    source = (ROOT / "schedule.js").read_text(encoding="utf-8")
    schedule = json.loads(source.removeprefix("const schedule = ").strip().removesuffix(";"))
    today = datetime.now(timezone(timedelta(hours=9))).date().isoformat()
    return schedule["mode"] == "preview" or schedule["dates"][number - 1] <= today


def database():
    db = sqlite3.connect(DATA / "pilot.sqlite")
    db.row_factory = sqlite3.Row
    return db


def password_hash(password, salt):
    return hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1)


def initialize():
    DATA.mkdir(parents=True, exist_ok=True)
    with closing(database()) as db, db:
        db.executescript("""
            CREATE TABLE IF NOT EXISTS accounts (
                id TEXT PRIMARY KEY, name TEXT NOT NULL, room INTEGER NOT NULL,
                role TEXT NOT NULL, salt BLOB NOT NULL, password BLOB NOT NULL,
                progress TEXT NOT NULL DEFAULT '{}'
            );
            CREATE TABLE IF NOT EXISTS sessions (
                token TEXT PRIMARY KEY, account TEXT NOT NULL, expires INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS recordings (
                student TEXT PRIMARY KEY, mime TEXT NOT NULL, audio BLOB NOT NULL,
                submitted INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS lesson_recordings (
                student TEXT NOT NULL, lesson INTEGER NOT NULL, mime TEXT NOT NULL,
                audio BLOB NOT NULL, submitted INTEGER NOT NULL, PRIMARY KEY (student,lesson)
            );
            INSERT OR IGNORE INTO lesson_recordings
                SELECT student,1,mime,audio,submitted FROM recordings;
        """)
        if HOSTED_OPERATION:
            roster = json.loads(os.environ["FLOWER_ACCOUNT_ROSTER"])
            if (not roster or len({item["id"] for item in roster}) != len(roster)
                    or len({item["name"] for item in roster}) != len(roster)):
                raise ValueError("The live roster requires unique account names and IDs")
            valid = {item["id"] for item in roster}
            for row in db.execute("SELECT id FROM accounts").fetchall():
                if row["id"] not in valid:
                    db.execute("DELETE FROM accounts WHERE id=?", (row["id"],))
                    db.execute("DELETE FROM sessions WHERE account=?", (row["id"],))
            for item in roster:
                if (item["role"] not in ("student", "teacher") or item["room"] not in (4, 5)
                        or not re.fullmatch(r"[a-z0-9-]+", item["id"])):
                    raise ValueError("Invalid account role, room, or ID")
                salt = bytes.fromhex(item["salt"])
                digest = bytes.fromhex(item["password_hash"])
                if len(salt) != 16 or len(digest) != 64:
                    raise ValueError("Invalid account password digest")
                progress, recordings = DRIVE.load(item["id"]) if item["role"] == "student" else ({}, {})
                db.execute("""
                    INSERT INTO accounts (id,name,room,role,salt,password,progress) VALUES (?,?,?,?,?,?,?)
                    ON CONFLICT(id) DO UPDATE SET name=excluded.name,room=excluded.room,role=excluded.role,
                        salt=excluded.salt,password=excluded.password,progress=excluded.progress
                """, (item["id"], item["name"], item["room"], item["role"], salt, digest,
                      json.dumps({"lessons": progress}, ensure_ascii=False)))
                db.execute("DELETE FROM lesson_recordings WHERE student=?", (item["id"],))
                for number, (mime, stamp, file_id) in recordings.items():
                    db.execute("INSERT INTO lesson_recordings VALUES (?,?,?,?,?)",
                               (item["id"], int(number), mime, file_id.encode(), stamp))
            return
        if db.execute("SELECT COUNT(*) FROM accounts").fetchone()[0]:
            return
        entries = [
            ("teacher4", "4반 담임 (시범)", 4, "teacher"),
            ("teacher5", "5반 담임 (시범)", 5, "teacher"),
            ("student4a", "4반 시범 학생 A", 4, "student"),
            ("student4b", "4반 시범 학생 B", 4, "student"),
            ("student5a", "5반 시범 학생 A", 5, "student"),
        ]
        hosted_accounts = os.environ.get("FLOWER_DEMO_HASHES", "").split(",") if RENDER_ORIGIN else []
        if RENDER_ORIGIN and (len(hosted_accounts) != len(entries) or
                              not all(re.fullmatch(r"[0-9a-f]{160}", item) for item in hosted_accounts)):
            raise ValueError("Render requires five synthetic account password hashes")
        for index, (account, name, room, role) in enumerate(entries):
            if RENDER_ORIGIN:
                entry = bytes.fromhex(hosted_accounts[index])
                db.execute("INSERT INTO accounts (id,name,room,role,salt,password) VALUES (?,?,?,?,?,?)",
                           (account, name, room, role, entry[:16], entry[16:]))
                continue
            password = secrets.token_urlsafe(14)
            salt = secrets.token_bytes(16)
            db.execute("INSERT INTO accounts (id,name,room,role,salt,password) VALUES (?,?,?,?,?,?)",
                       (account, name, room, role, salt, password_hash(password, salt)))
            print(account, password, flush=True)
        if not RENDER_ORIGIN:
            print("위 암호는 이 컴퓨터의 시범 계정에만 사용하세요.", flush=True)


class Request(BaseHTTPRequestHandler):
    def pages_api(self):
        return (bool(EXTERNAL_ORIGIN) and self.headers.get("Origin") == PAGES_ORIGIN
                and urlsplit(self.path).path.startswith("/api/"))

    def do_OPTIONS(self):
        if not self.pages_api():
            self.json(403, {"error": "이 요청은 허용되지 않아요."})
            return
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", PAGES_ORIGIN)
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type, X-Flower-Pilot")
        self.send_header("Vary", "Origin")
        self.send_header("Access-Control-Max-Age", "600")
        self.end_headers()

    def reply(self, status, body=b"", mime="application/json; charset=utf-8", cookie=None):
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        if self.pages_api():
            self.send_header("Access-Control-Allow-Origin", PAGES_ORIGIN)
            self.send_header("Vary", "Origin")
        if cookie:
            self.send_header("Set-Cookie", cookie)
        self.end_headers()
        self.wfile.write(body)

    def json(self, status, value, cookie=None):
        self.reply(status, json.dumps(value, ensure_ascii=False).encode(), cookie=cookie)

    def session(self, db):
        if self.pages_api():
            authorization = self.headers.get("Authorization", "")
            match = re.fullmatch(r"Bearer ([A-Za-z0-9_-]{43})", authorization)
            if not match:
                return None, ""
            secret = match[1]
        else:
            cookie = SimpleCookie(self.headers.get("Cookie", ""))
            entry = cookie.get("flower_pilot")
            if not entry:
                return None, ""
            secret = entry.value
        token = hashlib.sha256(secret.encode()).hexdigest()
        account = db.execute("""
            SELECT a.* FROM accounts a JOIN sessions s ON s.account=a.id
            WHERE s.token=? AND s.expires>?
        """, (token, int(time.time()))).fetchone()
        return account, token

    def do_GET(self):
        path = urlsplit(self.path).path
        if path.startswith("/api/"):
            with closing(database()) as db:
                account, _ = self.session(db)
                if not account:
                    self.json(401, {"error": "로그인이 필요해요."})
                    return
                if path == "/api/me":
                    self.json(200, {key: account[key] for key in ("id", "name", "room", "role")}
                              | {"progress": json.loads(account["progress"])})
                elif path == "/api/students" and account["role"] == "teacher":
                    rows = db.execute("""
                        SELECT id,name,progress FROM accounts
                        WHERE room=? AND role='student' ORDER BY id
                    """, (account["room"],))
                    self.json(200, [
                        dict(row) | {"progress": json.loads(row["progress"]), "recordings": [
                            dict(recording) for recording in db.execute("""
                                SELECT lesson,submitted FROM lesson_recordings
                                WHERE student=? ORDER BY lesson
                            """, (row["id"],))
                        ]} for row in rows
                    ])
                elif match := re.fullmatch(r"/api/recordings/([a-z0-9-]+)(?:/([1-9]|1[0-6]))?", path):
                    row = db.execute("""
                        SELECT r.mime,r.audio FROM lesson_recordings r JOIN accounts a ON a.id=r.student
                        WHERE r.student=? AND r.lesson=? AND ((?='teacher' AND a.room=?) OR r.student=?)
                    """, (match[1], int(match[2] or 1), account["role"], account["room"], account["id"])).fetchone()
                    if row and (not HOSTED_OPERATION or account["role"] == "teacher"):
                        try:
                            audio = DRIVE.download(row["audio"].decode()) if DRIVE else row["audio"]
                        except OSError:
                            self.json(503, {"error": "드라이브 녹음을 불러오지 못했어요."})
                            return
                        self.reply(200, audio, row["mime"])
                    else:
                        self.json(404, {"error": "녹음을 찾을 수 없어요."})
                else:
                    self.json(403, {"error": "이 화면에 접근할 수 없어요."})
            return
        if path == "/":
            path = "/accounts.html"
        if path == "/classroom":
            with closing(database()) as db:
                account, _ = self.session(db)
            if not account or account["role"] != "teacher":
                self.send_response(303)
                self.send_header("Location", "/")
                self.send_header("Cache-Control", "no-store")
                self.send_header("Content-Length", "0")
                self.end_headers()
                return
            path = "/index.html"
        elif path == "/student":
            if EXTERNAL_ORIGIN:
                with closing(database()) as db:
                    account, _ = self.session(db)
                if not account or account["role"] != "student":
                    self.send_response(303)
                    self.send_header("Location", "/")
                    self.send_header("Cache-Control", "no-store")
                    self.end_headers()
                    return
            path = "/index.html"
        elif EXTERNAL_ORIGIN and path == "/index.html":
            self.json(404, {"error": "로그인 화면에서 시작해 주세요."})
            return
        static = {"accounts.html", "accounts.js", "index.html", "app.js", "lesson.js", "lessons.js", "topics-2027.js", "quiz-photos.js", "photo-credits.html", "teacher-panel.js", "pages-link.js", "pages-api.js", "schedule.js", "art.js", "style.css"}
        name = path.lstrip("/")
        if name in static or re.fullmatch(r"photos/(?:0[1-9]|1[0-6])-0[1-5]\.webp", name) or re.fullmatch(r"audio/(?:word-[0-7]|passage)\.wav|audio/(?:[2-9]|1[0-6])/(?:word-[0-7]|passage)\.mp3|audio/2027/(?:[1-9]|1[0-6])/(?:word-[0-7]|passage)\.mp3", name):
            file = ROOT / name
            if not file.is_file():
                self.json(404, {"error": "파일을 찾을 수 없어요."})
                return
            mime = guess_type(str(file))[0] or "application/octet-stream"
            self.reply(200, file.read_bytes(), mime)
        else:
            self.json(404, {"error": "페이지를 찾을 수 없어요."})

    def do_POST(self):
        if (self.headers.get("Origin") != ORIGIN and not self.pages_api()) or self.headers.get("X-Flower-Pilot") != "1":
            self.json(403, {"error": "이 요청은 허용되지 않아요."})
            return
        path = urlsplit(self.path).path
        recording_lesson = re.fullmatch(r"/api/recording/([1-9]|1[0-6])", path)
        progress_lesson = re.fullmatch(r"/api/progress/([1-9]|1[0-6])", path)
        try:
            size = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            size = -1
        if not 0 <= size <= (MAX_AUDIO if recording_lesson else 16000):
            self.json(413, {"error": "제출할 데이터가 너무 커요."})
            return
        with closing(database()) as db, db:
            account, token = self.session(db)
            if path == "/api/login":
                address = (self.headers.get("X-Forwarded-For", "").split(",")[-1].strip() if RENDER_ORIGIN else self.headers.get("CF-Connecting-IP")) or self.client_address[0]
                if not allow_login(address):
                    self.json(429, {"error": "잠시 뒤 다시 로그인해 주세요."})
                    return
                try:
                    data = json.loads(self.rfile.read(size))
                    login, password = data["id"], data["password"]
                    if not isinstance(login, str) or not isinstance(password, str):
                        raise ValueError
                except (ValueError, KeyError, TypeError):
                    self.json(400, {"error": "로그인 정보를 확인해 주세요."})
                    return
                if HOSTED_OPERATION:
                    row = db.execute("SELECT * FROM accounts WHERE name=?", (login.strip(),)).fetchone()
                else:
                    row = db.execute("SELECT * FROM accounts WHERE id=?", (login,)).fetchone()
                salt = row["salt"] if row else bytes(16)
                calculated = password_hash(password, salt)
                if not row or not secrets.compare_digest(calculated, row["password"]):
                    self.json(401, {"error": "아이디 또는 비밀번호가 맞지 않아요."})
                    return
                login = row["id"]
                secret = secrets.token_urlsafe(32)
                db.execute("DELETE FROM sessions WHERE token=? OR expires<=?", (token, int(time.time())))
                db.execute("INSERT INTO sessions VALUES (?,?,?)",
                           (hashlib.sha256(secret.encode()).hexdigest(), login, int(time.time()) + 14400))
                db.commit()
                if self.pages_api():
                    self.json(200, {"role": row["role"], "token": secret})
                    return
                self.json(200, {"role": row["role"]},
                          f"flower_pilot={secret}; HttpOnly; SameSite=Strict; Path=/; Max-Age=14400{COOKIE_SECURE}")
            elif not account:
                self.json(401, {"error": "다시 로그인해 주세요."})
            elif path == "/api/logout":
                db.execute("DELETE FROM sessions WHERE token=?", (token,))
                db.commit()
                self.json(200, {}, "flower_pilot=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0" + COOKIE_SECURE)
            elif account["role"] != "student":
                self.json(403, {"error": "학생 계정으로 제출해 주세요."})
            elif (selected := progress_lesson or recording_lesson) and not lesson_available(int(selected[1])):
                self.json(403, {"error": "예정일이 되면 이 차시를 학습할 수 있어요."})
            elif progress_lesson:
                try:
                    value = json.loads(self.rfile.read(size))
                    if not isinstance(value, dict) or value.get("version") != 2 or not (
                        isinstance(value.get("done"), list) and isinstance(value.get("answers"), dict)
                        and isinstance(value.get("mistakes"), dict) and isinstance(value.get("finished"), bool)
                    ):
                        raise ValueError
                except ValueError:
                    self.json(400, {"error": "학습 기록을 읽지 못했어요."})
                    return
                # Serialize the read and write so another lesson's concurrent save is retained.
                db.execute("BEGIN IMMEDIATE")
                prior = json.loads(db.execute("SELECT progress FROM accounts WHERE id=?", (account["id"],)).fetchone()[0])
                lessons = prior.get("lessons", {"1": prior} if "done" in prior else {})
                archived = prior.get("archivedLessons", {})
                number = progress_lesson[1]
                previous = lessons.get(number)
                if previous and previous.get("course") != value.get("course"):
                    archived.setdefault(number, previous)
                lessons[number] = value
                db.execute("UPDATE accounts SET progress=? WHERE id=?",
                           (json.dumps({"lessons": lessons, "archivedLessons": archived}, ensure_ascii=False), account["id"]))
                try:
                    name = f"progress-{progress_lesson[1]}.json"
                    data = json.dumps(value, ensure_ascii=False).encode()
                    if DRIVE:
                        DRIVE.save(account["id"], name, data, "application/json")
                    else:
                        save_test_copy(account["id"], name, data)
                except OSError:
                    db.rollback()
                    self.json(503, {"error": "드라이브에 진도를 저장하지 못했어요."})
                    return
                db.commit()
                self.json(200, {})
            elif recording_lesson:
                mime = self.headers.get("Content-Type", "").split(";")[0]
                audio = self.rfile.read(size)
                valid = (
                    (mime in ("audio/webm", "video/webm") and audio.startswith(b"\x1a\x45\xdf\xa3"))
                    or (mime in ("audio/mp4", "video/mp4") and audio[4:8] == b"ftyp")
                    or (mime == "audio/ogg" and audio.startswith(b"OggS"))
                )
                if not valid:
                    self.json(400, {"error": "지원하는 녹음 파일을 다시 만들어 주세요."})
                    return
                db.execute("BEGIN IMMEDIATE")
                try:
                    name = f"recording-{recording_lesson[1]}.{mime.split('/')[1]}"
                    if DRIVE:
                        stored = DRIVE.save(account["id"], name, audio, mime).encode()
                    else:
                        save_test_copy(account["id"], name, audio)
                        stored = audio
                    db.execute("INSERT OR REPLACE INTO lesson_recordings VALUES (?,?,?,?,?)",
                               (account["id"], int(recording_lesson[1]), mime, stored, int(time.time())))
                except OSError:
                    db.rollback()
                    self.json(503, {"error": "드라이브에 녹음을 저장하지 못했어요."})
                    return
                db.commit()
                self.json(200, {})
            else:
                self.json(404, {"error": "요청을 찾을 수 없어요."})


if __name__ == "__main__":
    with ThreadingHTTPServer((HOST, PORT), Request) as server:
        initialize()
        print(ORIGIN, flush=True)
        if "--no-browser" not in os.sys.argv:
            webbrowser.open(ORIGIN)
        server.serve_forever()
