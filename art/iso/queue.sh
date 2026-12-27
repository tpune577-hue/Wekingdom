#!/usr/bin/env bash
# เรนเดอร์หลายแผนที่ต่อกัน   ./queue.sh tune/field mira/woods ...
cd "$(dirname "${BASH_SOURCE[0]}")"
for m in "$@"; do bv/bin/python make.py "$m" > "work/${m//\//_}.log" 2>&1 && echo "เสร็จ $m" || echo "พัง $m"; done
