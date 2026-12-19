#!/usr/bin/env bash
# Compute & Iron QA-Only Preview Compression + Metrics Helper
# STRICTLY FOR INTERNAL QA INSPECTION (< 5 MB) — NEVER FOR FINAL YOUTUBE UPLOADS.
set -euo pipefail

IN="${1:?Usage: ./qa_preview_helper.sh <master_1080x1920.mp4> [out_dir]}"
OUT_DIR="${2:-./qa_preview_out}"
mkdir -p "$OUT_DIR"

PREVIEW="$OUT_DIR/preview_qa_under5mb.mp4"
SHEET="$OUT_DIR/contact_sheet.jpg"

# 1. Compress to 540x960 @ 30fps capped strictly below 5 MB (~3.2-3.9 MB for 39s)
ffmpeg -y -i "$IN" \
  -vf "scale=540:960:flags=lanczos,fps=30" \
  -c:v libx264 -preset fast -crf 28 -maxrate 680k -bufsize 1360k -pix_fmt yuv420p \
  -c:a aac -b:a 96k -ar 48000 -movflags +faststart \
  "$PREVIEW"

# 2. Extract 1 frame every 2 seconds into a 4x5 contact sheet for fast visual QA
ffmpeg -y -i "$PREVIEW" \
  -vf "fps=0.5,scale=270:480,tile=4x5" \
  -frames:v 1 -q:v 3 "$SHEET"

# 3. Measure integrated loudness & true peak (-14.0 LUFS target, TP <= -1.0 dBTP)
ffmpeg -hide_banner -i "$IN" -af ebur128=peak=true -f null - 2>&1 | tail -n 12

echo "Preview size:"
ls -lh "$PREVIEW"
echo "Contact sheet: $SHEET"
