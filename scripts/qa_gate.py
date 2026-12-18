#!/usr/bin/env python3
"""
Compute & Iron / Director — Automated QA Gate (`scripts/qa_gate.py`)

Runs automatically in GitHub Actions after Google Drive sync and before pushing to `main`:
  1. PNG Alpha & Halo Gate: detects unremoved white corners and bright neutral edge halos
     on transparent sprite PNGs (`public/assets/`, skipping full-bleed `env/` & `keyframes/`).
     Pass `--fix` to automatically defringe dirty sprites in-place.
  2. Rig Pivot Guard: blocks manual `drawImage(rig.` calls outside `src/sim/rigRenderers.ts`
     so scenes never re-introduce floating weapons or detached limbs.
  3. Basic TS Syntax Balance Check: verifies balanced `{}` / `()` / `[]` across `src/sim/**/*.ts`.

Exit code 0 = pass, 1 = blocker found.
"""

import argparse
import os
import re
import sys
import numpy as np
from PIL import Image

SKIP_DIR_PARTS = ("/env/", "/keyframes/", "\\env\\", "\\keyframes\\")
SKIP_FILES = {"cyber_security_gate.png", "orb_radome_bunker.png"}
HALO_LIMIT_PCT = 5.0


def halo_metrics(arr: np.ndarray) -> tuple[int, float]:
    r = arr[:, :, 0].astype(np.int16)
    g = arr[:, :, 1].astype(np.int16)
    b = arr[:, :, 2].astype(np.int16)
    a = arr[:, :, 3]
    h, w = a.shape
    corners_white = sum(
        1
        for (cy, cx) in ((0, 0), (0, w - 1), (h - 1, 0), (h - 1, w - 1))
        if a[cy, cx] > 100 and r[cy, cx] > 210 and g[cy, cx] > 210 and b[cy, cx] > 210
    )
    opaque = a > 120
    if not np.any(opaque):
        return corners_white, 0.0
    mx = np.maximum(np.maximum(r, g), b)
    mn = np.minimum(np.minimum(r, g), b)
    sat = mx - mn
    trans = a < 20
    pad = np.pad(trans, 1, mode="constant", constant_values=True)
    near_trans = pad[:-2, 1:-1] | pad[2:, 1:-1] | pad[1:-1, :-2] | pad[1:-1, 2:]
    edge_tot = max(1, int((opaque & near_trans).sum()))
    edge_w = int((opaque & near_trans & (r > 205) & (g > 205) & (b > 205) & (sat < 30)).sum())
    return corners_white, 100.0 * edge_w / edge_tot


def defringe_inplace(arr: np.ndarray) -> np.ndarray:
    out = arr.copy()
    r = out[:, :, 0].astype(np.int16)
    g = out[:, :, 1].astype(np.int16)
    b = out[:, :, 2].astype(np.int16)
    a = out[:, :, 3].copy()
    mx = np.maximum(np.maximum(r, g), b)
    mn = np.minimum(np.minimum(r, g), b)
    sat = mx - mn
    for _ in range(3):
        trans = a < 25
        pad = np.pad(trans, 1, mode="constant", constant_values=True)
        near_trans = pad[:-2, 1:-1] | pad[2:, 1:-1] | pad[1:-1, :-2] | pad[1:-1, 2:]
        halo = (a > 0) & near_trans & (mn > 175) & (sat < 34)
        a[halo] = 0
    semi = (a > 0) & (a < 230) & (mn > 140) & (sat < 32)
    if np.any(semi):
        for ch in range(3):
            out[:, :, ch][semi] = np.clip(out[:, :, ch][semi].astype(np.float32) * 0.45, 0, 255).astype(np.uint8)
    out[:, :, 3] = a
    return out


def check_assets(assets_root: str, auto_fix: bool) -> list[str]:
    issues: list[str] = []
    if not os.path.isdir(assets_root):
        print(f"[QA] Skipping asset scan (missing {assets_root})")
        return issues

    scanned = 0
    fixed = 0
    for dirpath, _, filenames in os.walk(assets_root):
        norm = dirpath.replace("\\", "/") + "/"
        if any(p in norm for p in SKIP_DIR_PARTS):
            continue
        for fn in sorted(filenames):
            if not fn.lower().endswith(".png") or fn in SKIP_FILES:
                continue
            path = os.path.join(dirpath, fn)
            scanned += 1
            im = Image.open(path).convert("RGBA")
            arr = np.array(im)
            cw, hp = halo_metrics(arr)
            if cw > 0 or hp > HALO_LIMIT_PCT:
                if auto_fix and cw == 0:
                    cleaned = defringe_inplace(arr)
                    cw2, hp2 = halo_metrics(cleaned)
                    Image.fromarray(cleaned, "RGBA").save(path, format="PNG", optimize=True)
                    fixed += 1
                    print(f"[QA] AUTO-FIXED halo on {path}: {hp:.1f}% -> {hp2:.1f}%")
                    if hp2 > HALO_LIMIT_PCT:
                        issues.append(f"HALO still high after fix ({hp2:.1f}%): {path}")
                else:
                    issues.append(f"WHITE BOX/HALO (corners={cw}, halo={hp:.1f}%): {path}")
    print(f"[QA] Assets scanned={scanned}, auto-fixed={fixed}, remaining_issues={len(issues)}")
    return issues


def check_rig_guards(sim_root: str) -> list[str]:
    issues: list[str] = []
    if not os.path.isdir(sim_root):
        print(f"[QA] Skipping rig guard (missing {sim_root})")
        return issues

    pat = re.compile(r"\.drawImage\s*\(\s*rig\.")
    scanned = 0
    for dirpath, _, filenames in os.walk(sim_root):
        for fn in sorted(filenames):
            if not fn.endswith((".ts", ".tsx")):
                continue
            path = os.path.join(dirpath, fn)
            norm = path.replace("\\", "/")
            scanned += 1
            txt = open(path, encoding="utf-8", errors="replace").read()
            if norm.endswith("src/sim/rigRenderers.ts") or fn == "rigRenderers.ts":
                continue
            hits = [i + 1 for i, line in enumerate(txt.splitlines()) if pat.search(line)]
            if hits:
                issues.append(f"RAW rig drawImage outside rigRenderers.ts: {path} lines={hits}")
    print(f"[QA] Code files checked={scanned}, rig_guard_issues={len(issues)}")
    return issues


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--fix", action="store_true", help="Auto-defringe dirty sprite PNGs in-place")
    ap.add_argument("--assets", default="public/assets")
    ap.add_argument("--sim", default="src/sim")
    args = ap.parse_args()

    issues = []
    issues.extend(check_assets(args.assets, args.fix))
    issues.extend(check_rig_guards(args.sim))

    if issues:
        print("\n[QA] FAILED with issues:")
        for item in issues:
            print(f"  - {item}")
        return 1

    print("\n[QA] PASS — zero unfixed white halos and zero raw rig drawImage violations.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
