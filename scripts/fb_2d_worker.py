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


def extract_pure_bengali(raw: str, max_words: int | None = None) -> str:
    """Keep ONLY the final spoken Bengali block, stripped of inline word-count/English scratchpads and capped."""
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
    word_cap = max(8, int(max_words if max_words is not None else max(12, int(DURATION * 2.6))))

    # If the model output multiple unlabeled Bengali drafts separated by blank lines, keep the final one
    if len(blocks) == 1 and len(para_groups) > 1 and len(text.split()) > int(word_cap * 1.2):
        last_para_text = " ".join(para_groups[-1]).strip()
        if len(last_para_text.split()) >= max(6, int(word_cap * 0.45)):
            text = last_para_text

    words = text.split()
    if len(words) > word_cap:
        capped = words[:word_cap]
        cut_idx = -1
        for idx in range(len(capped) - 1, -1, -1):
            if re.search(r"[।?][\"'”’)]*$", capped[idx]):
                cut_idx = idx
                break
        if cut_idx >= max(4, word_cap // 3):
            capped = capped[: cut_idx + 1]
        elif cut_idx != -1 and len(" ".join(capped[: cut_idx + 1])) > 20:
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


def speaker_to_voice(speaker: str) -> str:
    sp = (speaker or "").strip().lower()
    if sp in ("ananya", "maya"):
        return "bn-IN-TanishaaNeural"
    if sp in ("arjun", "leo"):
        return "bn-IN-BashkarNeural"
    return VOICE


def normalize_dual_voice_story(spec: dict) -> tuple[dict, list[str]]:
    """Enforce alternating dual-voice speaker locks, varied stageSets, clean voLineBn, and matched captionLines."""
    shots = spec.get("story", {}).get("shots", [])
    if not shots:
        raise ValueError("Story JSON missing story.shots")

    stage_cycle = [
        STAGE_SET,
        "bengal_river_ghat",
        "colonial_study",
        "parchment_map_table",
        "terracotta_court",
    ]
    # Keep deterministic unique cycling starting with STAGE_SET
    unique_stages: list[str] = []
    for st in stage_cycle:
        if st in ALLOWED_STAGE_SETS and st not in unique_stages:
            unique_stages.append(st)

    vo_lines: list[str] = []
    seen_sets: set[str] = set()
    for i, sh in enumerate(shots):
        raw_sp = str(sh.get("speaker") or "").strip().lower()
        if raw_sp in ("ananya", "maya"):
            speaker = "ananya"
        elif raw_sp in ("arjun", "leo"):
            speaker = "arjun"
        else:
            speaker = "ananya" if i % 2 == 0 else "arjun"
        sh["speaker"] = speaker

        raw_set = str(sh.get("stageSet") or "").strip()
        if raw_set not in ALLOWED_STAGE_SETS:
            raw_set = unique_stages[i % len(unique_stages)]
        seen_sets.add(raw_set)
        sh["stageSet"] = raw_set

        # Lock characters speaking flag strictly to the active speaker
        chars = sh.get("characters")
        if not isinstance(chars, dict):
            chars = {}
        maya_state = dict(chars.get("maya") or {})
        leo_state = dict(chars.get("leo") or {})
        maya_state["speaking"] = speaker == "ananya"
        leo_state["speaking"] = speaker == "arjun"
        maya_state.setdefault("gesture", "offer" if speaker == "ananya" else "idle")
        leo_state.setdefault("gesture", "point" if speaker == "arjun" else "idle")
        maya_state.setdefault("mood", "neutral")
        leo_state.setdefault("mood", "neutral")
        maya_state.setdefault("fx", "none")
        leo_state.setdefault("fx", "none")
        sh["characters"] = {"maya": maya_state, "leo": leo_state}

        if sh.get("camera") in ("left_closeup", "right_closeup"):
            sh["focusCharId"] = "maya" if speaker == "ananya" else "leo"

        raw_bn = str(sh.get("voLineBn") or sh.get("voBn") or "").strip()
        clean_bn = extract_pure_bengali(raw_bn, max_words=14)
        if len(re.findall(r"[\u0980-\u09FF]", clean_bn)) < 6:
            raise ValueError(f"Shot {i + 1} missing valid Bengali voLineBn")
        sh["voLineBn"] = clean_bn
        vo_lines.append(clean_bn)

        cap_txt = str(sh.get("captionText") or "").strip()
        if not cap_txt:
            cap_txt = "Bengal's hidden history unfolds step by step."
        sh["captionText"] = cap_txt

    # Ensure visual variety if LLM gave every shot the exact same stageSet
    if len(seen_sets) <= 1 and len(shots) >= 3:
        for i, sh in enumerate(shots):
            sh["stageSet"] = unique_stages[i % len(unique_stages)]

    # Rebuild captionLines directly from each shot's captionText
    spec["captionLines"] = [
        {
            "t": float(sh.get("startSec", 0.0)),
            "dur": float(sh.get("durationSec", 5.0)),
            "text": sh["captionText"],
        }
        for sh in shots
    ]
    return spec, vo_lines


def concat_shot_mp3s_with_gap(shot_mp3s: list[Path], out_mp3: Path, gap_sec: float = 0.18) -> bool:
    """Concatenate per-shot MP3s cleanly with a natural silence gap between shots."""
    if not shot_mp3s:
        return False
    if len(shot_mp3s) == 1:
        out_mp3.write_bytes(shot_mp3s[0].read_bytes())
        return True
    cmd = ["ffmpeg", "-y"]
    for p in shot_mp3s:
        cmd.extend(["-i", str(p)])
    n = len(shot_mp3s)
    filters = []
    labels = []
    for i in range(n):
        if i < n - 1:
            filters.append(f"[{i}:a]aformat=sample_rates=24000:channel_layouts=mono,apad=pad_dur={gap_sec}[a{i}]")
        else:
            filters.append(f"[{i}:a]aformat=sample_rates=24000:channel_layouts=mono[a{i}]")
        labels.append(f"[a{i}]")
    filter_complex = ";".join(filters) + ";" + "".join(labels) + f"concat=n={n}:v=0:a=1[out]"
    cmd.extend(["-filter_complex", filter_complex, "-map", "[out]", "-c:a", "libmp3lame", "-b:a", "128k", str(out_mp3)])
    try:
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=60)
        return proc.returncode == 0 and out_mp3.exists() and out_mp3.stat().st_size > 1024
    except Exception as exc:
        print(f"WARN ffmpeg concat failed: {exc}", file=sys.stderr)
        return False


def lock_timings_to_shot_audio(spec: dict, shot_durs: list[float], gap_sec: float = 0.18, tail_sec: float = 1.2) -> dict:
    """Lock every shot & captionLines[i] directly to exact real per-shot MP3 durations, hard-capped <= 60s."""
    shots = spec.get("story", {}).get("shots", [])
    n = min(len(shots), len(shot_durs))
    raw_durs = [
        max(1.2, shot_durs[i] + (gap_sec if i < n - 1 else gap_sec + tail_sec))
        for i in range(n)
    ]
    total_dur = sum(raw_durs)
    scale = 1.0
    if total_dur > 60.0:
        scale = 60.0 / total_dur
        total_dur = 60.0
    elif total_dur < 12.0:
        scale = 12.0 / total_dur
        total_dur = 12.0

    total_dur = round(total_dur, 2)
    spec["durationSec"] = total_dur

    cursor = 0.0
    new_caps = []
    for i in range(n):
        sh = shots[i]
        sh["startSec"] = round(cursor, 2)
        if i == n - 1:
            dur = round(max(0.8, total_dur - cursor), 2)
            spoken_dur = round(max(0.6, dur - tail_sec * scale), 2)
        else:
            dur = round(max(0.8, raw_durs[i] * scale), 2)
            spoken_dur = dur
        sh["durationSec"] = dur
        new_caps.append({
            "t": sh["startSec"],
            "dur": spoken_dur,
            "text": str(sh.get("captionText") or ""),
        })
        cursor = round(cursor + dur, 2)

    spec["captionLines"] = new_caps
    end_card = spec.setdefault("story", {}).setdefault("endCard", {})
    end_card["startSec"] = round(max(total_dur - 2.4, total_dur - tail_sec - 0.8), 2)
    if not str(end_card.get("question") or "").strip():
        end_card["question"] = "Would you like Part 2?"
    if not end_card.get("ctaPills"):
        end_card["ctaPills"] = ["Like", "Share", "Follow"]

    for cue in spec.get("sfxCues") or []:
        if isinstance(cue, dict) and "t" in cue:
            cue["t"] = round(max(0.0, min(total_dur - 0.3, float(cue.get("t") or 0.0))), 2)
    return spec


# 1) Single unified LLM JSON call (1 JSON = 1 truth: dual speakers, varied stageSets, <=14w voLineBn + matched captionText)
HOOK_DIRECTIONS = {
    "question": "Shot 1 must open with a sharp, everyday mystery question nobody thinks to ask.",
    "contradiction": "Shot 1 must open immediately with an absurd real-life contradiction that makes a scroller pause.",
    "heist": "Shot 1 must open like a true-crime detective whispering about a real daylight heist or bold deception.",
    "shocking_number": "Shot 1 must open immediately with one jaw-dropping real number or comparison before explaining why.",
}

json_sys = (
    f"Return ONLY valid compact JSON (no markdown, no explanation). "
    f"Create a 5-shot {DURATION}s Bengal history dialogue Reel between Ananya (female, id='maya') and Arjun (male, id='leo') "
    f"in warm West Bengal cholit bhasha (Half Pant History adda style — everyday words like জানেন তো, কিন্তু, জল). "
    'Exact schema: {"id":"slug","title":"Short Title","topic":"Bengal History","contentRating":"PG-13",'
    f'"durationSec":{DURATION}.0,"sceneType":"TICKER_FLASH_CRASH",'
    f'"story":{{"stageSet":"{STAGE_SET}","characters":['
    '{"id":"maya","name":"Ananya","baseX":325,"baseY":1295,"scale":1.04,"facing":1,"skinColor":"#e7b28a","hairColor":"#1e293b","hairStyle":"bun","shirtColor":"#be123c","accentColor":"#f59e0b","pantsColor":"#1e293b","attire":"saree","glasses":false},'
    '{"id":"leo","name":"Arjun","baseX":755,"baseY":1295,"scale":1.04,"facing":-1,"skinColor":"#e7b28a","hairColor":"#27272a","hairStyle":"short","shirtColor":"#1e3a8a","accentColor":"#f59e0b","pantsColor":"#334155","attire":"kurta","glasses":true}],'
    '"shots":[{"id":"s1","startSec":0.0,"durationSec":6.0,"speaker":"ananya","stageSet":"bengal_river_ghat","camera":"wide","yearBadge":"1700",'
    '"voLineBn":"একটি ছোট্ট ঝরঝরে বাংলা বাক্য (সর্বোচ্চ ১৪ শব্দ)?",'
    '"captionText":"Exact concise English translation of THAT voLineBn line.",'
    '"characters":{"maya":{"gesture":"offer","mood":"neutral","speaking":true,"fx":"none"},"leo":{"gesture":"idle","mood":"neutral","speaking":false,"fx":"none"}},'
    '"prop":{"kind":"scroll","label":"SHORT ACCURATE TITLE","sublabel":"KEY FACT","fromX":545,"fromY":850,"toX":560,"toY":850,"scale":0.95}}],'
    f'"endCard":{{"startSec":{max(DURATION - 2.4, 10.0):.1f},"question":"Curiosity question?","subtitle":"Follow for Part 2.","ctaPills":["Like","Share","Follow"]}}}},'
    '"captionLines":[],"sfxCues":[{"t":0.1,"tag":"page_turn"}],"actors":[]}. '
    "RULES:\n"
    f"- Hook style ({HOOK_STYLE}): {HOOK_DIRECTIONS.get(HOOK_STYLE, HOOK_DIRECTIONS['question'])}\n"
    "- Alternate shot speakers: shot 1 ananya, shot 2 arjun, shot 3 ananya, shot 4 arjun, shot 5 ananya (only active speaker has speaking=true).\n"
    "- Vary stageSet across shots using: bengal_river_ghat | colonial_study | parchment_map_table | terracotta_court.\n"
    "- Each shot MUST have voLineBn: 1 crisp spoken Bengali sentence (<= 14 words, pure Bengali script only, NO word counts, NO English).\n"
    "- Each shot MUST have captionText: concise English translation of THAT exact shot's voLineBn.\n"
    "- Include 1 scroll and 1 chart (3 bars, value 1-100); double-check historical spelling (e.g. ACHIPUR, RODDA, GOYENDA).\n"
    "- Allowed camera: wide|left_closeup|right_closeup|center_pop|prop_zoom.\n"
    "- Allowed gesture: idle|point|offer|shock|crossed|facepalm.\n"
    "- Allowed mood: neutral|happy|angry|sad|shocked|smug.\n"
    "- Allowed sfxCues.tag: page_turn|stamp_thud|coin_clink|soft_whoosh|tea_pour|radar_ping|sonar_ping|sub_drop|missile_launch|intercept|alarm."
)

result = None
vo_lines: list[str] = []
for attempt in (1, 2, 3):
    try:
        raw = llm_call(json_sys, f"Bengal history topic: {TOPIC}", temp=0.45 if attempt == 1 else 0.35, max_tokens=4096, json_mode=(attempt != 3))
        parsed = parse_json_safe(raw)
        result, vo_lines = normalize_dual_voice_story(parsed)
        break
    except Exception as exc:
        print(f"FAIL json attempt {attempt}: {exc}", file=sys.stderr)
        if len(PROVIDERS) > 1:
            PROVIDERS.append(PROVIDERS.pop(0))

if not result or not vo_lines:
    print("ERROR: Failed to generate valid dual-voice story JSON.", file=sys.stderr)
    sys.exit(1)

vo_bn = " ".join(vo_lines).strip()
result["voLanguage"] = "bn-IN"
result["voVoice"] = "dual:bn-IN-TanishaaNeural+bn-IN-BashkarNeural"
result["voScriptBn"] = vo_bn

out_dir = Path("2d-drafts")
out_dir.mkdir(parents=True, exist_ok=True)
slug = re.sub(r"[^a-z0-9]+", "-", TOPIC.lower()).strip("-")[:32] or "bengal-story"
ts = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
stem = f"{ts}_{slug}"

json_path = out_dir / f"{stem}.json"
mp3_path = out_dir / f"{stem}_bn.mp3"

# 2) Per-shot dual-voice Bengali neural voiceover (edge-tts, 45s timeout) + 0.18s gap ffmpeg concat
vo_dur = None
vo_status = None
shot_durs: list[float] = []
shot_mp3s: list[Path] = []

try:
    import edge_tts

    shots_list = result["story"]["shots"]

    async def synth_all_shots() -> None:
        for idx, sh in enumerate(shots_list):
            part_mp3 = out_dir / f"_{stem}_shot{idx}.mp3"
            voice_name = speaker_to_voice(str(sh.get("speaker") or ""))
            await asyncio.wait_for(
                edge_tts.Communicate(text=sh["voLineBn"], voice=voice_name, rate="+4%").save(str(part_mp3)),
                timeout=45,
            )
            shot_mp3s.append(part_mp3)

    asyncio.run(synth_all_shots())

    for p in shot_mp3s:
        d = probe_mp3_duration(p)
        if not d:
            raise RuntimeError(f"Could not probe shot MP3 duration: {p}")
        shot_durs.append(d)

    if concat_shot_mp3s_with_gap(shot_mp3s, mp3_path, gap_sec=0.18):
        vo_status = str(mp3_path)
        vo_dur = probe_mp3_duration(mp3_path)
except Exception as exc:
    print(f"WARN per-shot edge-tts skipped: {exc}", file=sys.stderr)
    vo_status = None
    vo_dur = None
    shot_durs = []
finally:
    for p in shot_mp3s:
        p.unlink(missing_ok=True)

# 3) Lock every shot & captionLines[i] directly to exact real shot MP3 durations (or fallback safely)
if vo_status and len(shot_durs) == len(result["story"]["shots"]):
    result = lock_timings_to_shot_audio(result, shot_durs, gap_sec=0.18, tail_sec=1.2)
else:
    fallback_dur = min(60.0, max(12.0, vo_dur + 1.2)) if vo_dur else float(DURATION)
    result = repair_story_timings(result, fallback_dur)
    # Keep line-for-line captionText aligned even on fallback
    for i, sh in enumerate(result["story"]["shots"]):
        if i < len(result.get("captionLines", [])):
            result["captionLines"][i]["text"] = sh["captionText"]

result["_meta"] = {
    "provider": USED_PROVIDER["name"] if USED_PROVIDER else "unknown",
    "model": USED_PROVIDER["model"] if USED_PROVIDER else "unknown",
    "schemaVersion": "4.0-dual-voice-locked",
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
    f"(provider={result['_meta']['provider']}, dur={result['durationSec']}s, vo_dur={result['_meta']['voDurationSec']}, vo={vo_status})"
)
