#!/usr/bin/env python3
"""
Automated YouTube Shorts Publisher (`scripts/youtube_publish.py`)

Watches a local staging directory (pulled from Google Drive `DirectorSync/_youtube_queue/`)
for `<slug>.mp4` + `<slug>.json` pairs, uploads each new Short via YouTube Data API v3,
and records uploaded slugs in `.youtube_published.json` so nothing is ever uploaded twice.

Required environment variables (stored as GitHub Secrets):
  YT_CLIENT_ID
  YT_CLIENT_SECRET
  YT_REFRESH_TOKEN

Note: Unverified GCP OAuth apps default to `privacyStatus: "private"` on YouTube.
Set `"publishAt"` (ISO-8601 UTC) inside `<slug>.json` to schedule release automatically.
"""

import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path

from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build
from googleapiclient.http import MediaFileUpload

LEDGER_PATH = Path(".youtube_published.json")
DEFAULT_QUEUE_DIR = Path("/tmp/yt_queue")


def load_ledger() -> dict:
    if LEDGER_PATH.is_file():
        return json.loads(LEDGER_PATH.read_text(encoding="utf-8"))
    return {"uploaded": {}}


def save_ledger(data: dict) -> None:
    LEDGER_PATH.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")


def build_youtube_client():
    client_id = os.environ.get("YT_CLIENT_ID", "").strip()
    client_secret = os.environ.get("YT_CLIENT_SECRET", "").strip()
    refresh_token = os.environ.get("YT_REFRESH_TOKEN", "").strip()
    if not (client_id and client_secret and refresh_token):
        print("ERROR: Missing YT_CLIENT_ID, YT_CLIENT_SECRET, or YT_REFRESH_TOKEN secrets.")
        sys.exit(1)

    creds = Credentials(
        token=None,
        refresh_token=refresh_token,
        token_uri="https://oauth2.googleapis.com/token",
        client_id=client_id,
        client_secret=client_secret,
        scopes=["https://www.googleapis.com/auth/youtube.upload"],
    )
    return build("youtube", "v3", credentials=creds, cache_discovery=False)


def upload_video(youtube, mp4_path: Path, meta: dict) -> str:
    title = str(meta.get("title", mp4_path.stem))[:100]
    description = str(meta.get("description", "#Shorts"))
    if "#shorts" not in description.lower():
        description = f"{description.rstrip()}\n\n#Shorts"
    tags = meta.get("tags", ["Shorts", "ComputeAndIron"])
    category_id = str(meta.get("categoryId", "28"))  # 28 = Science & Technology
    privacy = str(meta.get("privacy", "private"))

    status_body = {
        "privacyStatus": privacy,
        "selfDeclaredMadeForKids": False,
    }
    publish_at = meta.get("publishAt")
    if publish_at and privacy == "private":
        status_body["publishAt"] = publish_at

    body = {
        "snippet": {
            "title": title,
            "description": description,
            "tags": tags,
            "categoryId": category_id,
        },
        "status": status_body,
    }

    media = MediaFileUpload(str(mp4_path), mimetype="video/mp4", chunksize=8 * 1024 * 1024, resumable=True)
    request = youtube.videos().insert(part="snippet,status", body=body, media_body=media)

    response = None
    while response is None:
        status, response = request.next_chunk()
        if status:
            print(f"  Upload progress ({mp4_path.name}): {int(status.progress() * 100)}%")

    return response["id"]


def main() -> int:
    queue_dir = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_QUEUE_DIR
    if not queue_dir.is_dir():
        print(f"Queue directory {queue_dir} not found — nothing to publish.")
        return 0

    pairs = []
    for mp4 in sorted(queue_dir.glob("*.mp4")):
        meta_path = mp4.with_suffix(".json")
        if meta_path.is_file():
            pairs.append((mp4.stem, mp4, meta_path))
        else:
            print(f"Skipping {mp4.name}: missing matching {meta_path.name}")

    if not pairs:
        print("No <slug>.mp4 + <slug>.json pairs found in queue.")
        return 0

    ledger = load_ledger()
    pending = [(s, m, j) for (s, m, j) in pairs if s not in ledger["uploaded"]]
    if not pending:
        print("All queued Shorts have already been published.")
        return 0

    youtube = build_youtube_client()
    for slug, mp4, meta_path in pending:
        meta = json.loads(meta_path.read_text(encoding="utf-8"))
        print(f"Uploading {slug} ({mp4.stat().st_size} bytes)...")
        video_id = upload_video(youtube, mp4, meta)
        url = f"https://studio.youtube.com/video/{video_id}/edit"
        print(f"UPLOADED {slug} -> video_id={video_id} ({url})")
        ledger["uploaded"][slug] = {
            "video_id": video_id,
            "studio_url": url,
            "title": meta.get("title", slug),
            "privacy": meta.get("privacy", "private"),
            "uploaded_at": datetime.now(timezone.utc).isoformat(),
        }
        save_ledger(ledger)

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
