import asyncio
import json
import os
import re
import sys
import urllib.error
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
    day_idx = datetime.now(timezone.utc).timetuple().tm_yday
    TOPIC = DAILY_TOPICS[day_idx % len(DAILY_TOPICS)]

PROVIDERS = [
    {
        "name": "inferway-qwen4",
        "key_env": "INFERWAY_API_KEY",
        "url": "https://api.inferway.ai/v1/chat/completions",
        "model": "qwen/qwen4-35b-a3b-uncensored",
    },
    {
        "name": "malibu-glm",
        "key_env": "MALIBU_API_KEY",
        "url": "https://api.malibu.tech/v1/chat/completions",
        "model": "glm-5.3-flash-uncensored",
    },
]

SYSTEM_PROMPT = f"""You write crisp, PG-13, Half Pant History-style Bengal micro-history detective reels (conversational adda storytelling, NOT dry textbook summaries).
Return ONLY raw valid JSON (no markdown fences, no commentary).

Exact schema:
{{
  "id": "kebab-slug-id",
  "title": "Short Catchy Title",
  "topic": "Bengal History",
  "contentRating": "PG-13",
  "durationSec": {DURATION}.0,
  "sceneType": "TICKER_FLASH_CRASH",
  "voLanguage": "bn-IN",
  "voVoice": "{VOICE}",
  "voScriptBn": "Full natural spoken Kolkata/West Bengal Bengali script (cholit bhasha, warm adda tone, everyday West Bengal words like জল, কিন্তু, জানেন তো?) matching the story beats and duration.",
  "story": {{
    "stageSet": "parchment_map_table",
    "characters": [
      {{"id":"maya","name":"Ananya","baseX":325,"baseY":1295,"scale":1.04,"facing":1,"skinColor":"#e7b28a","hairColor":"#1e293b","hairStyle":"bun","shirtColor":"#be123c","accentColor":"#f59e0b","pantsColor":"#1e293b","attire":"saree","glasses":false}},
      {{"id":"leo","name":"Arjun","baseX":755,"baseY":1295,"scale":1.04,"facing":-1,"skinColor":"#e7b28a","hairColor":"#27272a","hairStyle":"short","shirtColor":"#1e3a8a","accentColor":"#f59e0b","pantsColor":"#334155","attire":"kurta","glasses":true}}
    ],
    "shots": [
      {{
        "id": "shot-1",
        "startSec": 0.0,
        "durationSec": 5.0,
        "camera": "wide",
        "yearBadge": "1700",
        "characters": {{
          "maya": {{"gesture": "offer", "mood": "neutral", "speaking": true, "fx": "none"}},
          "leo": {{"gesture": "idle", "mood": "neutral", "speaking": false, "fx": "none"}}
        }},
        "prop": {{"kind": "scroll", "label": "SHORT LABEL", "sublabel": "KEY FACT", "fromX": 545, "fromY": 850, "toX": 560, "toY": 850, "scale": 0.95}},
        "mapOverlay": {{"highlightLabel": "1700: BENGAL SUBAH", "showGrid": true}}
      }}
    ],
    "endCard": {{
      "startSec": {max(DURATION - 2.5, 10.0):.1f},
      "question": "Short curiosity cliffhanger question?",
      "subtitle": "Follow for Part 2 of Bengal's hidden history.",
      "ctaPills": ["Like", "Share", "Follow"]
    }}
  }},
  "captionLines": [{{"t": 0.0, "dur": 5.0, "text": "Short punchy subtitle line (max 12 words)."}}],
  "sfxCues": [{{"t": 0.1, "tag": "radar_ping"}}],
  "actors": []
}}

Allowed enums:
- stageSet: parchment_map_table | bengal_river_ghat | terracotta_court | colonial_study
- camera: wide | left_closeup | right_closeup | center_pop | prop_zoom
- gesture: idle | point | offer | shock | crossed | facepalm
- mood: neutral | happy | angry | sad | shocked | smug
- fx: none | sweat | tear | sparkle | angry_mark
- prop.kind: scroll | note | envelope | chart | warning_x | falling_item
- sfxCues.tag: radar_ping | sonar_ping | sub_drop | missile_launch | intercept | alarm

Rules:
- Shots must be contiguous from 0.0 to {DURATION}.0 seconds (5–6 shots).
- Include at least one chart prop with 3 historically grounded bars (label, value 0–100, hex color) and one scroll prop.
- voScriptBn must be natural spoken Bengali (West Bengal cholit bhasha), concise enough to read comfortably in {DURATION}s (~2.2 Bengali words/sec).
- captionLines must match each shot's exact t and dur."""

USER_PROMPT = f"Create a {DURATION}-second Half Pant History-style Bengal history reel JSON with natural Bengali voiceover about: {TOPIC}"


def clean_and_parse_json(raw: str) -> dict:
    text = raw.strip()
    text = re.sub(r"^```(?:json)?\s*", "", text)
    text = re.sub(r"\s*```$", "", text)
    s, e = text.find("{"), text.rfind("}")
    if s != -1 and e != -1:
        text = text[s : e + 1]
    text = re.sub(r",\s*([}\]])", r"\1", text)
    return json.loads(text)


def call_provider(p: dict, attempt: int) -> dict | None:
    key = os.environ.get(p["key_env"], "").strip()
    if not key:
        return None
    payload = {
        "model": p["model"],
        "temperature": 0.35 if attempt == 1 else 0.15,
        "max_tokens": 3000,
        "response_format": {"type": "json_object"},
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": USER_PROMPT},
        ],
    }
    req = urllib.request.Request(
        p["url"],
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {key}",
            "Content-Type": "application/json",
            "User-Agent": "Director-FB-2D-Worker/3.1",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=75) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        parsed = clean_and_parse_json(data["choices"][0]["message"]["content"])
        if not parsed.get("story", {}).get("shots") or not parsed.get("voScriptBn"):
            raise ValueError("Missing story.shots or voScriptBn")
        parsed["_meta"] = {
            "provider": p["name"],
            "model": p["model"],
            "schemaVersion": "3.1-bengal-bn",
            "generatedAtUtc": datetime.now(timezone.utc).isoformat(),
            "topicInput": TOPIC,
        }
        return parsed
    except Exception as exc:
        print(f"FAIL {p['name']} (attempt {attempt}): {exc}")
        return None


async def synthesize_bengali_vo(text: str, out_mp3: Path, voice: str) -> None:
    import edge_tts
    communicate = edge_tts.Communicate(text=text, voice=voice, rate="+4%")
    await communicate.save(str(out_mp3))


result = None
for provider in PROVIDERS:
    for attempt in (1, 2):
        result = call_provider(provider, attempt)
        if result:
            break
    if result:
        break

if not result:
    print("ERROR: All providers failed.", file=sys.stderr)
    sys.exit(1)

out_dir = Path("2d-drafts")
out_dir.mkdir(parents=True, exist_ok=True)
slug = re.sub(r"[^a-z0-9]+", "-", TOPIC.lower()).strip("-")[:32] or "bengal-story"
ts = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
stem = f"{ts}_{slug}"

json_path = out_dir / f"{stem}.json"
mp3_path = out_dir / f"{stem}_bn.mp3"

asyncio.run(synthesize_bengali_vo(result["voScriptBn"], mp3_path, VOICE))
result["_meta"]["voAudioFile"] = str(mp3_path)
json_path.write_text(json.dumps(result, indent=2, ensure_ascii=False), encoding="utf-8")
print(f"OK wrote {json_path} and {mp3_path} via {result['_meta']['provider']} ({VOICE})")
