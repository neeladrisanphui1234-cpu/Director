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
        "supports_json_mode": True,
        "timeout": 90,
    })
if os.environ.get("MALIBU_API_KEY", "").strip():
    PROVIDERS.append({
        "name": "malibu-glm",
        "url": "https://api.malibu.tech/v1/chat/completions",
        "model": "glm-5.3-flash-uncensored",
        "key": os.environ["MALIBU_API_KEY"].strip(),
        "supports_json_mode": True,
        "timeout": 90,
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
    if json_mode and prov.get("supports_json_mode", True):
        payload["response_format"] = {"type": "json_object"}
    req = urllib.request.Request(
        prov["url"],
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {prov['key']}",
            "Content-Type": "application/json",
            "User-Agent": "Director-FB-2D-Worker/4.1",
        },
        method="POST",
    )
    read_timeout = int(prov.get("timeout", 90))
    with urllib.request.urlopen(req, timeout=read_timeout) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    msg = data["choices"][0]["message"]
    return (msg.get("content") or msg.get("reasoning_content") or "").strip()


def llm_call(system: str, user: str, temp: float = 0.5, max_tokens: int = 2200, json_mode: bool = False) -> str:
    """Retry with backoff on 429/5xx, fall back without response_format on HTTP 400, and fail over across providers."""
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
                if exc.code == 400 and json_mode and prov.get("supports_json_mode", True):
                    # Provider rejected response_format={"type":"json_object"} -> disable and retry immediately without it
                    prov["supports_json_mode"] = False
                    try:
                        out = _post_provider(prov, system, user, temp, max_tokens, False)
                        if out:
                            USED_PROVIDER = prov
                            return out
                    except Exception as retry_exc:
                        last_err = retry_exc
                        print(f"WARN {prov['name']} fallback without json_object failed: {retry_exc}")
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
    # Tolerant extractor: strip <think>...</think> blocks & markdown fences, slice first '{' to last '}'
    text = re.sub(r"<think>.*?</think>", "", raw, flags=re.I | re.S)
    text = re.sub(r"```(?:json)?\s*", "", text, flags=re.I)
    text = text.replace("```", "").strip()
    s, e = text.find("{"), text.rfind("}")
    if s != -1 and e != -1 and e >= s:
        text = text[s : e + 1]
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        cleaned = re.sub(r",\s*([}\]])", r"\1", text)
        return json.loads(cleaned)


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


def _extract_shots_list(data: dict) -> list[dict]:
    if not isinstance(data, dict):
        return []
    for cand in (
        data.get("shots"),
        (data.get("story") or {}).get("shots") if isinstance(data.get("story"), dict) else None,
        data.get("scenes"),
    ):
        if isinstance(cand, list) and cand:
            return [item for item in cand if isinstance(item, dict)][:6]
    return []


def normalize_dual_voice_story(data: dict) -> tuple[dict, list[str]]:
    """Expand flat LLM JSON (shots / story.shots / scenes) into full dual-voice StoryReelSpec."""
    raw_shots = _extract_shots_list(data)
    if not raw_shots:
        raise ValueError("LLM JSON missing shots list under shots, story.shots, or scenes")

    title = str(data.get("title") or TOPIC[:48] or "Bengal History").strip()
    slug_id = str(data.get("id") or TOPIC_ID or re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:32] or "bengal-story")
    story_obj = dict(data.get("story")) if isinstance(data.get("story"), dict) else {}

    default_chars = [
        {
            "id": "maya",
            "name": "Ananya",
            "baseX": 325,
            "baseY": 1295,
            "scale": 1.04,
            "facing": 1,
            "skinColor": "#e7b28a",
            "hairColor": "#1e293b",
            "hairStyle": "bun",
            "shirtColor": "#be123c",
            "accentColor": "#f59e0b",
            "pantsColor": "#1e293b",
            "attire": "saree",
            "glasses": False,
        },
        {
            "id": "leo",
            "name": "Arjun",
            "baseX": 755,
            "baseY": 1295,
            "scale": 1.04,
            "facing": -1,
            "skinColor": "#e7b28a",
            "hairColor": "#27272a",
            "hairStyle": "short",
            "shirtColor": "#1e3a8a",
            "accentColor": "#f59e0b",
            "pantsColor": "#334155",
            "attire": "kurta",
            "glasses": True,
        },
    ]

    stage_cycle = [
        STAGE_SET,
        "bengal_river_ghat",
        "colonial_study",
        "parchment_map_table",
        "terracotta_court",
    ]
    unique_stages: list[str] = []
    for st in stage_cycle:
        if st in ALLOWED_STAGE_SETS and st not in unique_stages:
            unique_stages.append(st)

    allowed_cams = {"wide", "left_closeup", "right_closeup", "center_pop", "prop_zoom"}
    allowed_gestures = {"idle", "point", "offer", "shock", "crossed", "facepalm"}
    allowed_moods = {"neutral", "happy", "angry", "sad", "shocked", "smug"}

    vo_lines: list[str] = []
    seen_sets: set[str] = set()
    normalized_shots: list[dict] = []
    sfx_cues: list[dict] = []
    slot_dur = round(float(DURATION) / max(1, len(raw_shots)), 2)

    for i, src in enumerate(raw_shots):
        sh = dict(src)
        sh.setdefault("id", f"s{i + 1}")
        sh["startSec"] = round(float(sh.get("startSec", i * slot_dur)), 2)
        sh["durationSec"] = round(max(1.2, float(sh.get("durationSec", slot_dur))), 2)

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

        cam = str(sh.get("camera") or "").strip()
        if cam not in allowed_cams:
            cam = "wide" if i == 0 else ("left_closeup" if speaker == "ananya" else "right_closeup")
        sh["camera"] = cam
        if cam in ("left_closeup", "right_closeup"):
            sh["focusCharId"] = "maya" if speaker == "ananya" else "leo"

        # Build or normalize character pose/speaking locks from either top-level or nested characters
        top_mood = str(sh.get("mood") or "neutral").strip().lower()
        if top_mood not in allowed_moods:
            top_mood = "neutral"
        top_gesture = str(sh.get("gesture") or ("offer" if speaker == "ananya" else "point")).strip().lower()
        if top_gesture not in allowed_gestures:
            top_gesture = "offer" if speaker == "ananya" else "point"

        chars = sh.get("characters") if isinstance(sh.get("characters"), dict) else {}
        maya_state = dict(chars.get("maya") or {})
        leo_state = dict(chars.get("leo") or {})
        maya_state["speaking"] = speaker == "ananya"
        leo_state["speaking"] = speaker == "arjun"
        maya_state["gesture"] = maya_state.get("gesture") if maya_state.get("gesture") in allowed_gestures else (top_gesture if speaker == "ananya" else "idle")
        leo_state["gesture"] = leo_state.get("gesture") if leo_state.get("gesture") in allowed_gestures else (top_gesture if speaker == "arjun" else "idle")
        maya_state["mood"] = maya_state.get("mood") if maya_state.get("mood") in allowed_moods else (top_mood if speaker == "ananya" else "neutral")
        leo_state["mood"] = leo_state.get("mood") if leo_state.get("mood") in allowed_moods else (top_mood if speaker == "arjun" else "neutral")
        maya_state.setdefault("fx", "none")
        leo_state.setdefault("fx", "none")
        sh["characters"] = {"maya": maya_state, "leo": leo_state}

        raw_bn = str(sh.get("voLineBn") or sh.get("voBn") or sh.get("bengali") or "").strip()
        clean_bn = extract_pure_bengali(raw_bn, max_words=14)
        if len(re.findall(r"[\u0980-\u09FF]", clean_bn)) < 6:
            raise ValueError(f"Shot {i + 1} missing valid Bengali voLineBn")
        sh["voLineBn"] = clean_bn
        vo_lines.append(clean_bn)

        cap_txt = str(sh.get("captionText") or sh.get("caption") or sh.get("english") or "").strip()
        if not cap_txt:
            cap_txt = "Bengal's hidden history unfolds step by step."
        sh["captionText"] = cap_txt

        # Expand compact prop fields with safe-zone coordinates
        prop = sh.get("prop")
        if isinstance(prop, dict):
            kind = str(prop.get("kind") or "scroll").strip()
            prop["kind"] = kind
            if kind == "chart":
                prop.setdefault("fromX", 540)
                prop.setdefault("fromY", 635)
                prop.setdefault("toX", 540)
                prop.setdefault("toY", 635)
                prop.setdefault("scale", 1.0)
            else:
                prop.setdefault("fromX", 545)
                prop.setdefault("fromY", 850)
                prop.setdefault("toX", 560)
                prop.setdefault("toY", 850)
                prop.setdefault("scale", 0.95)
            sfx_tag = "stamp_thud" if kind == "chart" else "page_turn"
        else:
            sfx_tag = "tea_pour" if i == 0 else "soft_whoosh"
        sfx_cues.append({"t": round(max(0.1, sh["startSec"] + 0.1), 2), "tag": sfx_tag})
        normalized_shots.append(sh)

    # Ensure visual variety if LLM gave every shot the exact same stageSet
    if len(seen_sets) <= 1 and len(normalized_shots) >= 3:
        for i, sh in enumerate(normalized_shots):
            sh["stageSet"] = unique_stages[i % len(unique_stages)]

    end_q = str(data.get("endQuestion") or (story_obj.get("endCard") or {}).get("question") or "Would you like Part 2?").strip()
    existing_end = story_obj.get("endCard") if isinstance(story_obj.get("endCard"), dict) else {}
    end_card = {
        "startSec": round(max(float(DURATION) - 2.4, 10.0), 2),
        "question": end_q,
        "subtitle": str(existing_end.get("subtitle") or "Follow for Part 2."),
        "ctaPills": existing_end.get("ctaPills") or ["Like", "Share", "Follow"],
    }

    spec = {
        "id": slug_id,
        "title": title,
        "topic": str(data.get("topic") or "Bengal History"),
        "contentRating": str(data.get("contentRating") or "PG-13"),
        "durationSec": float(DURATION),
        "sceneType": str(data.get("sceneType") or "TICKER_FLASH_CRASH"),
        "story": {
            "stageSet": normalized_shots[0]["stageSet"] or STAGE_SET,
            "characters": story_obj.get("characters") if isinstance(story_obj.get("characters"), list) and story_obj["characters"] else default_chars,
            "shots": normalized_shots,
            "endCard": end_card,
        },
        "captionLines": [
            {"t": sh["startSec"], "dur": sh["durationSec"], "text": sh["captionText"]}
            for sh in normalized_shots
        ],
        "sfxCues": data.get("sfxCues") if isinstance(data.get("sfxCues"), list) and data["sfxCues"] else sfx_cues,
        "actors": data.get("actors") if isinstance(data.get("actors"), list) else [],
    }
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


# 1) Single unified LLM JSON call — compact flat top-level JSON {"title":"...","shots":[...]} (< 1800 chars)
HOOK_DIRECTIONS = {
    "question": "Shot 1 must open with a sharp, everyday mystery question nobody thinks to ask.",
    "contradiction": "Shot 1 must open immediately with an absurd real-life contradiction that makes a scroller pause.",
    "heist": "Shot 1 must open like a true-crime detective whispering about a real daylight heist or bold deception.",
    "shocking_number": "Shot 1 must open immediately with one jaw-dropping real number or comparison before explaining why.",
}

json_sys = (
    "Return ONLY one compact flat JSON object (no markdown, no <think>, no nested 'story' wrapper). "
    "Write a crisp 5-6 shot Bengal history dialogue between Ananya (female) and Arjun (male) "
    "in warm West Bengal cholit bhasha (Half Pant History adda style — everyday words like জানেন তো, কিন্তু, জল). "
    'Keep output compact (<1800 chars): {"title":"Short Title","endQuestion":"Curiosity question?","shots":['
    '{"speaker":"ananya","stageSet":"bengal_river_ghat","camera":"wide","yearBadge":"1700","mood":"neutral","gesture":"offer",'
    '"voLineBn":"একটি ছোট্ট বাংলা বাক্য (সর্বোচ্চ ১৪ শব্দ)?",'
    '"captionText":"Concise English translation of voLineBn.",'
    '"prop":{"kind":"scroll","label":"SHORT TITLE","sublabel":"KEY FACT"}}]}. '
    "RULES:\n"
    f"- Hook ({HOOK_STYLE}): {HOOK_DIRECTIONS.get(HOOK_STYLE, HOOK_DIRECTIONS['question'])}\n"
    "- 5 or 6 shots max; alternate speaker: ananya, arjun, ananya, arjun, ananya.\n"
    "- Vary stageSet across shots: bengal_river_ghat | colonial_study | parchment_map_table | terracotta_court.\n"
    "- Each voLineBn MUST be 1 crisp Bengali sentence (<= 14 words, Bengali script only, NO word counts).\n"
    "- Each captionText MUST translate THAT exact shot's voLineBn.\n"
    "- Use 1 scroll and 1 chart (3 bars, value 1-100); spell historical names accurately (ACHIPUR, RODDA, GOYENDA).\n"
    "- Allowed camera: wide|left_closeup|right_closeup|center_pop|prop_zoom.\n"
    "- Allowed mood: neutral|happy|angry|sad|shocked|smug; gesture: idle|point|offer|shock|crossed|facepalm."
)

result = None
vo_lines: list[str] = []
for attempt in (1, 2, 3):
    try:
        raw = llm_call(json_sys, f"Bengal history topic: {TOPIC}", temp=0.45 if attempt == 1 else 0.35, max_tokens=2200, json_mode=(attempt != 3))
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
