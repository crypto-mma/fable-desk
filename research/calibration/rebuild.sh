#!/bin/sh
# Rebuilds REPORT.md, DETAILS.md, chart.png and data/results.json offline from saved data (about 20 seconds).
# Needs Rust and Python with numpy, pandas, scipy, matplotlib. First time on a new machine: cargo fetch in harness/.
# rebuild.sh --engine asks the engine for every prediction again (about an hour of CPU).
set -e
cd "$(dirname "$0")"
cargo build --release --offline --quiet --manifest-path harness/Cargo.toml
if [ "$1" = "--engine" ]; then
  python3 predict.py
  python3 predict.py --fix stocks
  python3 predict.py --fix crypto
  python3 long_holds.py predict
fi
./harness/target/release/calibration-harness check | tail -1
python3 predict.py --verify
python3 report.py
