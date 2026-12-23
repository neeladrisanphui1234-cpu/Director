import json
import os
import re
import sys
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

TOPIC = os.environ.get("REEL_TOPIC", "").strip()
DURATION = int(os.environ.get("REEL_DURATION", "12") or "12")

if not TOPIC:
    print("ERROR: REEL_TOPIC is empty.", file=sys.stderr)
    sys.exit(1)

PROVIDERS = [
    {
        "name": "inferway-qwen4",
        "key_env": "INFERWAY_API_KEY",
        "url": "https://api.inferway.ai/v1/chat/completions",
        "model": "qwen/qwen4-35b-a3b-uncensored",
    },
    {
        "name": "inferway-qwen38",
        "key_env": "INFERWAY_API_KEY",
        "url": "https://api.inferway.ai/v1/chat/completions",
        "model": "inferway/qwen3.8-27b-uncensored",
    },
    {
        "name": "malibu-glm",
        "key_env": "MALIBU_API_KEY",
        "url": "https://api.malibu.tech/v1/chat/completions",
        "model": "glm-5.3-flash-uncensored",
    },
]

SYSTEM_PROMPT = (
    "You write tight, PG-13, high-retention 2D educational Facebook Reel JSON entries "
    "matching the Director fbReelsQueue.json schema. Return ONLY raw valid JSON (no markdown fences):\n"
    '{"id":"slug-id","title":"How Something Works","topic":"Physics","contentRating":"PG-13",'
    '"durationSec":12,"sceneType":"ASAT_ORBIT_ALIGN",'
    '"captionLines":[{"t":0.0,"dur":3.0,"text":"Short clear fact."}],'
    '"sfxCues":[{"t":0.1,"tag":"radar_ping"}],'
    '"actors":[{"id":"a1","source":"vectorSilhouette","assetKey":"orb_sat",'
    '"xNorm":0.5,"yNorm":0.38,"widthPx":300,"flipX":false,"tint":"#101826",'
    '"rimColor":"rgba(125, 211, 252, 0.85)","driftX":18,"bobAmpPx":8,"label":"LABEL"}]}\n'
    "Allowed sceneType examples: ASAT_ORBIT_ALIGN, SONAR_PING_CONTACT. "
    "Allowed sfxCues tags: radar_ping, sonar_ping, sub_drop, missile_launch, intercept, alarm. "
    "Allowed assetKey examples: orb_sat, orb_asat, ww2_battleship. "
    "Keep captions factual, punchy, clean PG-13, fitting durationSec exactly."
)

USER_PROMPT = f"Create a {DURATION}-second 2D educational Facebook Reel JSON about: {TOPIC}"

def call_provider(p):
    key = os.environ.get(p["key_env"], "").strip()
    if not key:
        return None
    body = json.dumps({
        "model": p["model"],
        "temperature": 0.6,
        "max_tokens": 1200,
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": USER_PROMPT},
        ],
    }).encode("utf-8")
    req = urllib.request.Request(
        p["url"],
        data=body,
        headers={
            "Authorization": f"Bearer {key}",
            "Content-Type": "application/json",
            "User-Agent": "fb-2d-worker/1.0",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=45) as resp:
        data = json.loads(resp.read().decode("utf-8"))
        return data["choices"][0]["message"]["content"]

def extract_json(raw):
    raw = raw.strip()
    if raw.startswith("```"):
        raw = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw, flags=re.IGNORECASE | re.DOTALL).strip()
    s, e = raw.find("{"), raw.rfind("}")
    return json.loads(raw[s:e + 1]) if (s != -1 and e > s) else json.loads(raw)

def main():
    last_err = None
    for p in PROVIDERS:
        if not os.environ.get(p["key_env"], "").strip():
            continue
        try:
            print(f"Trying {p['name']} ({p['model']})...")
            parsed = extract_json(call_provider(p))
            slug = re.sub(r"[^a-z0-9]+", "_", TOPIC.lower()).strip("_")[:48] or "reel"
            ts = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
            out_dir = Path("2d-drafts")
            out_dir.mkdir(parents=True, exist_ok=True)
            out_path = out_dir / f"{ts}_{slug}.json"
            parsed["_meta"] = {"provider": p["name"], "model": p["model"], "topic": TOPIC}
            out_path.write_text(json.dumps(parsed, indent=2) + "\n", encoding="utf-8")
            print(f"SUCCESS -> {out_path}")
            return
        except Exception as e:
            last_err = f"{p['name']}: {e}"
            print(f"FAILED {last_err}", file=sys.stderr)
    print(f"All providers failed. Last error: {last_err}", file=sys.stderr)
    sys.exit(1)

if __name__ == "__main__":
    main()
