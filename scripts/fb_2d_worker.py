import asyncio
import json
import os
import re
import subprocess
import sys
import time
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
    TOPIC = DAILY_TOPICS[datetime.now(timezone.utc).timetuple().tm_yday % len(DAILY_TOPICS)]

PROVIDERS = []
if os.environ.get("INFERWAY_API_KEY", "").strip():
    PROVIDERS.append({
        "name": "inferway-qwen4",
        "url": "https://api.inferway.ai/v1/chat/completions",
        "model": "qwen/qwen4-35b-a3b-uncensored",
        "key": os.environ["INFERWAY_API_KEY"].strip(),
    })
if os.environ.get("MALIBU_API_KEY", "").strip():
    PROVIDERS.append({
        "name": "malibu-glm",
        "url": "https://api.malibu.tech/v1/chat/completions",
        "model": "glm-5.3-flash-uncensored",
        "key": os.environ["MALIBU_API_KEY"].strip(),
    })

if not PROVIDERS:
    print("ERROR: No LLM API keys set (need INFERWAY_API_KEY and/or MALIBU_API_KEY).", file=sys.stderr)
    sys.exit(1)

USED_PROVIDER = None


def _post_provider(prov: dict, system: str, user: str, temp: float, max_tokens: int, json_mode: bool) -> str:
    payload = {
        "model": prov["model"],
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
        prov["url"],
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {prov['key']}",
            "Content-Type": "application/json",
            "User-Agent": "Director-FB-2D-Worker/3.4",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=90) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    msg = data["choices"][0]["message"]
    return (msg.get("content") or msg.get("reasoning_content") or "").strip()


def llm_call(system: str, user: str, temp: float = 0.5, max_tokens: int = 2048, json_mode: bool = False) -> str:
    """Retry with backoff on 429/5xx, then fail over to the next free provider."""
    global USED_PROVIDER
    last_err = None
    for prov in PROVIDERS:
        for attempt, wait_s in enumerate((0, 4, 10), start=1):
            if wait_s:
                print(f"RETRY {prov['name']} attempt {attempt} after {wait_s}s...")
                time.sleep(wait_s)
            try:
                out = _post_provider(prov, system, user, temp, max_tokens, json_mode)
                if out:
                    USED_PROVIDER = prov
                    return out
                last_err = RuntimeError(f"{prov['name']} returned empty response")
            except urllib.error.HTTPError as exc:
                last_err = exc
                print(f"WARN {prov['name']} HTTP {exc.code}: {exc.reason}")
                if exc.code in (401, 402, 403, 404):
                    break  # non-retryable on this provider -> fail over immediately
            except Exception as exc:
                last_err = exc
                print(f"WARN {prov['name']} error: {exc}")
        print(f"FAILOVER moving past {prov['name']}...")
    raise RuntimeError(f"All providers failed. Last error: {last_err}")


def extract_pure_bengali(raw: str) -> str:
    """Keep only spoken Bengali lines, stripping any English reasoning scratchpad."""
    lines = []
    for line in raw.splitlines():
        s = line.strip().strip('"').strip("'").strip()
        if not s:
            continue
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


def probe_mp3_duration(path: Path) -> float | None:
    try:
        out = subprocess.check_output(
            [
                "ffprobe", "-v", "error", "-show_entries", "format=duration",
                "-of", "default=noprint_wrappers=1:nokey=1", str(path),
            ],
            stderr=subprocess.DEVNULL,
            timeout=15,
        ).decode("utf-8").strip()
        val = float(out)
        return val if val > 1.0 else None
    except Exception:
        return None


def repair_story_timings(spec: dict, target_dur: float) -> dict:
    """Force contiguous shots, aligned captionLines, and valid endCard within target_dur."""
    target_dur = round(max(12.0, min(60.0, float(target_dur))), 2)
    spec["durationSec"] = target_dur

    shots = spec.get("story", {}).get("shots", [])
    if shots:
        raw_durs = [max(1.0, float(sh.get("durationSec", target_dur / len(shots)))) for sh in shots]
        scale = target_dur / sum(raw_durs)
        cursor = 0.0
        for i, sh in enumerate(shots):
            sh["startSec"] = round(cursor, 2)
            if i == len(shots) - 1:
                dur = round(max(1.0, target_dur - cursor), 2)
            else:
                dur = round(raw_durs[i] * scale, 2)
            sh["durationSec"] = dur
            cursor += dur

    end_card = spec.setdefault("story", {}).setdefault("endCard", {})
    end_card["startSec"] = round(max(target_dur - 2.5, target_dur * 0.8), 2)

    caps = spec.get("captionLines", [])
    if caps:
        raw_cdurs = [max(0.8, float(c.get("dur", target_dur / len(caps)))) for c in caps]
        cscale = target_dur / sum(raw_cdurs)
        ccursor = 0.0
        for i, c in enumerate(caps):
            c["t"] = round(ccursor, 2)
            if i == len(caps) - 1:
                c["dur"] = round(max(0.8, target_dur - ccursor), 2)
            else:
                c["dur"] = round(raw_cdurs[i] * cscale, 2)
            ccursor += c["dur"]
    return spec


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
vo_dur = None
try:
    import edge_tts

    async def make_vo():
        await edge_tts.Communicate(text=vo_bn, voice=VOICE, rate="+4%").save(str(mp3_path))

    asyncio.run(make_vo())
    vo_status = str(mp3_path)
    vo_dur = probe_mp3_duration(mp3_path)
except Exception as exc:
    print(f"WARN edge-tts skipped: {exc}")
    vo_status = None

# 4) Auto-repair & snap shot timings to real MP3 duration when available
final_dur = max(float(DURATION), vo_dur + 0.8) if vo_dur else float(DURATION)
result = repair_story_timings(result, final_dur)

result["_meta"] = {
    "provider": USED_PROVIDER["name"] if USED_PROVIDER else "unknown",
    "model": USED_PROVIDER["model"] if USED_PROVIDER else "unknown",
    "schemaVersion": "3.4-bengal-resilient",
    "generatedAtUtc": datetime.now(timezone.utc).isoformat(),
    "topicInput": TOPIC,
    "voAudioFile": vo_status,
    "voDurationSec": round(vo_dur, 2) if vo_dur else None,
}
json_path.write_text(json.dumps(result, indent=2, ensure_ascii=False), encoding="utf-8")
print(
    f"OK wrote {json_path} "
    f"(provider={result['_meta']['provider']}, dur={result['durationSec']}s, vo={vo_status}, bn_len={len(vo_bn)})"
)
