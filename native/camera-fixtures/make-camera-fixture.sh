#!/usr/bin/env bash
# Rework an optical-only test GIF as static or moving Android Emulator camera inputs.
# The source GIF must come from the exact Grabby Go protocol/build under test.
set -euo pipefail
if (( $# != 2 )); then
  echo "Usage: $0 /path/to/reference.gif /path/to/output-dir" >&2
  exit 2
fi
command -v ffmpeg >/dev/null
src=$1
out=$2
mkdir -p "$out"
frame="format=rgb24,scale=480:480:flags=neighbor:force_original_aspect_ratio=decrease,pad=640:480:(ow-iw)/2:(oh-ih)/2:white"
ffmpeg -hide_banner -loglevel error -y -i "$src" -vf "$frame" -frames:v 1 -update 1 "$out/qr-static.png"
ffmpeg -hide_banner -loglevel error -y -stream_loop -1 -i "$src" -vf "$frame,fps=30,format=yuv420p" -t 30 -an -c:v libx264 -preset fast -movflags +faststart "$out/qr-stream.mp4"
