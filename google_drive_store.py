"""Store each submitted lesson in a private Google Drive folder."""
import secrets
from datetime import datetime
import json
import re
from threading import Lock
import time
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urlencode
from urllib.request import Request, urlopen

API = "https://www.googleapis.com/drive/v3"
UPLOAD = "https://www.googleapis.com/upload/drive/v3"
FOLDER = "application/vnd.google-apps.folder"
AUDIO_TYPES = {"webm": "audio/webm", "mp4": "audio/mp4", "ogg": "audio/ogg"}


class DriveStore:
    def __init__(self, credentials, folder_id):
        self.credentials = {key: credentials[key] for key in ("client_id", "client_secret", "refresh_token")}
        self.root = self.file_id(folder_id)
        self.folders = {}
        self.files = {}
        self.token = None
        self.expires = 0
        self.lock = Lock()
        self.root_checked = False

    @staticmethod
    def file_id(value):
        if not isinstance(value, str) or not re.fullmatch(r"[A-Za-z0-9_-]+", value):
            raise ValueError("Invalid Drive file ID")
        return value

    def access_token(self):
        with self.lock:
            if self.expires <= time.monotonic():
                form = urlencode(self.credentials | {"grant_type": "refresh_token"}).encode()
                try:
                    with urlopen(Request("https://oauth2.googleapis.com/token", data=form), timeout=12) as response:
                        token = json.load(response)
                except (URLError, TimeoutError) as error:
                    raise OSError("Could not authorize Google Drive") from error
                self.token = token["access_token"]
                self.expires = time.monotonic() + max(0, int(token["expires_in"]) - 60)
            return self.token

    def request(self, url, method="GET", body=None, mime=None, binary=False):
        headers = {"Authorization": "Bearer " + self.access_token()}
        if mime:
            headers["Content-Type"] = mime
        try:
            with urlopen(Request(url, data=body, headers=headers, method=method), timeout=20) as response:
                return response.read() if binary else json.load(response)
        except HTTPError as error:
            raise OSError(f"Google Drive returned HTTP {error.code}") from error
        except (URLError, TimeoutError) as error:
            raise OSError("Google Drive is unreachable") from error

    def children(self, parent):
        query = {"q": f"'{self.file_id(parent)}' in parents and trashed = false",
                 "fields": "nextPageToken,files(id,name,mimeType,modifiedTime)", "pageSize": 100}
        while True:
            result = self.request(API + "/files?" + urlencode(query))
            yield from result["files"]
            if not result.get("nextPageToken"):
                return
            query["pageToken"] = result["nextPageToken"]

    def student_files(self, student):
        if not self.root_checked:
            root = self.request(API + "/files/" + self.root + "?fields=mimeType,shared")
            if root.get("mimeType") != FOLDER or root.get("shared") is not False:
                raise OSError("The configured Drive folder must be private")
            self.root_checked = True
        if student not in self.folders:
            existing = next((item for item in self.children(self.root)
                             if item["name"] == student and item["mimeType"] == FOLDER), None)
            if existing is None:
                metadata = {"name": student, "parents": [self.root], "mimeType": FOLDER}
                existing = self.request(API + "/files", "POST", json.dumps(metadata).encode(), "application/json")
            folder_id = self.file_id(existing["id"])
            self.files[student] = {item["name"]: item for item in self.children(folder_id)
                                   if item["mimeType"] != FOLDER}
            self.folders[student] = folder_id
        return self.files[student]

    def load(self, student):
        progress = {}
        recordings = {}
        for name, item in self.student_files(student).items():
            match = re.fullmatch(r"(progress|recording)-([1-9]|1[0-6])\.(json|webm|mp4|ogg)", name)
            if not match:
                continue
            kind, number, extension = match.groups()
            if kind == "progress" and extension == "json":
                progress[number] = json.loads(self.download(item["id"]))
            elif kind == "recording" and extension in AUDIO_TYPES:
                stamp = int(datetime.fromisoformat(item["modifiedTime"].replace("Z","+00:00")).timestamp())
                if number not in recordings or recordings[number][1] < stamp:
                    recordings[number] = (AUDIO_TYPES[extension], stamp, item["id"])
        return progress, recordings

    def download(self, file_id):
        return self.request(API + "/files/" + quote(self.file_id(file_id)) + "?alt=media", binary=True)

    def save(self, student, name, data, mime):
        index = self.student_files(student)
        prior = index.get(name)
        if prior:
            result = self.request(UPLOAD + "/files/" + quote(self.file_id(prior["id"])) + "?uploadType=media",
                                  "PATCH", data, mime)
        else:
            boundary = secrets.token_hex(24)
            metadata = json.dumps({"name": name, "parents": [self.folders[student]], "mimeType": mime}).encode()
            contents = (f"--{boundary}\r\nContent-Type: application/json\r\n\r\n".encode() + metadata
                        + f"\r\n--{boundary}\r\nContent-Type: {mime}\r\n\r\n".encode()
                        + data + f"\r\n--{boundary}--\r\n".encode())
            result = self.request(UPLOAD + "/files?uploadType=multipart", "POST", contents,
                                  "multipart/related; boundary=" + boundary)
        self.file_id(result["id"])
        index[name] = result
        return result["id"]
