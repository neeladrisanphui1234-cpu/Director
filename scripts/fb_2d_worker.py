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
            "User-Agent": "Director-FB-2D-Worker/3.3",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=90) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    msg = data["choices"][0]["message"]
    return (msg.get("content") or msg.get("reasoning_content") or "").strip()


def extract_pure_bengali(raw: str) -> str:
    """Keep only spoken Bengali lines, stripping any English reasoning scratchpad."""
    lines = []
    for line in raw.splitlines():
        s = line.strip().strip('"').strip("'").strip()
        if not s:
            continue
        # Count Bengali Unicode characters vs Latin letters
        bn_chars = len(re.findall(r"[\u0980-\u09FF]", s))
        latin_chars = len(re.findall(r"[A-Za-z]", s))
        if bn_chars >= 6 and bn_chars > latin_chars:
            s = re.sub(r"^(?:Draft|Final|Script|Output)\s*:\s*", "", s, flags=re.I).strip()
            lines.append(s)
    return " ".join(lines).strip()


def parse_json_safe(raw: str) -> dict:
    text = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw.strip())
    s, e = text.find("{"), text.rfind("}")
    if s != -1 and e != -1:
        text = text[s : e + 1]
    text = re.sub(r",\s*([}\]])", r"\1", text)
    return json.loads(text)


# 1) Plain-text natural Bengali narration (filtered to pure Bengali only)
bn_sys = (
    "You write warm, conversational Kolkata/West Bengal Bengali narration (cholit bhasha, "
    "Half Pant History adda style — everyday words like জল, কিন্তু, জানেন তো?). "
    "Output ONLY the spoken Bengali text. No titles, no markdown, no notes, no English."
)
bn_user = f"Write a crisp {DURATION}-second spoken Bengali story (~{int(DURATION * 2.1)} words) about: {TOPIC}. End with a curiosity question."
vo_bn = ""
for attempt in (1, 2):
    raw_bn = llm_call(bn_sys, bn_user, temp=0.6 if attempt == 1 else 0.4, max_tokens=1200)
    vo_bn = extract_pure_bengali(raw_bn)
    if len(vo_bn) > 30:
        break
if len(vo_bn) <= 30:
    print("ERROR: Failed to extract clean Bengali script.", file=sys.stderr)
    sys.exit(1)

# 2) Compact English visual story JSON
json_sys = (
    f"Return ONLY valid compact JSON (no markdown, no Bengali text). "
    f"Create a 5-shot {DURATION}s Bengal history StoryReelSpec with fields: "
    '{"id":"slug","title":"Short Title","topic":"Bengal History","contentRating":"PG-13",'
    f'"durationSec":{DURATION}.0,"sceneType":"TICKER_FLASH_CRASH",'
    '"story":{"stageSet":"parchment_map_table","characters":['
    '{"id":"maya","name":"Ananya","baseX":325,"baseY":1295,"scale":1.04,"facing":1,"skinColor":"#e7b28a","hairColor":"#1e293b","hairStyle":"bun","shirtColor":"#be123c","accentColor":"#f59e0b","pantsColor":"#1e293b","attire":"saree","glasses":false},'
    '{"id":"leo","name":"Arjun","baseX":755,"baseY":1295,"scale":1.04,"facing":-1,"skinColor":"#e7b28a","hairColor":"#27272a","hairStyle":"short","shirtColor":"#1e3a8a","accentColor":"#f59e0b","pantsColor":"#334155","attire":"kurta","glasses":true}],'
    '"shots":[{"id":"s1","startSec":0.0,"durationSec":6.0,"camera":"wide","yearBadge":"1700",'
    '"characters":{"maya":{"gesture":"offer","mood":"neutral","speaking":true,"fx":"none"},"leo":{"gesture":"idle","mood":"neutral","speaking":false,"fx":"none"}},'
    '"prop":{"kind":"scroll","label":"SHORT LABEL","sublabel":"KEY FACT","fromX":545,"fromY":850,"toX":560,"toY":850,"scale":0.95}}],'
    f'"endCard":{{"startSec":{max(DURATION - 2.5, 10.0):.1f},"question":"Curiosity question?","subtitle":"Follow for Part 2.","ctaPills":["Like","Share","Follow"]}}}},'
    '"captionLines":[{"t":0.0,"dur":6.0,"text":"Short English subtitle."}],"sfxCues":[{"t":0.1,"tag":"radar_ping"}],"actors":[]}. '
    "Use 5 contiguous shots totaling durationSec; include 1 scroll and 1 chart (3 bars). "
    "Allowed camera: wide|left_closeup|right_closeup|center_pop|prop_zoom. "
    "Allowed gesture: idle|point|offer|shock|crossed|facepalm. "
    "Allowed mood: neutral|happy|angry|sad|shocked|smug. "
    "Allowed sfxCues.tag: radar_ping|sonar_ping|sub_drop|missile_launch|intercept|alarm."
)

result = None
for attempt in (1, 2):
    try:
        raw = llm_call(json_sys, f"Bengal history topic: {TOPIC}", temp=0.4, max_tokens=4096, json_mode=(attempt == 1))
        parsed = parse_json_safe(raw)
        if parsed.get("story", {}).get("shots"):
            result = parsed
            break
    except Exception as exc:
        print(f"FAIL json attempt {attempt}: {exc}")

if not result:
    print("ERROR: Failed to parse story JSON.", file=sys.stderr)
    sys.exit(1)

result["voLanguage"] = "bn-IN"
result["voVoice"] = VOICE
result["voScriptBn"] = vo_bn

out_dir = Path("2d-drafts")
out_dir.mkdir(parents=True, exist_ok=True)
slug = re.sub(r"[^a-z0-9]+", "-", TOPIC.lower()).strip("-")[:32] or "bengal-story"
ts = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
stem = f"{ts}_{slug}"

json_path = out_dir / f"{stem}.json"
mp3_path = out_dir / f"{stem}_bn.mp3"

# 3) Natural Bengali neural voiceover (free edge-tts)
try:
    import edge_tts
    async def make_vo():
        await edge_tts.Communicate(text=vo_bn, voice=VOICE, rate="+4%").save(str(mp3_path))
    asyncio.run(make_vo())
    vo_status = str(mp3_path)
except Exception as exc:
    print(f"WARN edge-tts skipped: {exc}")
    vo_status = None

result["_meta"] = {
    "provider": PROVIDER["name"],
    "model": PROVIDER["model"],
    "schemaVersion": "3.3-bengal-pure-bn",
    "generatedAtUtc": datetime.now(timezone.utc).isoformat(),
    "topicInput": TOPIC,
    "voAudioFile": vo_status,
}
json_path.write_text(json.dumps(result, indent=2, ensure_ascii=False), encoding="utf-8")
print(f"OK wrote {json_path} (vo={vo_status}, bn_len={len(vo_bn)})")
