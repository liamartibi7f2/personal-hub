"""Chạy Hub.OS trên máy và lấy phụ đề YouTube.  Cài: pip install youtube-transcript-api"""
import json
import os
import re
import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

PORT = 8000


def merge(snippets):
    """Gộp các mẩu phụ đề vụn thành câu: ngắt ở dấu câu, khoảng lặng, hoặc khi quá dài."""
    parts = [(s.start, s.start + s.duration, " ".join(s.text.split())) for s in snippets]
    parts = [p for p in parts if p[2] and not re.fullmatch(r"\[.*\]|\(.*\)|♪+", p[2])]
    rows, cur = [], None
    for i, (start, end, text) in enumerate(parts):
        if i + 1 < len(parts):  # phụ đề tự động hay chồng mốc lên nhau
            end = min(end, max(parts[i + 1][0], start + 0.1))
        if cur and (start - cur["end"] > 1 or end - cur["start"] > 9 or len(cur["text"]) + len(text) > 120):
            rows.append(cur)
            cur = None
        if cur:
            cur["end"], cur["text"] = end, cur["text"] + " " + text
        else:
            cur = {"start": start, "end": end, "role": "A", "text": text}
        if re.search(r"[.?!][\"')\]]*$", text):
            rows.append(cur)
            cur = None
    return rows + ([cur] if cur else [])


def captions(video_id):
    from youtube_transcript_api import YouTubeTranscriptApi

    return merge(YouTubeTranscriptApi().fetch(video_id, languages=["en", "en-US", "en-GB"]))


class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        url = urlparse(self.path)
        if url.path != "/api/captions":
            return super().do_GET()
        video_id = parse_qs(url.query).get("v", [""])[0]
        status, body = 200, {}
        try:
            if not re.fullmatch(r"[\w-]{11}", video_id):
                raise ValueError("bad video id")
            body = {"rows": captions(video_id)}
        except Exception as err:  # không có phụ đề, bị YouTube chặn, thiếu thư viện...
            status, body = 502, {"error": type(err).__name__}
            print("captions:", err)
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


if __name__ == "__main__":
    folder = os.path.dirname(os.path.abspath(__file__))
    server = ThreadingHTTPServer(("127.0.0.1", PORT), partial(Handler, directory=folder))
    print(f"Hub.OS: http://localhost:{PORT}  (Ctrl+C để tắt)")
    webbrowser.open(f"http://localhost:{PORT}/#dictation")
    server.serve_forever()
