import asyncio
import json
import math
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
try:
    DURATION = max(12, min(60, int(os.environ.get("REEL_DURATION", "30") or "30")))
except ValueError:
    DURATION = 30

DAY_OF_YEAR = datetime.now(timezone.utc).timetuple().tm_yday
RAW_VOICE = os.environ.get("BN_VOICE", "").strip()
if not RAW_VOICE or RAW_VOICE.lower() == "auto":
    VOICE = "bn-IN-BashkarNeural" if (DAY_OF_YEAR % 2 == 0) else "bn-IN-TanishaaNeural"
else:
    VOICE = RAW_VOICE

ALLOWED_STAGE_SETS = {
    "bengal_river_ghat",
    "terracotta_court",
    "colonial_study",
    "parchment_map_table",
}
ALLOWED_HOOK_STYLES = {
    "question",
    "contradiction",
    "heist",
    "shocking_number",
}

DAILY_TOPICS = [
    {"id": "why-detective-is-goyenda", "topic": "Why is a Detective called Goyenda in Kolkata history", "hookStyle": "question", "stageSet": "colonial_study"},
    {"id": "rodda-arms-heist-1914", "topic": "The 1914 Rodda Company daylight arms heist in Old Kolkata", "hookStyle": "heist", "stageSet": "colonial_study"},
    {"id": "salt-lake-marsh-miracle", "topic": "How Salt Lake was built from a marsh in Kolkata", "hookStyle": "contradiction", "stageSet": "parchment_map_table"},
    {"id": "dhaka-muslin-woven-air", "topic": "How Dhaka muslin outsold Europe in 1700", "hookStyle": "shocking_number", "stageSet": "parchment_map_table"},
    {"id": "achipur-gunpowder-magazine", "topic": "The hidden story of Achipur gunpowder magazine", "hookStyle": "contradiction", "stageSet": "bengal_river_ghat"},
    {"id": "united-service-club-ban", "topic": "Why Indians Were Not Allowed at United Service Club Kolkata", "hookStyle": "contradiction", "stageSet": "colonial_study"},
]


def load_topic_backlog() -> list[dict]:
    backlog_path = Path(__file__).resolve().parent / "thanda_cha_topics.json"
    if not backlog_path.exists():
        return DAILY_TOPICS
    try:
        data = json.loads(backlog_path.read_text(encoding="utf-8"))
        valid = [
            item for item in data
            if isinstance(item, dict) and str(item.get("topic") or "").strip()
        ]
        return valid if valid else DAILY_TOPICS
    except Exception as exc:
        print(f"WARN failed to load {backlog_path.name}: {exc}", file=sys.stderr)
        return DAILY_TOPICS


TOPIC_ID = None
HOOK_STYLE = "question"
STAGE_SET = "parchment_map_table"

if not TOPIC:
    backlog = load_topic_backlog()
    picked = backlog[DAY_OF_YEAR % len(backlog)]
    TOPIC = str(picked["topic"]).strip()
    TOPIC_ID = str(picked.get("id") or "").strip() or None
    hs = str(picked.get("hookStyle") or "").strip()
    if hs in ALLOWED_HOOK_STYLES:
        HOOK_STYLE = hs
    ss = str(picked.get("stageSet") or "").strip()
    if ss in ALLOWED_STAGE_SETS:
        STAGE_SET = ss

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
    """Keep ONLY the final spoken Bengali block, stripped of inline word-count/English scratchpads and capped for DURATION."""
    # Split inline English reasoning/word-count markers onto separate lines so draft/notes never leak mid-line
    normalized = re.sub(
        r"(?i)\b(?:Count(?:\s+words)?(?:\s+roughly)?|Draft|Final|Script|Output|Option|Attempt|Version|Revised|Note|Let\s+me\b|Add(?:\s+a\s+bit)?|Wait)\b\s*[:\-]?",
        lambda m: f"\n{m.group(0)}",
        raw,
    )
    normalized = re.sub(r"([A-Za-z]{2,}(?:\s+[A-Za-z0-9~.+()/-]+){1,}[.:]?)", r"\n\1\n", normalized)

    blocks: list[list[str]] = []
    current: list[str] = []
    para_groups: list[list[str]] = []
    current_para: list[str] = []

    def flush_para() -> None:
        nonlocal current_para
        if current_para:
            para_groups.append(current_para)
            current_para = []

    def flush_block() -> None:
        nonlocal current
        flush_para()
        if current:
            blocks.append(current)
            current = []

    marker_re = re.compile(
        r"^(?:\*{1,2}|#{1,6}\s*)?(?:Draft|Final|Script|Output|Option|Attempt|Version|Revised|Note|খসড়া|চূড়ান্ত)\b[^:।\n]*:\s*",
        flags=re.I,
    )
    word_count_dump_re = re.compile(r"[\u0980-\u09FF]+(?:\(\d+\)|\d+)")

    for raw_line in normalized.splitlines():
        s = raw_line.strip().strip('"').strip("'").strip()
        if not s:
            flush_para()
            continue
        if re.match(r"^[-*_]{3,}$", s) or s.startswith("#"):
            flush_block()
            continue

        # Reject inline word-counting dumps like "আচীপুরের(1) পুকুরপাড়ে(2)..." or "আচীপুরের1 পুকুরপাড়ে2..."
        if len(word_count_dump_re.findall(s)) >= 3:
            flush_block()
            continue

        had_marker = bool(marker_re.match(s))
        if had_marker:
            flush_block()
            s = marker_re.sub("", s).strip()
        s = re.sub(r"^\*{1,2}(.+?)\*{1,2}$", r"\1", s).strip()
        s = re.sub(r"^(?:[-*•]+|\d+[.)])\s*", "", s).strip()

        bn_chars = len(re.findall(r"[\u0980-\u09FF]", s))
        latin_chars = len(re.findall(r"[A-Za-z]", s))
        if bn_chars >= 6 and bn_chars > latin_chars * 2:
            current.append(s)
            current_para.append(s)
        else:
            flush_block()

    flush_block()
    if not blocks:
        return ""

    text = " ".join(blocks[-1]).strip()
    max_words = max(12, int(DURATION * 2.6))

    # If the model output multiple unlabeled Bengali drafts separated by blank lines, keep the final one
    if len(blocks) == 1 and len(para_groups) > 1 and len(text.split()) > int(max_words * 1.2):
        last_para_text = " ".join(para_groups[-1]).strip()
        if len(last_para_text.split()) >= max(10, int(DURATION * 1.0)):
            text = last_para_text

    words = text.split()
    if len(words) > max_words:
        capped = words[:max_words]
        cut_idx = -1
        for idx in range(len(capped) - 1, -1, -1):
            if re.search(r"[।?][\"'”’)]*$", capped[idx]):
                cut_idx = idx
                break
        if cut_idx >= max(4, max_words // 3):
            capped = capped[: cut_idx + 1]
        elif cut_idx != -1 and len(" ".join(capped[: cut_idx + 1])) > 30:
            capped = capped[: cut_idx + 1]
        else:
            capped[-1] = capped[-1].rstrip(",;:-—") + "।"
        text = " ".join(capped)

    return text.strip()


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
        return val if math.isfinite(val) and 1.0 < val <= 180.0 else None
    except Exception:
        return None


def repair_story_timings(spec: dict, target_dur: float) -> dict:
    """Force contiguous shots, aligned captionLines, and valid endCard within target_dur."""
    target_dur = round(max(12.0, min(60.0, float(target_dur))), 2)
    spec["durationSec"] = target_dur

    shots = spec.get("story", {}).get("shots", [])
    if shots:
        raw_durs = [max(0.8, float(sh.get("durationSec", target_dur / len(shots)))) for sh in shots]
        scale = target_dur / sum(raw_durs)
        cursor = 0.0
        for i, sh in enumerate(shots):
            sh["startSec"] = round(cursor, 2)
            if i == len(shots) - 1:
                dur = round(max(0.4, target_dur - cursor), 2)
            else:
                dur = round(max(0.4, raw_durs[i] * scale), 2)
            sh["durationSec"] = dur
            cursor = round(cursor + dur, 2)

    end_card = spec.setdefault("story", {}).setdefault("endCard", {})
    end_card["startSec"] = round(max(target_dur - 2.5, target_dur * 0.8), 2)
    if not str(end_card.get("question") or "").strip():
        end_card["question"] = "Would you like Part 2?"
    if not end_card.get("ctaPills"):
        end_card["ctaPills"] = ["Like", "Share", "Follow"]

    caps = spec.get("captionLines", [])
    if caps:
        raw_cdurs = [max(0.5, float(c.get("dur", target_dur / len(caps)))) for c in caps]
        cscale = target_dur / sum(raw_cdurs)
        ccursor = 0.0
        for i, c in enumerate(caps):
            c["t"] = round(ccursor, 2)
            if i == len(caps) - 1:
                c["dur"] = round(max(0.3, target_dur - ccursor), 2)
            else:
                c["dur"] = round(max(0.3, raw_cdurs[i] * cscale), 2)
            ccursor = round(ccursor + c["dur"], 2)
    return spec


# 1) Plain-text natural Bengali narration (filtered to pure Bengali only)
HOOK_DIRECTIONS = {
    "question": "Open in the very first sentence with a sharp, everyday mystery question nobody thinks to ask.",
    "contradiction": "Open immediately with an absurd real-life contradiction that makes a scroller pause.",
    "heist": "Open like a true-crime detective whispering about a real daylight heist or bold deception.",
    "shocking_number": "Open immediately with one jaw-dropping real number or comparison before explaining why.",
}
bn_sys = (
    "You write warm, conversational Kolkata/West Bengal Bengali narration (cholit bhasha, "
    "Half Pant History adda style — everyday words like জল, কিন্তু, জানেন তো?). "
    "Output ONLY the spoken Bengali text. No titles, no markdown, no notes, no English."
)
bn_user = (
    f"Write a crisp {DURATION}-second spoken Bengali story (~{int(DURATION * 2.1)} words) about: {TOPIC}. "
    f"Hook style ({HOOK_STYLE}): {HOOK_DIRECTIONS.get(HOOK_STYLE, HOOK_DIRECTIONS['question'])} "
    "End with a curiosity question."
)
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
    f'"story":{{"stageSet":"{STAGE_SET}","characters":['
    '{"id":"maya","name":"Ananya","baseX":325,"baseY":1295,"scale":1.04,"facing":1,"skinColor":"#e7b28a","hairColor":"#1e293b","hairStyle":"bun","shirtColor":"#be123c","accentColor":"#f59e0b","pantsColor":"#1e293b","attire":"saree","glasses":false},'
    '{"id":"leo","name":"Arjun","baseX":755,"baseY":1295,"scale":1.04,"facing":-1,"skinColor":"#e7b28a","hairColor":"#27272a","hairStyle":"short","shirtColor":"#1e3a8a","accentColor":"#f59e0b","pantsColor":"#334155","attire":"kurta","glasses":true}],'
    '"shots":[{"id":"s1","startSec":0.0,"durationSec":6.0,"camera":"wide","yearBadge":"1700",'
    '"characters":{"maya":{"gesture":"offer","mood":"neutral","speaking":true,"fx":"none"},"leo":{"gesture":"idle","mood":"neutral","speaking":false,"fx":"none"}},'
    '"prop":{"kind":"scroll","label":"SHORT LABEL","sublabel":"KEY FACT","fromX":545,"fromY":850,"toX":560,"toY":850,"scale":0.95}}],'
    f'"endCard":{{"startSec":{max(DURATION - 2.5, 10.0):.1f},"question":"Curiosity question?","subtitle":"Follow for Part 2.","ctaPills":["Like","Share","Follow"]}}}},'
    '"captionLines":[{"t":0.0,"dur":6.0,"text":"Short English subtitle."}],"sfxCues":[{"t":0.1,"tag":"page_turn"}],"actors":[]}. '
    f'Keep story.stageSet="{STAGE_SET}" (you may vary 1 shot stageSet if helpful) and tailor pacing to hookStyle="{HOOK_STYLE}". '
    "Use 5 contiguous shots totaling durationSec; include 1 scroll and 1 chart (3 bars, value 1-100). "
    "Allowed camera: wide|left_closeup|right_closeup|center_pop|prop_zoom. "
    "Allowed gesture: idle|point|offer|shock|crossed|facepalm. "
    "Allowed mood: neutral|happy|angry|sad|shocked|smug. "
    "Allowed sfxCues.tag: page_turn|stamp_thud|coin_clink|soft_whoosh|tea_pour|radar_ping|sonar_ping|sub_drop|missile_launch|intercept|alarm."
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
        print(f"FAIL json attempt {attempt}: {exc}", file=sys.stderr)
        if len(PROVIDERS) > 1 and attempt == 1:
            # Rotate failing provider to the back so attempt 2 fails over to the next provider
            PROVIDERS.append(PROVIDERS.pop(0))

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

# 3) Natural Bengali neural voiceover (free edge-tts, bounded by 45s timeout)
vo_dur = None
try:
    import edge_tts

    async def make_vo():
        await asyncio.wait_for(
            edge_tts.Communicate(text=vo_bn, voice=VOICE, rate="+4%").save(str(mp3_path)),
            timeout=45,
        )

    asyncio.run(make_vo())
    vo_status = str(mp3_path) if mp3_path.exists() and mp3_path.stat().st_size > 1024 else None
    vo_dur = probe_mp3_duration(mp3_path) if vo_status else None
except Exception as exc:
    print(f"WARN edge-tts skipped: {exc}", file=sys.stderr)
    vo_status = None

# 4) Auto-repair & align video duration cleanly with real MP3 duration (capped at 60s)
final_dur = min(60.0, max(12.0, vo_dur + 1.2)) if vo_dur else float(DURATION)
result = repair_story_timings(result, final_dur)

result["_meta"] = {
    "provider": USED_PROVIDER["name"] if USED_PROVIDER else "unknown",
    "model": USED_PROVIDER["model"] if USED_PROVIDER else "unknown",
    "schemaVersion": "3.5-bengal-backlog",
    "generatedAtUtc": datetime.now(timezone.utc).isoformat(),
    "topicId": TOPIC_ID,
    "topicInput": TOPIC,
    "hookStyle": HOOK_STYLE,
    "stageSet": STAGE_SET,
    "voAudioFile": vo_status,
    "voDurationSec": round(vo_dur, 2) if vo_dur else None,
}
json_path.write_text(json.dumps(result, indent=2, ensure_ascii=False), encoding="utf-8")
print(
    f"OK wrote {json_path} "
    f"(provider={result['_meta']['provider']}, dur={result['durationSec']}s, vo={vo_status}, bn_len={len(vo_bn)})"
)
