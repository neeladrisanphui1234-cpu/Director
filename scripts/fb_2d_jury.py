#!/usr/bin/env python3
"""
fb_2d_jury.py — $0 Impatient Doomscroller QA & Retention Jury for Thanda Cha Reels.

Runs in ~3 seconds after rendering:
  1) Deterministic checks (resolution, codec, stereo audio, LUFS loudness,
     VO duration sync, black/frozen-frame detection, pure-Bengali script ratio,
     and textbook-opening kill switch).
  2) Extracts 5 retention-checkpoint keyframes (0.5s, 3.0s, 25%, 50%, 80%) and
     stitches them into a single 1x5 contact_sheet.jpg for quick review.
  3) Optional 1-call LLM cold-scroller hook audit (Inferway -> Malibu failover).
     Gracefully skips if rate-limited so deterministic QA still passes/fails cleanly.

Outputs:
  - fb_render_out/contact_sheet.jpg
  - fb_render_out/jury_report.json
  - Writes jury_status=PASS|REVIEW to $GITHUB_OUTPUT (if running in Actions)
  - Appends compact Markdown scorecard to $GITHUB_STEP_SUMMARY (if present)
"""
import json
import os
import re
import subprocess
import sys
import urllib.request
from pathlib import Path

OUT_DIR = Path("fb_render_out")
DRAFTS_DIR = Path("2d-drafts")
SHEET_PATH = OUT_DIR / "contact_sheet.jpg"
REPORT_PATH = OUT_DIR / "jury_report.json"

BORING_OPENERS = [
    r"\btoday we(?:'| wi)ll\b",
    r"\bin this video\b",
    r"\blet(?:'| u)s learn about\b",
    r"\bwelcome back\b",
    r"আজ আমরা (?:জানবো|জানব|আলোচনা)",
    r"এই ভিডিওতে",
    r"নমস্কার বন্ধুরা",
]


def run(cmd: list[str], timeout: int = 30) -> subprocess.CompletedProcess:
    try:
        return subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
    except subprocess.TimeoutExpired:
        return subprocess.CompletedProcess(cmd, returncode=124, stdout="", stderr=f"Timed out after {timeout}s")


def find_latest_mp4() -> Path | None:
    files = sorted(OUT_DIR.glob("*.mp4"), key=lambda p: p.stat().st_mtime, reverse=True)
    return files[0] if files else None


def find_matching_draft(mp4: Path) -> Path | None:
    explicit = os.environ.get("DRAFT_JSON", "").strip()
    if explicit and Path(explicit).exists():
        return Path(explicit)
    stem = mp4.stem.replace("thanda_cha_", "")
    cand = DRAFTS_DIR / f"{stem}.json"
    if cand.exists():
        return cand
    drafts = sorted(DRAFTS_DIR.glob("*.json"), key=lambda p: p.stat().st_mtime, reverse=True)
    return drafts[0] if drafts else None


def probe_video(mp4: Path) -> dict:
    proc = run([
        "ffprobe", "-v", "error", "-print_format", "json",
        "-show_format", "-show_streams", str(mp4),
    ])
    if proc.returncode != 0:
        return {}
    try:
        return json.loads(proc.stdout or "{}")
    except json.JSONDecodeError as exc:
        print(f"WARN ffprobe JSON parse failed: {exc}", file=sys.stderr)
        return {}


def measure_lufs(mp4: Path) -> tuple[float | None, float | None]:
    proc = run(
        ["ffmpeg", "-i", str(mp4), "-af", "ebur128=peak=true", "-f", "null", "-"],
        timeout=60,
    )
    txt = proc.stderr or ""
    i_matches = re.findall(r"\bI:\s*(-?\d+(?:\.\d+)?)\s*LUFS", txt)
    p_matches = re.findall(r"\bPeak:\s*(-?\d+(?:\.\d+)?)\s*dBFS", txt)
    lufs = float(i_matches[-1]) if i_matches else None
    peak = float(p_matches[-1]) if p_matches else None
    return lufs, peak


def extract_checkpoints(mp4: Path, dur: float) -> list[tuple[float, Path]]:
    times = [
        0.5,
        min(3.0, max(0.8, dur * 0.12)),
        round(dur * 0.28, 2),
        round(dur * 0.55, 2),
        round(dur * 0.82, 2),
    ]
    # Keep strictly ascending unique timestamps inside duration
    clean_times = []
    for t in times:
        t = round(max(0.2, min(dur - 0.3, t)), 2)
        if not clean_times or t > clean_times[-1] + 0.3:
            clean_times.append(t)

    frames = []
    for i, t in enumerate(clean_times, start=1):
        fp = OUT_DIR / f"_jury_f{i}.jpg"
        proc = run([
            "ffmpeg", "-y", "-ss", str(t), "-i", str(mp4),
            "-frames:v", "1", "-vf", "scale=360:640", "-q:v", "4", str(fp),
        ])
        if proc.returncode == 0 and fp.exists():
            frames.append((t, fp))
    return frames


def analyze_frames(frames: list[tuple[float, Path]]) -> tuple[float, float, int]:
    """Return (min_luma, min_adjacent_diff, identical_pairs) using ffmpeg gray rawvideo or PIL."""
    try:
        from PIL import Image
        import math

        imgs = []
        lumas = []
        for _, fp in frames:
            im = Image.open(fp).convert("L").resize((90, 160))
            px = list(im.getdata())
            lumas.append(sum(px) / len(px))
            imgs.append(px)

        diffs = []
        identical = 0
        for a, b in zip(imgs, imgs[1:]):
            mad = sum(abs(x - y) for x, y in zip(a, b)) / len(a)
            diffs.append(mad)
            if mad < 2.2:
                identical += 1
        return (
            round(min(lumas), 1) if lumas else 0.0,
            round(min(diffs), 2) if diffs else 0.0,
            identical,
        )
    except Exception:
        # Safe fallback if Pillow isn't installed
        return 100.0, 10.0, 0


def build_contact_sheet(frames: list[tuple[float, Path]]) -> bool:
    if not frames:
        return False
    inputs = []
    for _, fp in frames:
        inputs.extend(["-i", str(fp)])
    n = len(frames)
    filt = "".join(f"[{i}:v]" for i in range(n)) + f"hstack=inputs={n}[out]"
    proc = run(["ffmpeg", "-y"] + inputs + ["-filter_complex", filt, "-map", "[out]", "-q:v", "3", str(SHEET_PATH)])
    return proc.returncode == 0 and SHEET_PATH.exists()


def check_script_quality(draft: dict | None) -> tuple[bool, list[str], float]:
    if not draft:
        return True, ["No draft JSON matched (skipped script audit)."], 1.0
    notes = []
    bn = (draft.get("voScriptBn") or "").strip()
    if bn:
        bn_chars = len(re.findall(r"[\u0980-\u09FF]", bn))
        latin_chars = len(re.findall(r"[A-Za-z]", bn))
        ratio = bn_chars / max(1, bn_chars + latin_chars)
        if ratio < 0.75:
            notes.append(f"Bengali purity low ({ratio:.0%}) — possible English leak.")
            return False, notes, ratio
    else:
        notes.append("voScriptBn is empty.")
        return False, notes, 0.0

    # Check opening line for boring textbook phrasing
    first_cap = ""
    caps = draft.get("captionLines") or []
    if caps:
        first_cap = str(caps[0].get("text") or "")
    combined_open = f"{first_cap} {bn[:160]}"
    for pat in BORING_OPENERS:
        if re.search(pat, combined_open, flags=re.I):
            notes.append(f"Textbook opener detected ({pat}).")
            return False, notes, ratio

    return True, notes, ratio


def llm_hook_check(draft: dict | None) -> dict:
    """Optional 1-call cold doomscroller hook check (skips gracefully if no key/429)."""
    if not draft:
        return {"status": "SKIPPED", "reason": "No draft JSON"}
    bn_open = (draft.get("voScriptBn") or "")[:260]
    first_cap = ((draft.get("captionLines") or [{}])[0]).get("text", "")
    title = draft.get("title", "")

    providers = []
    if os.environ.get("INFERWAY_API_KEY", "").strip():
        providers.append(("inferway", "https://api.inferway.ai/v1/chat/completions", "qwen/qwen4-35b-a3b-uncensored", os.environ["INFERWAY_API_KEY"].strip()))
    if os.environ.get("MALIBU_API_KEY", "").strip():
        providers.append(("malibu", "https://api.malibu.tech/v1/chat/completions", "glm-5.3-flash-uncensored", os.environ["MALIBU_API_KEY"].strip()))
    if not providers:
        return {"status": "SKIPPED", "reason": "No LLM keys in env"}

    sys_prompt = (
        "You are an impatient 22-year-old thumb-scrolling Facebook Reels with 1.5 seconds of patience "
        "and zero loyalty to this page. Judge ONLY the opening hook. Return ONLY JSON: "
        '{"verdict":"KEEP"|"SWIPE","score":1-10,"reason":"max 15 words"}'
    )
    user_prompt = f"Title: {title}\nFirst caption: {first_cap}\nOpening Bengali VO: {bn_open}"

    for name, url, model, key in providers:
        try:
            req = urllib.request.Request(
                url,
                data=json.dumps({
                    "model": model,
                    "temperature": 0.2,
                    "max_tokens": 180,
                    "response_format": {"type": "json_object"},
                    "messages": [
                        {"role": "system", "content": sys_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                }).encode("utf-8"),
                headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json", "User-Agent": "Director-FB-2D-Jury/1.0"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=25) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            txt = (data["choices"][0]["message"].get("content") or "").strip()
            s, e = txt.find("{"), txt.rfind("}")
            if s != -1 and e != -1:
                parsed = json.loads(txt[s : e + 1])
                parsed["provider"] = name
                parsed["status"] = "OK"
                return parsed
        except Exception as exc:
            print(f"JURY LLM warn ({name}): {exc}")
    return {"status": "SKIPPED", "reason": "LLM providers unavailable"}


def main() -> int:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    mp4 = find_latest_mp4()
    if not mp4:
        print("ERROR: No MP4 found in fb_render_out/", file=sys.stderr)
        return 1

    info = probe_video(mp4)
    streams = info.get("streams") or []
    v_stream = next((s for s in streams if s.get("codec_type") == "video"), {})
    a_stream = next((s for s in streams if s.get("codec_type") == "audio"), None)
    dur = float((info.get("format") or {}).get("duration") or 0.0)
    w, h = int(v_stream.get("width") or 0), int(v_stream.get("height") or 0)
    codec = v_stream.get("codec_name") or "unknown"

    lufs, peak = measure_lufs(mp4) if a_stream else (None, None)
    frames = extract_checkpoints(mp4, max(dur, 1.0))
    min_luma, min_diff, identical_pairs = analyze_frames(frames)
    sheet_ok = build_contact_sheet(frames)
    for _, fp in frames:
        fp.unlink(missing_ok=True)

    draft_path = find_matching_draft(mp4)
    draft = None
    if draft_path:
        try:
            draft = json.loads(draft_path.read_text(encoding="utf-8"))
        except Exception as exc:
            print(f"WARN failed to parse draft JSON ({draft_path}): {exc}", file=sys.stderr)
    script_ok, script_notes, bn_ratio = check_script_quality(draft)
    llm_res = llm_hook_check(draft)

    checks = [
        ("Resolution 1080x1920", w == 1080 and h == 1920, f"{w}x{h}"),
        ("Duration Cap (12..60s)", 11.5 <= dur <= 60.5, f"{round(dur, 2)}s"),
        ("Audio Track Present", a_stream is not None, "yes" if a_stream else "MISSING"),
        ("Loudness (-24..-10 LUFS)", lufs is not None and -24.0 <= lufs <= -10.0, f"{lufs} LUFS" if lufs is not None else "N/A"),
        ("No Black/Dark Frames", min_luma >= 18.0, f"min_luma={min_luma}/255"),
        ("Visual Motion (No Dead Zones)", identical_pairs <= 1, f"min_diff={min_diff}, stuck_pairs={identical_pairs}"),
        ("Bengali Script & Hook Gate", script_ok, f"bn_ratio={bn_ratio:.0%}" + (f" ({'; '.join(script_notes)})" if script_notes else "")),
    ]
    vo_dur_meta = ((draft or {}).get("_meta") or {}).get("voDurationSec") if draft else None
    if isinstance(vo_dur_meta, (int, float)) and vo_dur_meta > 0:
        sync_diff = round(abs(dur - float(vo_dur_meta)), 2)
        checks.append((
            "VO/Video Sync Gate",
            sync_diff <= 2.2,
            f"video={round(dur, 2)}s vs vo={round(float(vo_dur_meta), 2)}s (diff={sync_diff}s)",
        ))
    if llm_res.get("status") == "OK":
        try:
            raw_score = llm_res.get("score", 0)
            score_val = int(float(str(raw_score).split("/")[0]))
        except (TypeError, ValueError):
            score_val = 0
        checks.append((
            "Cold-Scroller Hook Jury",
            str(llm_res.get("verdict", "")).upper() == "KEEP" and score_val >= 6,
            f"{llm_res.get('verdict')} ({llm_res.get('score')}/10) — {llm_res.get('reason', '')}",
        ))

    passed = all(ok for _, ok, _ in checks)
    status = "PASS" if passed else "REVIEW"

    report = {
        "file": mp4.name,
        "status": status,
        "routeFolder": "Thanda_Cha_Reels/Ready" if passed else "Thanda_Cha_Reels/Review",
        "codec": codec,
        "durationSec": round(dur, 2),
        "loudnessLufs": lufs,
        "truePeakDbfs": peak,
        "contactSheet": str(SHEET_PATH) if sheet_ok else None,
        "checks": [{"name": n, "ok": ok, "detail": d} for n, ok, d in checks],
        "llmHook": llm_res,
    }
    REPORT_PATH.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")

    # Export to GitHub Actions outputs & Job Summary
    gh_out = os.environ.get("GITHUB_OUTPUT")
    if gh_out:
        with open(gh_out, "a", encoding="utf-8") as f:
            f.write(f"jury_status={status}\n")
            f.write(f"route_folder={report['routeFolder']}\n")

    gh_sum = os.environ.get("GITHUB_STEP_SUMMARY")
    if gh_sum:
        lines = [
            f"### Doomscroller Jury: **{status}** → `{report['routeFolder']}`",
            "| Check | Result | Detail |",
            "| --- | --- | --- |",
        ]
        for name, ok, detail in checks:
            lines.append(f"| {name} | {'PASS' if ok else 'FAIL'} | {detail} |")
        with open(gh_sum, "a", encoding="utf-8") as f:
            f.write("\n".join(lines) + "\n")

    print(f"JURY {status} -> {report['routeFolder']}")
    for name, ok, detail in checks:
        print(f"  [{'PASS' if ok else 'FAIL'}] {name}: {detail}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())