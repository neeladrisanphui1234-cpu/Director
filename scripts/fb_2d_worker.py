import asyncio
import json
import os
import re
import sys
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

TOPIC = os.environ.get("REEL_TOPIC", "").strip()
DURATION = int(os.environ.get("REEL_DURATION", "30") or "30")
VOICE = os.environ.get("BN_VOICE", "bn-IN-BashkarNeural").strip()

DAILY_TOPICS = [
    "Why is a Detective called Goyenda in Kolkata history",
    "The 1914 Rodda Company daylight arms heist in Old Kolkata",
    "How Salt Lake was built from a marsh in Kolkata",
    "How Dhaka muslin outsold Europe in 1700",
    "The hidden story of Achipur gunpowder magazine",
    "Why Indians Were Not Allowed at United Service Club Kolkata",
]
if not TOPIC:
    TOPIC = DAILY_TOPICS[datetime.now(timezone.utc).timetuple().tm_yday % len(DAILY_TOPICS)]

PROVIDER = {
    "name": "inferway-qwen4",
    "url": "https://api.inferway.ai/v1/chat/completions",
    "model": "qwen/qwen4-35b-a3b-uncensored",
}
KEY = os.environ.get("INFERWAY_API_KEY", "").strip()
if not KEY:
    print("ERROR: INFERWAY_API_KEY missing.", file=sys.stderr)
    sys.exit(1)


def llm_call(system: str, user: str, temp: float = 0.5, max_tokens: int = 2048, json_mode: bool = False) -> str:
    payload = {
        "model": PROVIDER["model"],
        "temperature": temp,
        "max_tokens": max_tokens,
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
    }
    if json_mode:
        payload["response_format"] = {"type": "json_object"}
    req = urllib.request.Request(
        PROVIDER["url"],
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {KEY}",
            "Content-Type": "application/json",
            "User-Agent": "Director-FB-2D-Worker/3.2",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=90) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    msg = data["choices"][0]["message"]
    return (msg.get("content") or msg.get("reasoning_content") or "").strip()


def parse_json_safe(raw: str) -> dict:
    text = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw.strip())
    s, e = text.find("{"), text.rfind("}")
    if s != -1 and e != -1:
        text = text[s : e + 1]
    text = re.sub(r",\s*([}\]])", r"\1", text)
    return json.loads(text)


# 1) Plain-text natural Bengali narration
bn_sys = (
    "You write warm, conversational Kolkata/West Bengal Bengali narration (cholit bhasha, "
    "Half Pant History adda style — everyday words like জল, কিন্তু, জানেন তো?). "
    "Output ONLY the spoken Bengali text. No titles, no markdown, no notes, no English."
)
bn_user = f"Write a crisp {DURATION}-second spoken Bengali story (~{int(DURATION * 2.1)} words) about: {TOPIC}. End with a curiosity question."
vo_bn = ""
for attempt in (1, 2):
    vo_bn = llm_call(bn_sys, bn_user, temp=0.6 if attempt == 1 else 0.4, max_tokens=1000)
    if len(vo_bn) > 30:
        break
if len(vo_bn) <= 30:
    print("ERROR: Failed to generate Bengali script.", file=sys.stderr)
    sys.exit(1)

# 2) Compact English visual story JSON
json_sys = (
    f"Return ONLY valid compact JSON (no markdown, no Bengali text). "
    f"Create a 5-shot {DURATION}s Bengal history StoryReelSpec with fields: "
    '{"id":"slug","title":"Short Title","topic":"Bengal History","contentRating":"PG-13",'
    f'"durationSec":{DURATION}.0,"sceneType":"TICKER_FLASH_CRASH",'
    '"story":{"stageSet":"parchment_map_table","characters":['
    '{"id":"maya","name":"Ananya","baseX":325,"baseY":1295,"scale":1.04,"facing":1,"skinColor":"#e7b28a","hairColor":"#1e293b","hairStyle":"
