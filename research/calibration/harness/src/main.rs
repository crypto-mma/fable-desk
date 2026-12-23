//! Asks the Fable Desk engine for the chance of liquidation by a given step.
//!
//! The engine reports only steps 5, 20 and 60. Called with `paths = 1` it reports the exact step at
//! which that one path was liquidated, so 10,000 seeded calls give the chance at any step.
//!
//! stdin:  steps_per_year,vol,nu,leverage,mm,is_short,is_soxl,funding_apr,step_a,step_b  (one per line)
//! stdout: p_by_step_a,p_by_step_b  (same order). A line that says `skip` answers NaN and keeps the seeds of later rows.
//! `calibration-harness batch` answers the same lines from one normal 10,000-path run each, one seed per row.
//! `calibration-harness check` compares this reading with the engine's normal batch answer, 400,000 paths each.
//! `calibration-harness time`  times normal 10,000-path answers.

use fable_risk_core::{run_monte_carlo, SimulationParams, DEFAULT_PATHS, DEFAULT_SEED};
use std::io::{Read, Write};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::time::Instant;

/// Each row gets its own block of seeds, so sampling error does not lean the same way in every row.
fn liquidation_steps(base: SimulationParams, row: usize, paths: usize) -> impl Iterator<Item = f64> {
    let first = DEFAULT_SEED.wrapping_add((row * paths) as u64);
    (0..paths as u64).filter_map(move |i| {
        run_monte_carlo(SimulationParams { paths: 1, seed: first.wrapping_add(i), ..base })
            .median_days_to_liq
    })
}

fn parse(line: &str) -> (SimulationParams, [f64; 2]) {
    let v: Vec<f64> = line.split(',').map(|x| x.trim().parse().expect("number")).collect();
    let params = SimulationParams {
        steps_per_year: v[0],
        annual_vol: v[1],
        nu: v[2],
        leverage: v[3],
        mm: v[4],
        is_short: v[5] == 1.0,
        is_soxl: v[6] == 1.0,
        funding_apr: v[7],
        include_funding: true,
        paths: DEFAULT_PATHS,
        seed: DEFAULT_SEED,
    };
    (params, [v[8], v[9]])
}

fn predict(line: &str, row: usize) -> [f64; 2] {
    if line == "skip" {
        return [f64::NAN; 2];
    }
    let (params, by) = parse(line);
    let mut hits = [0usize; 2];
    for step in liquidation_steps(params, row, DEFAULT_PATHS) {
        for k in 0..2 {
            hits[k] += (step <= by[k]) as usize;
        }
    }
    hits.map(|h| h as f64 / DEFAULT_PATHS as f64)
}

fn predict_batch(line: &str, row: usize) -> [f64; 2] {
    if line == "skip" {
        return [f64::NAN; 2];
    }
    let (params, by) = parse(line);
    let out = run_monte_carlo(SimulationParams { seed: DEFAULT_SEED.wrapping_add(row as u64), ..params });
    by.map(|step| out.liq_prob_at(step as usize) / 100.0)
}

const SAMPLES: [&str; 6] = [
    "365,0.62,5,5,0.012,0,0,0.1,5,20",
    "365,0.62,5,20,0.012,1,0,0.1,5,20",
    "365,1.10,5,10,0.03,0,0,-0.5,5,20",
    "252,0.43,5,10,0.03,0,0,0.2,5,20",
    "252,0.85,4.5,5,0.03,1,0,0.0,5,20",
    "252,0.45,5,5,0.03,0,1,0.1,5,20",
];

fn main() {
    match std::env::args().nth(1).as_deref() {
        Some("check") => {
            let mut worst: f64 = 0.0;
            const PATHS: usize = 400_000;
            for (row, line) in SAMPLES.into_iter().enumerate() {
                let (params, _) = parse(line);
                let whole = run_monte_carlo(SimulationParams { paths: PATHS, ..params });
                let steps: Vec<f64> = liquidation_steps(params, row, PATHS).collect();
                for (by, p) in [(5.0, whole.liq_prob_5d), (20.0, whole.liq_prob_20d), (60.0, whole.liq_prob_60d)] {
                    let q = 100.0 * steps.iter().filter(|s| **s <= by).count() as f64 / PATHS as f64;
                    let se = (2.0 * p * (100.0 - p) / PATHS as f64).sqrt().max(0.02);
                    worst = worst.max(((q - p) / se).abs());
                    println!("{line} step {by}: engine {p:.2}% single-path {q:.2}% gap {:.1} se", (q - p) / se);
                }
            }
            println!("largest gap {worst:.1} standard errors over 18 comparisons");
            assert!(worst < 4.0, "single-path reading does not match the engine");
        }
        Some("time") => {
            let mut ms: Vec<f64> = (0..200)
                .map(|i| {
                    let (params, _) = parse(SAMPLES[i % SAMPLES.len()]);
                    let t = Instant::now();
                    std::hint::black_box(run_monte_carlo(params));
                    t.elapsed().as_secs_f64() * 1000.0
                })
                .collect();
            ms.sort_by(f64::total_cmp);
            println!("native 10,000 paths x 60 steps: median {:.2} ms, 95th {:.2} ms, n=200", ms[100], ms[190]);
        }
        mode => {
            let answer = if mode == Some("batch") { predict_batch } else { predict };
            let mut text = String::new();
            std::io::stdin().read_to_string(&mut text).expect("stdin");
            let lines: Vec<&str> = text.lines().filter(|l| !l.is_empty()).collect();
            let next = AtomicUsize::new(0);
            let threads = std::env::var("THREADS").ok().and_then(|t| t.parse().ok()).unwrap_or(8);
            // Lets a later call re-ask a slice of rows with the same seeds.
            let first: usize = std::env::var("FIRST_ROW").ok().and_then(|t| t.parse().ok()).unwrap_or(0);
            let mut out = vec![[0.0; 2]; lines.len()];
            let parts: Vec<Vec<(usize, [f64; 2])>> = std::thread::scope(|s| {
                let workers: Vec<_> = (0..threads)
                    .map(|_| {
                        s.spawn(|| {
                            let mut mine = Vec::new();
                            loop {
                                let i = next.fetch_add(1, Ordering::Relaxed);
                                let Some(line) = lines.get(i) else { return mine };
                                mine.push((i, answer(line, first + i)));
                            }
                        })
                    })
                    .collect();
                workers.into_iter().map(|w| w.join().expect("worker")).collect()
            });
            for (i, p) in parts.into_iter().flatten() {
                out[i] = p;
            }
            let mut w = std::io::BufWriter::new(std::io::stdout());
            for p in out {
                writeln!(w, "{:.4},{:.4}", p[0], p[1]).expect("stdout");
            }
        }
    }
}
