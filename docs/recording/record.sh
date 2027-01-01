#!/usr/bin/env bash
# Records the whole screen (mouse included) while film.js plays the demo. Output: $OUT/raw.mkv and $OUT/marks.json
set -euo pipefail
cd "$(dirname "$0")"; export OUT="${OUT:-$PWD/out}" DISPLAY="${DISPLAY:-:7}"; mkdir -p "$OUT"
ffmpeg -v error -y -f x11grab -framerate 30 -draw_mouse 1 -video_size 1920x1080 -i "$DISPLAY" \
  -c:v libx264 -preset ultrafast -crf 10 -pix_fmt yuv420p "$OUT/raw.mkv" </dev/null & rec=$!
START_MS=$(date +%s%3N) node film.js; kill -INT $rec; wait $rec || true
ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT/raw.mkv"
