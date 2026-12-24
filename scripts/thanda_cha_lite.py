#!/usr/bin/env python3
"""
thanda_cha_lite.py — $0, FFmpeg-only "Johnny Harris Lite" Bengal History Reel Generator.

Generates a 1080x1920, 30fps, ~25-45s documentary Reel with:
  - Flat single-call LLM beat script (Inferway Qwen4 -> Malibu GLM failover)
  - Per-beat dual-voice West Bengal Bengali TTS via edge-tts (Ananya/Tanishaa & Arjun/Bashkar)
  - Free archival visuals from Wikimedia Commons + Pillow dark editorial fallback
  - Smooth alternating Ken Burns zoompan, documentary grade, vignette & grain
  - Crisp Pillow RGBA overlay PNGs (safe-zone editorial badge & dark pill Bengali captions)
  - 2.5s branded end-card + documentary foley (if present) + warm ducked bed mastered to -14 LUFS

Usage:
  python3 scripts/thanda_cha_lite.py
  python3 scripts/thanda_cha_lite.py --topic "The 1914 Rodda Company daylight arms heist in Old Kolkata"
"""
from __future__ import annotations

import argparse
import asyncio
import json
import math
import os
import re
import subprocess
import sys
import tempfile
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

WIDTH = 1080
HEIGHT = 1920
FPS = 30
BEAT_GAP_SEC = 0.18
ENDCARD_SEC = 2.5
MAX_TOTAL_SEC = 58.0

USER_AGENT = "ThandaChaBot/1.0 (https://github.com/thanda-cha; archival-reel-builder)"

DEFAULT_TOPICS = [
    "The hidden story of Achipur gunpowder & Tong Achew in Bengal",
    "The 1914 Rodda Company daylight arms heist in Old Kolkata",
    "Why is a Detective called Goyenda in Bengali and Old Kolkata history",
    "How Dhaka muslin outsold British silk 26-to-1 in 1700",
    "How Salt Lake was pumped out of a malarial Kolkata marsh",
    "Why Indians were banned from United Service Club Kolkata",
    "How 26,500 tons of Howrah Bridge stand without a single nut or bolt",
    "The 1924 Bhawal Sanyasi ash-clad prince courtroom mystery",
    "Why Chandannagar on the Hooghly still carries French heritage",
    "How a tiny Danish press at Serampore printed Bengal's first Bengali paper",
]

FOLEY_FILES = [
    "page_turn.wav",
    "paper_rustle.wav",
    "typewriter_tick.wav",
    "marker_scribble.wav",
]

BENGALI_FONT_CANDIDATES = [
    "/usr/share/fonts/truetype/noto/NotoSansBengali-Bold.ttf",
    "/usr/share/fonts/truetype/noto/NotoSansBengali-SemiBold.ttf",
    "/usr/share/fonts/truetype/noto/NotoSansBengali-Regular.ttf",
    "/usr/share/fonts/opentype/noto/NotoSansBengali-Bold.ttf",
    "/usr/share/fonts/truetype/lohit-bengali/Lohit-Bengali.ttf",
    "/usr/share/fonts/truetype/noto/NotoSerifBengali-Bold.ttf",
    "/usr/share/fonts/opentype/unifont/unifont.otf",
]

LATIN_FONT_CANDIDATES = [
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
]


def pick_default_topic(idx_file: Path = Path("out/.lite_topic_idx")) -> tuple[str, int]:
    if os.environ.get("ROTATE_BY_DAY"):
        day_idx = datetime.now(timezone.utc).timetuple().tm_yday
        idx = (day_idx - 1) % len(DEFAULT_TOPICS)
        return DEFAULT_TOPICS[idx], idx
    idx = 0
    if idx_file.exists():
        try:
            idx = int(idx_file.read_text(encoding="utf-8").strip()) % len(DEFAULT_TOPICS)
        except Exception:
            idx = 0
    return DEFAULT_TOPICS[idx], idx


def build_providers() -> list[dict[str, Any]]:
    providers: list[dict[str, Any]] = []
    if os.environ.get("INFERWAY_API_KEY", "").strip():
        providers.append({
            "name": "inferway-qwen4",
            "url": "https://api.inferway.ai/v1/chat/completions",
            "model": "qwen/qwen4-35b-a3b-uncensored",
            "key": os.environ["INFERWAY_API_KEY"].strip(),
            "timeout": 75,
            "supports_json_mode": True,
            "backoffs": (0, 4, 12, 25),
        })
    if os.environ.get("MALIBU_API_KEY", "").strip():
        providers.append({
            "name": "malibu-glm",
            "url": "https://api.malibu.tech/v1/chat/completions",
            "model": "glm-5.3-flash-uncensored",
            "key": os.environ["MALIBU_API_KEY"].strip(),
            "timeout": 90,
            "supports_json_mode": True,
            "backoffs": (0, 15, 30),
        })
    return providers


def _post_llm(prov: dict[str, Any], system: str, user: str, temp: float, max_tokens: int, json_mode: bool) -> str:
    payload: dict[str, Any] = {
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
            "User-Agent": USER_AGENT,
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=int(prov.get("timeout", 90))) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    msg = data["choices"][0]["message"]
    return (msg.get("content") or msg.get("reasoning_content") or "").strip()


def call_llm_with_failover(
    providers: list[dict[str, Any]],
    system: str,
    user: str,
    temp: float = 0.45,
    max_tokens: int = 2000,
    json_mode: bool = True,
) -> tuple[str, dict[str, Any]]:
    import time

    last_err: Exception | None = None
    for prov in providers:
        backoffs = tuple(prov.get("backoffs") or (0, 4, 12, 25))
        for attempt, wait_s in enumerate(backoffs, start=1):
            if wait_s:
                print(f"RETRY {prov['name']} attempt {attempt} after {wait_s}s...")
                time.sleep(wait_s)
            try:
                out = _post_llm(prov, system, user, temp, max_tokens, json_mode)
                if out:
                    return out, prov
                last_err = RuntimeError(f"{prov['name']} returned empty response")
            except urllib.error.HTTPError as exc:
                last_err = exc
                print(f"WARN {prov['name']} HTTP {exc.code}: {exc.reason}", file=sys.stderr)
                if exc.code == 400 and json_mode and prov.get("supports_json_mode", True):
                    prov["supports_json_mode"] = False
                    try:
                        out = _post_llm(prov, system, user, temp, max_tokens, False)
                        if out:
                            return out, prov
                    except Exception as retry_exc:
                        last_err = retry_exc
                if exc.code in (401, 402, 403, 404):
                    break
            except Exception as exc:
                last_err = exc
                print(f"WARN {prov['name']} error: {exc}", file=sys.stderr)
        print(f"FAILOVER moving past {prov['name']}...", file=sys.stderr)
    raise RuntimeError(f"All LLM providers failed. Last error: {last_err}")


def parse_json_safe(raw: str) -> dict[str, Any]:
    """Strip <think>...</think> blocks & code fences, slice first '{' to last '}', parse JSON."""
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


def sanitize_bengali_vo(raw: str, max_words: int = 14) -> str:
    """Strip English words, markdown, and inline word-count markers like (1) or 51., keeping pure Bengali <= max_words."""
    text = re.sub(r"<think>.*?</think>", "", raw or "", flags=re.I | re.S)
    text = re.sub(r"[`*_#>~]", " ", text)
    # Remove inline word-count markers: আচীপুরের(1), শব্দ51., (12), 51. (preserve Bengali numerals)
    text = re.sub(r"\(\s*[0-9]+\s*\)", " ", text)
    text = re.sub(r"(?<=[\u0980-\u09DF])[0-9]+\.?", " ", text)
    text = re.sub(r"(?<!\S)[0-9]+\.(?!\S)", " ", text)
    # Remove word-count notes & English words/labels
    text = re.sub(r"(?i)\b(?:count|words?|draft|final|note)\s*:?", " ", text)
    text = re.sub(r"[A-Za-z]+", " ", text)
    text = re.sub(r"\s+", " ", text).strip()

    words = [w for w in text.split(" ") if re.search(r"[\u0980-\u09FF]", w) or w in ("।", "?")]
    if not words:
        return ""
    if len(words) > max_words:
        capped = words[:max_words]
        cut_idx = -1
        for i in range(len(capped) - 1, -1, -1):
            if re.search(r"[।?][\"'”’)]*$", capped[i]):
                cut_idx = i
                break
        if cut_idx >= max(4, max_words // 3):
            capped = capped[: cut_idx + 1]
        else:
            capped[-1] = capped[-1].rstrip(",;:-—") + "।"
        words = capped
    return " ".join(words).strip()


def normalize_beat_script(data: dict[str, Any], topic: str) -> dict[str, Any]:
    """Normalize flat LLM JSON into 5-6 validated beats."""
    raw_beats = None
    for key in ("beats", "shots", "scenes"):
        cand = data.get(key)
        if isinstance(cand, list) and cand:
            raw_beats = cand
            break
    if not raw_beats:
        raise ValueError("LLM JSON missing beats list")

    raw_beats = [b for b in raw_beats if isinstance(b, dict)][:6]
    if len(raw_beats) < 4:
        raise ValueError(f"Expected 5-6 beats, got {len(raw_beats)}")

    title = re.sub(r"\s+", " ", str(data.get("title") or topic[:48]).strip())[:64]
    year = re.sub(r"\s+", " ", str(data.get("year") or "BENGAL ARCHIVE").strip())[:24]

    clean_beats: list[dict[str, str]] = []
    for idx, b in enumerate(raw_beats):
        sp_raw = str(b.get("speaker") or "").strip().lower()
        speaker = "ananya" if sp_raw in ("ananya", "maya") else ("arjun" if sp_raw in ("arjun", "leo") else ("ananya" if idx % 2 == 0 else "arjun"))
        raw_vo = str(b.get("vo_bn") or b.get("voLineBn") or b.get("vo") or "")
        vo_bn = sanitize_bengali_vo(raw_vo, max_words=14)
        if len(re.findall(r"[\u0980-\u09FF]", vo_bn)) < 6:
            raise ValueError(f"Beat {idx + 1} has empty/non-Bengali vo_bn")

        raw_cap = str(b.get("caption_bn") or b.get("caption") or vo_bn)
        cap_bn = sanitize_bengali_vo(raw_cap, max_words=16) or vo_bn
        highlight = re.sub(r"\s+", " ", str(b.get("highlight") or year).strip())[:28] or year
        img_query = re.sub(r"[^A-Za-z0-9\s-]", " ", str(b.get("image_query") or b.get("query") or "Kolkata Bengal historical archive"))
        img_query = " ".join(img_query.split()[:6]) or "Kolkata Bengal historical"

        image_file = str(b.get("image_file") or "").strip()

        clean_beats.append({
            "speaker": speaker,
            "vo_bn": vo_bn,
            "caption_bn": cap_bn,
            "highlight": highlight,
            "image_query": img_query,
            "image_file": image_file,
        })

    return {"title": title, "year": year, "beats": clean_beats}


def parse_plain_beat_script(raw: str, topic: str) -> dict[str, Any]:
    """Parse TITLE / YEAR / pipe-separated plain-text beats without any JSON."""
    text = re.sub(r"<think>.*?</think>", "", raw or "", flags=re.I | re.S)
    if "<think>" in text.lower() and "TITLE:" in text.upper():
        idx_title = text.upper().find("TITLE:")
        text = text[idx_title:]
    text = re.sub(r"```[A-Za-z0-9_-]*", "", text)
    text = text.replace("```", "").strip()

    title = re.sub(r"\s+", " ", topic.strip())[:64]
    year = "1800"
    clean_beats: list[dict[str, str]] = []

    for raw_line in text.splitlines():
        line = raw_line.strip()
        if not line:
            continue
        # Strip leading markdown bullets or numbering like "- ", "* ", "1. ", "3) "
        line = re.sub(r"^(?:[-*•]+|\d+[.)])\s*", "", line).strip()
        if not line:
            continue

        m_title = re.match(r"^TITLE\s*:\s*(.+)$", line, flags=re.I)
        if m_title:
            cand_title = re.sub(r"\s+", " ", m_title.group(1).strip().strip('"').strip("'"))[:64]
            if cand_title:
                title = cand_title
            continue

        m_year = re.match(r"^YEAR\s*:\s*(.+)$", line, flags=re.I)
        if m_year:
            raw_year = m_year.group(1).strip().strip('"').strip("'")
            m_digits = re.search(r"\b(1[0-9]{3}|20[0-9]{2})\b", raw_year)
            year = m_digits.group(1) if m_digits else re.sub(r"\s+", " ", raw_year)[:24] or year
            continue

        if "|" not in line:
            continue
        parts = [p.strip() for p in line.split("|")]
        if len(parts) < 3:
            continue

        sp_raw = parts[0].lower()
        if sp_raw in ("ananya", "maya") or "ananya" in sp_raw:
            speaker = "ananya"
        elif sp_raw in ("arjun", "leo") or "arjun" in sp_raw:
            speaker = "arjun"
        else:
            speaker = "ananya" if len(clean_beats) % 2 == 0 else "arjun"

        vo_bn = sanitize_bengali_vo(parts[1], max_words=14)
        if len(re.findall(r"[\u0980-\u09FF]", vo_bn)) < 6:
            continue

        highlight = re.sub(r"\s+", " ", parts[2]).strip()[:28] or year
        raw_query = parts[3] if len(parts) >= 4 else ""
        img_query = re.sub(r"[^A-Za-z0-9\s-]", " ", raw_query)
        img_query = " ".join(img_query.split()[:6]) or "Kolkata Bengal heritage monument"

        clean_beats.append({
            "speaker": speaker,
            "vo_bn": vo_bn,
            "caption_bn": vo_bn,
            "highlight": highlight,
            "image_query": img_query,
        })
        if len(clean_beats) >= 6:
            break

    if len(clean_beats) < 4:
        raise ValueError(f"Expected >= 4 valid pipe-separated beats, got {len(clean_beats)}")

    return {"title": title, "year": year, "beats": clean_beats}


def generate_beat_script(topic: str, providers: list[dict[str, Any]]) -> tuple[dict[str, Any], dict[str, Any]]:
    sys_prompt = (
        "Output ONLY plain text in the exact line format below. Do NOT output JSON, braces, brackets, markdown fences, or <think> tags.\n"
        "Write a crisp 6-beat spoken documentary adda dialogue on Bengal/Old Kolkata history between two curious friends, Ananya and Arjun, "
        "in natural spoken Kolkata chalit Bangla (modern urban Bengali adda — short punchy sentences using everyday connectors like 'আরে', 'ভাবো তো', 'মানে', 'তারপর?').\n"
        "EXACT OUTPUT FORMAT (8 lines):\n"
        "TITLE: <short English title>\n"
        "YEAR: <4-digit year>\n"
        "ananya | <short natural Kolkata chalit Bangla line, max 14 words> | <1 short highlight keyword or year> | <3-5 English words for Wikimedia Commons>\n"
        "arjun | <short natural Kolkata chalit Bangla line, max 14 words> | <1 short highlight keyword or year> | <3-5 English words for Wikimedia Commons>\n"
        "... (6 beat lines total, strictly alternating ananya and arjun)\n\n"
        "STRICT RULES:\n"
        "- Beat lines MUST have 4 parts separated by ' | '.\n"
        "- Spoken lines MUST sound like real Kolkata friends talking, NEVER word-for-word translated English.\n"
        "- BANNED openers/styles: NEVER write 'জানেন তো' or 'আপনারা কি জানেন', NO sadhu-bhasha, NO poetic filler, NO spelling typos, NO English words or bracketed counts in Bengali lines.\n"
        "- Line 1 beat opens with a sharp curiosity hook; beat 6 ends with an intriguing question.\n"
        "- Column 4 Wikimedia query: 3-5 clean English visual keywords for photos, paintings, maps, or monuments (NEVER use 'book', 'scan', 'page', 'archive', or 'pdf')."
    )
    user_prompt = f"Bengal history topic: {topic}"

    last_err: Exception | None = None
    for attempt in (1, 2):
        try:
            raw, used_prov = call_llm_with_failover(
                providers,
                sys_prompt,
                user_prompt,
                temp=0.45 if attempt == 1 else 0.3,
                max_tokens=1200,
                json_mode=False,
            )
            script = parse_plain_beat_script(raw, topic)
            return script, used_prov
        except Exception as exc:
            last_err = exc
            print(f"WARN plain beat script attempt {attempt} failed: {exc}", file=sys.stderr)
    raise RuntimeError(f"Failed to produce valid beat script: {last_err}")


def speaker_to_voice(speaker: str) -> str:
    return "bn-IN-TanishaaNeural" if speaker == "ananya" else "bn-IN-BashkarNeural"


def speaker_to_rate(speaker: str) -> str:
    return "+10%" if speaker == "ananya" else "+6%"


def probe_duration_sec(media_path: Path) -> float:
    out = subprocess.check_output(
        [
            "ffprobe", "-v", "error", "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1", str(media_path),
        ],
        stderr=subprocess.DEVNULL,
        timeout=15,
    ).decode("utf-8").strip()
    val = float(out)
    if not math.isfinite(val) or val <= 0.2:
        raise ValueError(f"Invalid probed duration for {media_path}: {out}")
    return val


def print_ffprobe_summary(media_path: Path) -> dict[str, Any]:
    raw = subprocess.check_output(
        [
            "ffprobe", "-v", "error",
            "-show_entries", "stream=codec_type,codec_name,width,height,r_frame_rate,sample_rate,channels:format=duration",
            "-of", "json", str(media_path),
        ],
        stderr=subprocess.DEVNULL,
        timeout=15,
    ).decode("utf-8")
    info = json.loads(raw)
    streams = info.get("streams") or []
    v_stream = next((s for s in streams if s.get("codec_type") == "video"), {})
    a_stream = next((s for s in streams if s.get("codec_type") == "audio"), {})
    dur = float((info.get("format") or {}).get("duration") or 0.0)
    res = f"{v_stream.get('width', '?')}x{v_stream.get('height', '?')}"
    fps_str = v_stream.get("r_frame_rate", "?")
    audio_desc = (
        f"{a_stream.get('codec_name', 'none')}@{a_stream.get('sample_rate', '?')}Hz/{a_stream.get('channels', '?')}ch"
        if a_stream else "none"
    )
    print(f"FFPROBE resolution={res} fps={fps_str} duration={dur:.2f}s audio={audio_desc}")
    return {"resolution": res, "fps": fps_str, "durationSec": round(dur, 2), "audio": audio_desc}


async def _synth_beat_tts(text: str, voice: str, out_mp3: Path, rate: str = "+8%") -> None:
    import edge_tts

    await asyncio.wait_for(
        edge_tts.Communicate(text=text, voice=voice, rate=rate).save(str(out_mp3)),
        timeout=45,
    )


def synthesize_beats_audio(beats: list[dict[str, str]], work_dir: Path) -> list[tuple[Path, float]]:
    results: list[tuple[Path, float]] = []

    async def _run_all() -> None:
        for idx, b in enumerate(beats):
            mp3 = work_dir / f"beat_{idx}.mp3"
            voice = speaker_to_voice(b["speaker"])
            rate = speaker_to_rate(b["speaker"])
            await _synth_beat_tts(b["vo_bn"], voice, mp3, rate=rate)
            dur = probe_duration_sec(mp3)
            results.append((mp3, dur))

    asyncio.run(_run_all())
    return results


def find_font_path(candidates: list[str], fallback_glob: str, fc_lang: str = "") -> str | None:
    for p in candidates:
        if Path(p).exists():
            return p
    fonts_root = Path("/usr/share/fonts")
    if fonts_root.exists():
        for match in sorted(fonts_root.rglob(fallback_glob)):
            return str(match)
    if fc_lang:
        try:
            out = subprocess.check_output(
                ["fc-list", f":lang={fc_lang}", "file"],
                stderr=subprocess.DEVNULL,
                text=True,
                timeout=5,
            )
            for line in out.splitlines():
                fpath = line.split(":", 1)[0].strip()
                if fpath and Path(fpath).exists():
                    return fpath
        except Exception:
            pass
    return None


def resolve_fonts() -> tuple[str | None, str | None, bool]:
    from PIL import features

    has_raqm = bool(features.check("raqm"))
    bn_font = (
        find_font_path(BENGALI_FONT_CANDIDATES[:-1], "*Bengali*.ttf", fc_lang="bn")
        or find_font_path(BENGALI_FONT_CANDIDATES[:-1], "*Bengali*.otf", fc_lang="bn")
        or find_font_path(BENGALI_FONT_CANDIDATES, "*Bengali*.ttf", fc_lang="bn")
    )
    latin_font = find_font_path(LATIN_FONT_CANDIDATES, "*Sans-Bold*.ttf", fc_lang="en")
    print(f"FONT bengali={bn_font or 'DEFAULT'} latin={latin_font or 'DEFAULT'} raqm={has_raqm}")
    return bn_font, latin_font, has_raqm


def load_pil_font(path: str | None, size: int, has_raqm: bool):
    from PIL import ImageFont

    if path and Path(path).exists():
        try:
            layout = ImageFont.Layout.RAQM if has_raqm else ImageFont.Layout.BASIC
            return ImageFont.truetype(path, size=size, layout_engine=layout)
        except Exception:
            return ImageFont.truetype(path, size=size)
    return ImageFont.load_default()


WIKIMEDIA_EXCLUDED_TERMS = (
    "book",
    "page",
    "scan",
    "djvu",
    "pdf",
    "cover",
    "manuscript",
    "archive",
    "digitization",
    "google",
    "minnesota",
    "document",
    "letter",
    "gazetteer",
)


def is_wikimedia_candidate_acceptable(
    title: str,
    img_url: str,
    orig_url: str,
    mime: str,
    width: int,
    height: int,
    used_urls: set[str],
) -> tuple[bool, str]:
    if not img_url:
        return False, "empty url"
    if img_url in used_urls or (orig_url and orig_url in used_urls) or (title and title in used_urls):
        return False, "duplicate media"
    if mime not in ("image/jpeg", "image/jpg", "image/png") and not re.search(r"\.(?:jpe?g|png)(?:\?|$)", img_url, re.I):
        return False, f"unsupported mime/ext ({mime})"
    haystack = f"{title} {img_url} {orig_url}".lower()
    for term in WIKIMEDIA_EXCLUDED_TERMS:
        if re.search(rf"(?<![a-z]){re.escape(term)}(?![a-z])", haystack):
            return False, f"excluded keyword '{term}'"
    if width and width < 500:
        return False, f"width {width} < 500"
    if width and height:
        aspect = width / max(1, height)
        if aspect < 0.35 or aspect > 2.8:
            return False, f"extreme aspect {aspect:.2f}"
    return True, "ok"


def check_image_luminance_stats(im: Any) -> tuple[bool, float, float]:
    from PIL import ImageStat

    stat = ImageStat.Stat(im.convert("L"))
    mean = float(stat.mean[0])
    stddev = float(stat.stddev[0])
    ok = (45.0 <= mean <= 235.0) and (stddev >= 22.0)
    return ok, mean, stddev


def fetch_wikimedia_image(
    query: str,
    dest_path: Path,
    topic_fallback: str = "",
    used_urls: set[str] | None = None,
) -> str | None:
    """Query Wikimedia Commons API for clean photographic/map/illustration jpg/png and validate visual stats."""
    from io import BytesIO
    from PIL import Image

    if used_urls is None:
        used_urls = set()

    queries = [query]
    if topic_fallback and topic_fallback.lower() != query.lower():
        queries.append(" ".join(topic_fallback.split()[:4]) + " Bengal")
    queries.extend(["Kolkata heritage monument painting", "Bengal Hooghly river historic map"])

    for q in queries:
        params = urllib.parse.urlencode({
            "action": "query",
            "generator": "search",
            "gsrnamespace": "6",
            "gsrsearch": q,
            "gsrlimit": "12",
            "prop": "imageinfo",
            "iiprop": "url|mime|size",
            "iiurlwidth": "1280",
            "format": "json",
        })
        api_url = f"https://commons.wikimedia.org/w/api.php?{params}"
        try:
            req = urllib.request.Request(api_url, headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(req, timeout=15) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            pages = list((data.get("query") or {}).get("pages", {}).values())
            for page in pages:
                title = str(page.get("title") or "")
                info = (page.get("imageinfo") or [{}])[0]
                mime = str(info.get("mime") or "").lower()
                img_url = str(info.get("thumburl") or info.get("url") or "")
                orig_url = str(info.get("url") or "")
                w_meta = int(info.get("thumbwidth") or info.get("width") or 0)
                h_meta = int(info.get("thumbheight") or info.get("height") or 0)

                ok_meta, reason = is_wikimedia_candidate_acceptable(
                    title, img_url, orig_url, mime, w_meta, h_meta, used_urls
                )
                if not ok_meta:
                    continue

                dl_req = urllib.request.Request(img_url, headers={"User-Agent": USER_AGENT})
                with urllib.request.urlopen(dl_req, timeout=20) as dl:
                    blob = dl.read()
                if len(blob) < 4096:
                    continue

                with Image.open(BytesIO(blob)) as im:
                    im.load()
                    src_w, src_h = im.size
                    if src_w < 500:
                        continue
                    aspect = src_w / max(1, src_h)
                    if aspect < 0.35 or aspect > 2.8:
                        continue
                    stats_ok, mean_l, std_l = check_image_luminance_stats(im)
                    if not stats_ok:
                        print(
                            f"SKIP Wikimedia low-quality scan '{title}' (mean={mean_l:.1f}, std={std_l:.1f})",
                            file=sys.stderr,
                        )
                        continue

                dest_path.write_bytes(blob)
                used_urls.add(img_url)
                if orig_url:
                    used_urls.add(orig_url)
                if title:
                    used_urls.add(title)
                return img_url
        except Exception as exc:
            print(f"WARN Wikimedia query '{q}' skipped: {exc}", file=sys.stderr)
    return None


def prepare_beat_background(
    raw_img: Path | None,
    out_png: Path,
    highlight: str,
    latin_font_path: str | None,
    has_raqm: bool,
    bn_font_path: str | None = None,
) -> None:
    """Resize/center-crop archival image to 1080x1920, or render bright warm-slate editorial fallback."""
    from PIL import Image, ImageDraw
    import random

    if raw_img and raw_img.exists():
        try:
            with Image.open(raw_img) as im:
                im = im.convert("RGB")
                src_w, src_h = im.size
                target_ratio = WIDTH / HEIGHT
                src_ratio = src_w / max(1, src_h)
                if src_ratio > target_ratio:
                    new_h = HEIGHT
                    new_w = max(WIDTH, int(round(HEIGHT * src_ratio)))
                else:
                    new_w = WIDTH
                    new_h = max(HEIGHT, int(round(WIDTH / max(0.01, src_ratio))))
                resample = getattr(Image, "Resampling", Image).LANCZOS
                im = im.resize((new_w, new_h), resample)
                left = (new_w - WIDTH) // 2
                top = (new_h - HEIGHT) // 2
                im = im.crop((left, top, left + WIDTH, top + HEIGHT))
                im.save(out_png, "PNG")
                return
        except Exception as exc:
            print(f"WARN Pillow image prep failed ({exc}); using editorial card fallback.", file=sys.stderr)

    # Safe fallback: bright, readable warm-slate editorial card (#364152 -> #27303f) with map grid
    img = Image.new("RGB", (WIDTH, HEIGHT), (43, 52, 68))
    draw = ImageDraw.Draw(img)
    for y in range(HEIGHT):
        t = y / HEIGHT
        r = int(58 * (1 - t) + 39 * t)
        g = int(66 * (1 - t) + 48 * t)
        b = int(82 * (1 - t) + 63 * t)
        draw.line([(0, y), (WIDTH, y)], fill=(r, g, b))

    for gx in range(0, WIDTH, 72):
        draw.line([(gx, 0), (gx, HEIGHT)], fill=(78, 90, 110), width=1)
    for gy in range(0, HEIGHT, 72):
        draw.line([(0, gy), (WIDTH, gy)], fill=(78, 90, 110), width=1)

    # Subtle cartographic lat/lon arcs & compass circle
    draw.arc([(120, 420), (WIDTH - 120, 1280)], start=15, end=165, fill=(148, 132, 98), width=2)
    draw.arc([(180, 480), (WIDTH - 180, 1220)], start=195, end=345, fill=(148, 132, 98), width=2)

    rng = random.Random(hash(highlight) & 0xFFFFFFFF)
    for _ in range(700):
        px = rng.randint(0, WIDTH - 1)
        py = rng.randint(0, HEIGHT - 1)
        c = rng.randint(68, 96)
        img.putpixel((px, py), (c + 4, c + 2, c))

    draw.rounded_rectangle([(64, 410), (WIDTH - 64, 1290)], radius=26, fill=(49, 58, 74), outline=(245, 158, 11), width=4)
    has_bn = bool(re.search(r"[\u0980-\u09FF]", highlight))
    kw_font_path = (bn_font_path or latin_font_path) if has_bn else latin_font_path
    kw_font = load_pil_font(kw_font_path, 74, has_raqm)
    label = highlight if has_bn else highlight.upper()
    bbox = draw.textbbox((0, 0), label, font=kw_font)
    tw = bbox[2] - bbox[0]
    th = bbox[3] - bbox[1]
    draw.text(((WIDTH - tw) // 2, 850 - th // 2), label, fill=(253, 224, 71), font=kw_font)
    img.save(out_png, "PNG")


def wrap_text_lines(draw: Any, text: str, font: Any, max_width: int, max_lines: int = 3) -> list[str]:
    words = text.split()
    lines: list[str] = []
    cur = ""
    for w in words:
        cand = f"{cur} {w}".strip() if cur else w
        bbox = draw.textbbox((0, 0), cand, font=font)
        if (bbox[2] - bbox[0]) <= max_width or not cur:
            cur = cand
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines[:max_lines]


def render_overlay_png(
    out_png: Path,
    year: str,
    speaker: str,
    caption_bn: str,
    bn_font_path: str | None,
    latin_font_path: str | None,
    has_raqm: bool,
) -> None:
    """Render crisp transparent 1080x1920 RGBA PNG overlay (top-left editorial tag + bottom dark pill caption)."""
    from PIL import Image, ImageDraw

    overlay = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    # 1. Top-left amber editorial tag: THANDA CHA • <year> (safe zone x>=44, y>=120)
    tag_text = f"THANDA CHA  •  {year.upper()}"
    tag_font = load_pil_font(latin_font_path, 28, has_raqm)
    tb = draw.textbbox((0, 0), tag_text, font=tag_font)
    tw, th = tb[2] - tb[0], tb[3] - tb[1]
    pad_x, pad_y = 24, 15
    tag_x, tag_y = 48, 128
    tag_w = min(WIDTH - 96, tw + pad_x * 2 + 22)
    tag_h = th + pad_y * 2
    draw.rounded_rectangle(
        [(tag_x, tag_y), (tag_x + tag_w, tag_y + tag_h)],
        radius=14,
        fill=(15, 20, 30, 224),
        outline=(245, 158, 11, 240),
        width=3,
    )
    draw.ellipse([(tag_x + 18, tag_y + tag_h // 2 - 6), (tag_x + 30, tag_y + tag_h // 2 + 6)], fill=(245, 158, 11, 255))
    draw.text((tag_x + 42, tag_y + pad_y - 2), tag_text, fill=(254, 243, 199, 255), font=tag_font)

    # 2. Bottom-center dark pill caption with amber accent border (inside 1400..1580 safe zone)
    cap_font = load_pil_font(bn_font_path or latin_font_path, 40, has_raqm)
    sp_font = load_pil_font(bn_font_path or latin_font_path, 26, has_raqm)
    sp_label = "অনন্যা" if speaker == "ananya" else "অর্জুন"

    max_text_w = 840
    lines = wrap_text_lines(draw, caption_bn, cap_font, max_text_w, max_lines=3)
    line_h = 56
    pill_pad_y = 28
    line_widths = []
    for ln in lines:
        lb = draw.textbbox((0, 0), ln, font=cap_font)
        line_widths.append(lb[2] - lb[0])

    pill_w = min(940, max(440, (max(line_widths) if line_widths else 400) + 84))
    pill_h = len(lines) * line_h + pill_pad_y * 2 + 12
    pill_x = (WIDTH - pill_w) // 2
    pill_bottom = 1574
    pill_y = max(1280, pill_bottom - pill_h)

    draw.rounded_rectangle(
        [(pill_x, pill_y), (pill_x + pill_w, pill_y + pill_h)],
        radius=26,
        fill=(12, 16, 24, 226),
        outline=(245, 158, 11, 235),
        width=3,
    )

    # Small speaker chip sitting cleanly at top edge of caption pill
    sb = draw.textbbox((0, 0), sp_label, font=sp_font)
    sw, sh = sb[2] - sb[0], sb[3] - sb[1]
    chip_w = sw + 34
    chip_h = sh + 16
    chip_x = pill_x + 28
    chip_y = pill_y - chip_h // 2
    chip_fill = (190, 18, 60, 245) if speaker == "ananya" else (30, 58, 138, 245)
    draw.rounded_rectangle([(chip_x, chip_y), (chip_x + chip_w, chip_y + chip_h)], radius=12, fill=chip_fill, outline=(245, 158, 11, 255), width=2)
    draw.text((chip_x + 17, chip_y + 6), sp_label, fill=(255, 251, 235, 255), font=sp_font)

    for idx, ln in enumerate(lines):
        lw = line_widths[idx]
        tx = (WIDTH - lw) // 2
        ty = pill_y + pill_pad_y + 6 + idx * line_h
        draw.text((tx, ty), ln, fill=(248, 250, 252, 255), font=cap_font)

    overlay.save(out_png, "PNG")


def render_endcard_png(
    out_png: Path,
    bn_font_path: str | None,
    latin_font_path: str | None,
    has_raqm: bool,
) -> None:
    from PIL import Image, ImageDraw

    img = Image.new("RGB", (WIDTH, HEIGHT), (16, 21, 32))
    draw = ImageDraw.Draw(img)
    for y in range(HEIGHT):
        t = y / HEIGHT
        draw.line([(0, y), (WIDTH, y)], fill=(int(24 * (1 - t) + 14 * t), int(30 * (1 - t) + 18 * t), int(44 * (1 - t) + 27 * t)))

    draw.rounded_rectangle([(72, 620), (WIDTH - 72, 1160)], radius=28, fill=(23, 30, 44), outline=(245, 158, 11), width=3)

    # Split Latin ("Thanda Cha  •  ") and Bengali ("ঠান্ডা চা") across dedicated fonts so zero tofu boxes appear
    latin_seg = "Thanda Cha  •  "
    bn_seg = "ঠান্ডা চা"
    latin_brand_font = load_pil_font(latin_font_path, 58, has_raqm)
    bn_brand_font = load_pil_font(bn_font_path or latin_font_path, 60, has_raqm)

    lb_lat = draw.textbbox((0, 0), latin_seg, font=latin_brand_font)
    lb_bn = draw.textbbox((0, 0), bn_seg, font=bn_brand_font)
    w_lat = lb_lat[2] - lb_lat[0]
    w_bn = lb_bn[2] - lb_bn[0]
    start_x = (WIDTH - (w_lat + w_bn)) // 2
    base_y = 710

    try:
        asc_lat, _ = latin_brand_font.getmetrics()
        asc_bn, _ = bn_brand_font.getmetrics()
        bn_y_offset = asc_lat - asc_bn
    except Exception:
        bn_y_offset = 0

    draw.text((start_x, base_y), latin_seg, fill=(245, 158, 11), font=latin_brand_font)
    draw.text((start_x + w_lat, base_y + bn_y_offset), bn_seg, fill=(245, 158, 11), font=bn_brand_font)

    draw.line([(260, 815), (WIDTH - 260, 815)], fill=(245, 158, 11), width=3)

    cta_font = load_pil_font(latin_font_path, 46, has_raqm)
    cta_lines = wrap_text_lines(draw, "Which Bengal mystery should we uncover next?", cta_font, 820, max_lines=3)
    for idx, ln in enumerate(cta_lines):
        lb = draw.textbbox((0, 0), ln, font=cta_font)
        draw.text(((WIDTH - (lb[2] - lb[0])) // 2, 875 + idx * 66), ln, fill=(248, 250, 252), font=cta_font)

    img.save(out_png, "PNG")


def run_cmd(cmd: list[str], timeout: int = 180) -> None:
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
    if proc.returncode != 0:
        raise RuntimeError(f"Command failed ({proc.returncode}): {' '.join(cmd[:6])}\n{proc.stderr[-900:]}")


def render_beat_clip(
    bg_png: Path,
    overlay_png: Path,
    out_mp4: Path,
    duration_sec: float,
    zoom_in: bool,
) -> float:
    frames = max(18, int(round(duration_sec * FPS)))
    actual_dur = frames / FPS
    zoom_expr = (
        f"min(1.08,1.0+0.08*on/{frames})"
        if zoom_in
        else f"max(1.0,1.08-0.08*on/{frames})"
    )
    filt = (
        f"[0:v]scale=1620:2880:flags=lanczos,"
        f"zoompan=z='{zoom_expr}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames}:s={WIDTH}x{HEIGHT}:fps={FPS},"
        f"eq=brightness=0.04:contrast=1.06:saturation=0.92,"
        f"vignette=PI/6,noise=alls=4:allf=t,format=rgba[bg];"
        f"[bg][1:v]overlay=0:0:shortest=1,format=yuv420p[v]"
    )
    run_cmd([
        "ffmpeg", "-y",
        "-i", str(bg_png),
        "-framerate", str(FPS), "-loop", "1", "-t", f"{actual_dur:.4f}", "-i", str(overlay_png),
        "-filter_complex", filt,
        "-map", "[v]",
        "-t", f"{actual_dur:.4f}",
        "-r", str(FPS),
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
        str(out_mp4),
    ], timeout=120)
    return actual_dur


def render_endcard_clip(endcard_png: Path, out_mp4: Path) -> float:
    frames = int(round(ENDCARD_SEC * FPS))
    actual_dur = frames / FPS
    run_cmd([
        "ffmpeg", "-y",
        "-framerate", str(FPS), "-loop", "1", "-t", f"{actual_dur:.4f}", "-i", str(endcard_png),
        "-vf", f"fps={FPS},fade=t=in:st=0:d=0.35,format=yuv420p",
        "-t", f"{actual_dur:.4f}",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
        str(out_mp4),
    ], timeout=60)
    return actual_dur


def build_master_reel(
    beat_clips: list[Path],
    endcard_clip: Path,
    beat_audio: list[tuple[Path, float]],
    beat_video_durs: list[float],
    total_video_dur: float,
    out_mp4: Path,
    work_dir: Path,
) -> None:
    # 1) Concatenate video clips losslessly (all same 1080x1920 30fps h264 yuv420p)
    concat_txt = work_dir / "concat.txt"
    all_clips = [*beat_clips, endcard_clip]
    concat_txt.write_text("".join(f"file '{c.resolve()}'\n" for c in all_clips), encoding="utf-8")
    merged_video = work_dir / "merged_video.mp4"
    run_cmd([
        "ffmpeg", "-y",
        "-f", "concat", "-safe", "0", "-i", str(concat_txt),
        "-c", "copy",
        str(merged_video),
    ], timeout=60)

    # 2) Build audio mix: per-beat TTS (padded 0.18s) + optional documentary foley hits + ducked warm bed -> -14 LUFS
    n_beats = len(beat_audio)
    cmd = ["ffmpeg", "-y", "-i", str(merged_video)]
    for mp3, _ in beat_audio:
        cmd.extend(["-i", str(mp3)])

    sfx_dir = Path("public/assets/sfx/documentary_foley")
    avail_sfx = [sfx_dir / name for name in FOLEY_FILES if (sfx_dir / name).exists()]
    sfx_inputs: list[tuple[int, int]] = []  # (ffmpeg_input_idx, delay_ms)

    next_idx = 1 + n_beats
    if avail_sfx:
        cursor_ms = 0
        for b_idx, vd in enumerate(beat_video_durs):
            sfx_path = avail_sfx[b_idx % len(avail_sfx)]
            cmd.extend(["-i", str(sfx_path)])
            sfx_inputs.append((next_idx, cursor_ms))
            next_idx += 1
            cursor_ms += int(round(vd * 1000))

    # Built-in $0 documentary warm room drone (110Hz + 165Hz low-passed @ 360Hz)
    drone_idx_a = next_idx
    drone_idx_b = next_idx + 1
    cmd.extend([
        "-f", "lavfi", "-t", f"{total_video_dur:.3f}", "-i", "sine=frequency=110:sample_rate=48000",
        "-f", "lavfi", "-t", f"{total_video_dur:.3f}", "-i", "sine=frequency=165:sample_rate=48000",
    ])

    filters: list[str] = []
    vo_labels: list[str] = []
    for i in range(n_beats):
        in_i = 1 + i
        filters.append(f"[{in_i}:a]aformat=sample_rates=48000:channel_layouts=stereo,apad=pad_dur={BEAT_GAP_SEC}[vo{i}]")
        vo_labels.append(f"[vo{i}]")
    filters.append(f"{''.join(vo_labels)}concat=n={n_beats}:v=0:a=1,asplit=2[vo_main][vo_sc]")

    filters.append(
        f"[{drone_idx_a}:a][{drone_idx_b}:a]amix=inputs=2:duration=shortest:normalize=0,"
        f"lowpass=f=420,volume=0.025,aformat=sample_rates=48000:channel_layouts=stereo[amb];"
        f"[amb][vo_sc]sidechaincompress=threshold=0.03:ratio=4:attack=30:release=250[amb_ducked]"
    )

    mix_inputs = ["[vo_main]", "[amb_ducked]"]
    for idx_pos, (inp_i, delay_ms) in enumerate(sfx_inputs):
        filters.append(
            f"[{inp_i}:a]aformat=sample_rates=48000:channel_layouts=stereo,"
            f"volume=0.18,adelay={delay_ms}|{delay_ms}[fx{idx_pos}]"
        )
        mix_inputs.append(f"[fx{idx_pos}]")

    filters.append(
        f"{''.join(mix_inputs)}amix=inputs={len(mix_inputs)}:duration=longest:normalize=0,"
        f"loudnorm=I=-14:TP=-1.0:LRA=11,apad[aout]"
    )

    cmd.extend([
        "-filter_complex", ";".join(filters),
        "-map", "0:v", "-map", "[aout]",
        "-c:v", "copy",
        "-c:a", "aac", "-b:a", "128k", "-ar", "48000", "-ac", "2",
        "-shortest",
        "-movflags", "+faststart",
        str(out_mp4),
    ])
    run_cmd(cmd, timeout=180)


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate a Johnny Harris Lite Bengal History Reel (FFmpeg-only).")
    parser.add_argument("--topic", type=str, default="", help="Optional Bengal/Old Kolkata history topic override.")
    parser.add_argument("--script-json", type=str, default="", help="Optional path to curated beat script JSON (skips LLM).")
    parser.add_argument("--assets-dir", type=str, default="", help="Optional directory containing local beat image_file PNGs.")
    args = parser.parse_args()

    script_json_arg = args.script_json.strip()
    assets_dir_arg = args.assets_dir.strip()
    used_default_topic = (not bool(args.topic.strip())) and (not bool(script_json_arg))
    topic_idx = 0

    if script_json_arg:
        script_path = Path(script_json_arg)
        if not script_path.is_file():
            print(f"ERROR: --script-json file not found: {script_path}", file=sys.stderr)
            return 1
        raw_script = json.loads(script_path.read_text(encoding="utf-8"))
        topic = args.topic.strip() or str(raw_script.get("title") or "Curated Bengal History")
        script = normalize_beat_script(raw_script, topic)
        used_prov = {"name": "curated-json", "model": script_path.name}
    else:
        if used_default_topic:
            topic, topic_idx = pick_default_topic()
        else:
            topic = args.topic.strip()
        providers = build_providers()
        if not providers:
            print("ERROR: Set INFERWAY_API_KEY and/or MALIBU_API_KEY in the environment.", file=sys.stderr)
            return 1

    try:
        import PIL  # noqa: F401
        import edge_tts  # noqa: F401
    except ImportError as exc:
        print(f"ERROR: Missing required Python package ({exc}). Install pillow and edge-tts.", file=sys.stderr)
        return 1

    if not script_json_arg:
        print(f"Topic: {topic}")
        script, used_prov = generate_beat_script(topic, providers)
    else:
        print(f"Curated script: {script_json_arg} (topic='{topic}')")

    beats = script["beats"]
    print(f"Script ready ({len(beats)} beats, provider={used_prov['name']}, title='{script['title']}')")

    bn_font, latin_font, has_raqm = resolve_fonts()
    out_dir = Path("out")
    out_dir.mkdir(parents=True, exist_ok=True)
    ts = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    out_mp4 = out_dir / f"thanda_cha_lite_{ts}.mp4"
    out_json = out_dir / f"thanda_cha_lite_{ts}.json"

    with tempfile.TemporaryDirectory(prefix="thanda_cha_lite_") as tmp_str:
        work_dir = Path(tmp_str)

        # 1) Synthesize per-beat dual-voice Bengali TTS & probe exact durations
        beat_audio = synthesize_beats_audio(beats, work_dir)

        # Respect hard <= 60s safety cap (trim trailing beat if needed; normally 25-35s)
        total_audio_with_end = sum(d + BEAT_GAP_SEC for _, d in beat_audio) + ENDCARD_SEC
        while total_audio_with_end > MAX_TOTAL_SEC and len(beat_audio) > 4:
            beats.pop()
            beat_audio.pop()
            total_audio_with_end = sum(d + BEAT_GAP_SEC for _, d in beat_audio) + ENDCARD_SEC

        # 2) Download archival Wikimedia Commons images + render crisp overlays + Ken Burns clips
        beat_clips: list[Path] = []
        beat_video_durs: list[float] = []
        media_sources: list[str | None] = []
        used_urls: set[str] = set()

        for idx, (beat, (_, audio_dur)) in enumerate(zip(beats, beat_audio)):
            raw_img = work_dir / f"raw_{idx}"
            local_asset = (
                Path(assets_dir_arg) / beat["image_file"]
                if assets_dir_arg and beat.get("image_file")
                else None
            )
            if local_asset and local_asset.is_file():
                img_url = f"local://{local_asset}"
                bg_source_path: Path | None = local_asset
            else:
                img_url = fetch_wikimedia_image(
                    beat["image_query"],
                    raw_img,
                    topic_fallback=topic,
                    used_urls=used_urls,
                )
                bg_source_path = raw_img if img_url else None
            media_sources.append(img_url)

            bg_png = work_dir / f"bg_{idx}.png"
            ov_png = work_dir / f"ov_{idx}.png"
            clip_mp4 = work_dir / f"beat_{idx}.mp4"

            prepare_beat_background(
                bg_source_path,
                bg_png,
                beat["highlight"],
                latin_font,
                has_raqm,
                bn_font_path=bn_font,
            )
            render_overlay_png(ov_png, script["year"], beat["speaker"], beat["caption_bn"], bn_font, latin_font, has_raqm)
            actual_v_dur = render_beat_clip(bg_png, ov_png, clip_mp4, audio_dur + BEAT_GAP_SEC, zoom_in=(idx % 2 == 0))

            beat_clips.append(clip_mp4)
            beat_video_durs.append(actual_v_dur)

        # 3) Render 2.5s end-card
        endcard_png = work_dir / "endcard.png"
        endcard_mp4 = work_dir / "endcard.mp4"
        render_endcard_png(endcard_png, bn_font, latin_font, has_raqm)
        end_dur = render_endcard_clip(endcard_png, endcard_mp4)

        total_video_dur = sum(beat_video_durs) + end_dur
        build_master_reel(beat_clips, endcard_mp4, beat_audio, beat_video_durs, total_video_dur, out_mp4, work_dir)

    final_dur = probe_duration_sec(out_mp4)
    ffprobe_summary = print_ffprobe_summary(out_mp4)
    meta = {
        "title": script["title"],
        "year": script["year"],
        "topic": topic,
        "provider": used_prov["name"],
        "model": used_prov["model"],
        "fps": FPS,
        "resolution": f"{WIDTH}x{HEIGHT}",
        "durationSec": round(final_dur, 2),
        "ffprobe": ffprobe_summary,
        "beats": [
            {
                **b,
                "audioDurSec": round(beat_audio[i][1], 3),
                "videoDurSec": round(beat_video_durs[i], 3),
                "wikimediaUrl": media_sources[i],
            }
            for i, b in enumerate(beats)
        ],
        "outputMp4": str(out_mp4),
        "generatedAtUtc": datetime.now(timezone.utc).isoformat(),
    }
    out_json.write_text(json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8")
    if used_default_topic and not os.environ.get("ROTATE_BY_DAY"):
        Path("out/.lite_topic_idx").write_text(str((topic_idx + 1) % len(DEFAULT_TOPICS)), encoding="utf-8")
    print(f"OK wrote {out_mp4} ({meta['durationSec']}s) and {out_json}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
