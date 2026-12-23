use wasm_bindgen::prelude::*;

pub const DEFAULT_SEED: u64 = 0xFAB1E520_20261218;
pub const DEFAULT_PATHS: usize = 10_000;
pub const HORIZON_STEPS: usize = 60;
pub const MIN_FUNDING_APR: f64 = -2.0;
pub const MAX_FUNDING_APR: f64 = 2.0;

#[derive(Clone, Debug)]
struct Xoshiro256PlusPlus {
    s: [u64; 4],
    spare_normal: Option<f64>,
}

impl Xoshiro256PlusPlus {
    #[inline(always)]
    fn from_seed(seed: u64) -> Self {
        let mut z = seed;
        let mut splitmix64 = || {
            z = z.wrapping_add(0x9E37_79B9_7F4A_7C15);
            let mut x = z;
            x = (x ^ (x >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
            x = (x ^ (x >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
            x ^ (x >> 31)
        };
        Self {
            s: [splitmix64(), splitmix64(), splitmix64(), splitmix64()],
            spare_normal: None,
        }
    }

    #[inline(always)]
    fn next_u64(&mut self) -> u64 {
        let result = self.s[0]
            .wrapping_add(self.s[3])
            .rotate_left(23)
            .wrapping_add(self.s[0]);
        let t = self.s[1] << 17;

        self.s[2] ^= self.s[0];
        self.s[3] ^= self.s[1];
        self.s[1] ^= self.s[2];
        self.s[0] ^= self.s[3];
        self.s[2] ^= t;
        self.s[3] = self.s[3].rotate_left(45);

        result
    }

    /// Uniform f64 strictly inside (0, 1).
    #[inline(always)]
    fn next_open01(&mut self) -> f64 {
        const SCALE: f64 = 1.0 / ((1u64 << 53) as f64);
        (((self.next_u64() >> 11) as f64) + 0.5) * SCALE
    }

    /// Standard Normal N(0, 1) via Box-Muller transform.
    #[inline(always)]
    fn next_normal(&mut self) -> f64 {
        if let Some(spare) = self.spare_normal.take() {
            return spare;
        }
        let u1 = self.next_open01();
        let u2 = self.next_open01();
        let radius = (-2.0 * u1.ln()).sqrt();
        let theta = core::f64::consts::TAU * u2;
        let (sin_t, cos_t) = theta.sin_cos();
        self.spare_normal = Some(radius * sin_t);
        radius * cos_t
    }

    /// Gamma(alpha, 1.0) via Marsaglia-Tsang method with precomputed (d, c) for alpha >= 1.
    #[inline(always)]
    fn next_gamma_ge1(&mut self, d: f64, c: f64) -> f64 {
        loop {
            let x = self.next_normal();
            let v_base = 1.0 + c * x;
            if v_base <= 0.0 {
                continue;
            }
            let v = v_base * v_base * v_base;
            let u = self.next_open01();
            let x2 = x * x;
            if u < 1.0 - 0.0331 * (x2 * x2) {
                return d * v;
            }
            if u.ln() < 0.5 * x2 + d * (1.0 - v + v.ln()) {
                return d * v;
            }
        }
    }

    /// Standardized Student-t(nu) with unit variance: z_t = t_nu * sqrt((nu - 2) / nu).
    #[inline(always)]
    fn next_student_t_unit(
        &mut self,
        gamma_d: f64,
        gamma_c: f64,
        two_over_nu: f64,
        unit_scale: f64,
    ) -> f64 {
        let z = self.next_normal();
        let gamma_val = self.next_gamma_ge1(gamma_d, gamma_c);
        let t_nu = z / (gamma_val * two_over_nu).sqrt();
        t_nu * unit_scale
    }
}

#[derive(Clone, Copy, Debug)]
pub struct SimulationParams {
    pub steps_per_year: f64,
    pub annual_vol: f64,
    pub nu: f64,
    pub leverage: f64,
    pub mm: f64,
    pub is_short: bool,
    pub is_soxl: bool,
    pub funding_apr: f64,
    pub include_funding: bool,
    pub paths: usize,
    pub seed: u64,
}

#[wasm_bindgen]
#[derive(Clone, Debug, PartialEq)]
pub struct SimulationOutput {
    pub liq_prob_5d: f64,
    pub liq_prob_20d: f64,
    pub liq_prob_60d: f64,
    pub median_return_pct: f64,
    pub p05_return_pct: f64,
    pub p01_return_pct: f64,
    pub cvar_95_pct: f64,
    pub p95_max_dd_pct: f64,
    pub p99_max_dd_pct: f64,
    pub median_days_to_liq: Option<f64>,
    pub elapsed_ms: f64,
    pub seed: u64,
    /// Percent of paths liquidated by the end of step 1, 2, ... HORIZON_STEPS.
    #[wasm_bindgen(skip)]
    pub liq_prob_by_step: [f64; HORIZON_STEPS],
}

#[wasm_bindgen]
impl SimulationOutput {
    /// Percent of paths liquidated by the end of `step`. NaN outside 1..=HORIZON_STEPS.
    pub fn liq_prob_at(&self, step: usize) -> f64 {
        match step {
            1..=HORIZON_STEPS => self.liq_prob_by_step[step - 1],
            _ => f64::NAN,
        }
    }
}

#[inline]
pub fn sanitize_funding_apr(raw: f64) -> f64 {
    if raw.is_finite() {
        raw.clamp(MIN_FUNDING_APR, MAX_FUNDING_APR)
    } else {
        0.0
    }
}

#[inline]
fn now_ms() -> f64 {
    #[cfg(target_arch = "wasm32")]
    {
        let global = js_sys::global();
        if let Ok(perf) = js_sys::Reflect::get(&global, &JsValue::from_str("performance")) {
            if let Ok(now_fn) = js_sys::Reflect::get(&perf, &JsValue::from_str("now")) {
                if let Some(f) = now_fn.dyn_ref::<js_sys::Function>() {
                    if let Ok(val) = f.call0(&perf) {
                        if let Some(ms) = val.as_f64() {
                            return ms;
                        }
                    }
                }
            }
        }
        js_sys::Date::now()
    }
    #[cfg(not(target_arch = "wasm32"))]
    {
        use std::time::{SystemTime, UNIX_EPOCH};
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_secs_f64() * 1000.0)
            .unwrap_or(0.0)
    }
}

#[inline]
fn percentile_sorted(sorted: &[f64], p: f64) -> f64 {
    if sorted.is_empty() {
        return 0.0;
    }
    if sorted.len() == 1 {
        return sorted[0];
    }
    let idx = p.clamp(0.0, 1.0) * ((sorted.len() - 1) as f64);
    let lo = idx.floor() as usize;
    let hi = idx.ceil() as usize;
    if lo == hi {
        sorted[lo]
    } else {
        let w = idx - (lo as f64);
        sorted[lo] * (1.0 - w) + sorted[hi] * w
    }
}

pub fn run_monte_carlo(params: SimulationParams) -> SimulationOutput {
    let start_ms = now_ms();

    let steps_per_year = if params.steps_per_year.is_finite() && params.steps_per_year > 0.0 {
        params.steps_per_year
    } else {
        365.0
    };
    let annual_vol = if params.annual_vol.is_finite() && params.annual_vol >= 0.0 {
        params.annual_vol
    } else {
        0.62
    };
    let nu = if params.nu.is_finite() && params.nu > 2.05 {
        params.nu
    } else {
        5.0
    };
    let leverage = if params.leverage.is_finite() && params.leverage >= 1.0 {
        params.leverage
    } else {
        1.0
    };
    let mm = if params.mm.is_finite() && params.mm >= 0.0 && params.mm < 1.0 {
        params.mm
    } else {
        0.01
    };
    let paths = if params.paths == 0 {
        DEFAULT_PATHS
    } else {
        params.paths
    };

    // Liquidation when equity = MM * position value. The value rises against a short and falls against a long,
    // so the distance is (1/L - MM) / (1 - MM) for a long and (1/L - MM) / (1 + MM) for a short.
    let mm_scale = if params.is_short { 1.0 + mm } else { 1.0 - mm };
    let d_liq = ((1.0 / leverage - mm) / mm_scale).max(0.0);
    let dt = 1.0 / steps_per_year;
    let sigma_dt = annual_vol * dt.sqrt();
    let sigma_dt_sq = sigma_dt * sigma_dt;
    let neg_half_var = -0.5 * sigma_dt_sq;
    let two_sigma_sq = 2.0 * sigma_dt_sq;

    let alpha = 0.5 * nu;
    let gamma_d = alpha - (1.0 / 3.0);
    let gamma_c = (1.0 / 3.0) / gamma_d.sqrt();
    let two_over_nu = 2.0 / nu;
    let unit_scale = ((nu - 2.0) / nu).sqrt();

    let clean_funding = sanitize_funding_apr(params.funding_apr);
    // LONG pays positive funding; SHORT pays negative funding (symmetric sign).
    let signed_funding = if params.is_short {
        -clean_funding
    } else {
        clean_funding
    };
    let f_dt = if params.include_funding {
        (signed_funding / steps_per_year) * leverage
    } else {
        0.0
    };
    // Isolated margin liq: 1 + L*(S - 1) - cf <= MM * L * S for a long, 1 - L*(S - 1) - cf <= MM * L * S for a short.
    // Funding paid shortens the distance by (cf / L) / (1 -+ MM) = ((step + 1) * signed_funding / steps_per_year) / (1 -+ MM).
    let funding_d_step = if params.include_funding {
        (signed_funding / steps_per_year) / mm_scale
    } else {
        0.0
    };

    let mut rng = Xoshiro256PlusPlus::from_seed(params.seed);

    let mut liq_5d: usize = 0;
    let mut liq_20d: usize = 0;
    let mut liq_60d: usize = 0;

    let mut final_returns = Vec::with_capacity(paths);
    let mut max_dds = Vec::with_capacity(paths);
    let mut liq_days: Vec<f64> = Vec::with_capacity(paths / 2);

    // Precompute per-step cumulative funding & thresholds to keep inner loop branch-light
    let mut cum_funding_arr = [0.0_f64; HORIZON_STEPS];
    let mut liq_thresh_arr = [0.0_f64; HORIZON_STEPS];
    let mut log_liq_thresh_arr = [0.0_f64; HORIZON_STEPS];
    let mut funding_exhausted_arr = [false; HORIZON_STEPS];
    for step in 0..HORIZON_STEPS {
        let cf = ((step + 1) as f64) * f_dt;
        cum_funding_arr[step] = cf;
        let funding_d = ((step + 1) as f64) * funding_d_step;
        let eff_d = (d_liq - funding_d).max(0.0);
        funding_exhausted_arr[step] = funding_d >= d_liq;
        let thresh = if params.is_short {
            1.0 + eff_d
        } else {
            1.0 - eff_d
        };
        liq_thresh_arr[step] = thresh;
        log_liq_thresh_arr[step] = if thresh > 0.0 {
            thresh.ln()
        } else {
            f64::NEG_INFINITY
        };
    }

    let has_funding = f_dt != 0.0;

    for _ in 0..paths {
        let mut liquidated_day: Option<usize> = None;

        if !params.is_soxl {
            // Exact log-space path: checks liquidation with zero exp() calls in the inner loop.
            let mut log_s = 0.0_f64;
            if !has_funding {
                let mut peak_log = 0.0_f64;
                let mut trough_since_peak = 0.0_f64;
                let mut max_dd = 0.0_f64;

                let flush_dd =
                    |p_log: f64, t_log: f64, is_short: bool, lev: f64, cur_max: &mut f64| {
                        let (p_ret, t_ret) = if is_short {
                            (1.0 - p_log.exp(), 1.0 - t_log.exp())
                        } else {
                            (p_log.exp() - 1.0, t_log.exp() - 1.0)
                        };
                        let p_eq = (1.0 + lev * p_ret).max(0.0);
                        let t_eq = (1.0 + lev * t_ret).max(0.0);
                        if p_eq > 0.0 {
                            let dd = (p_eq - t_eq) / p_eq;
                            if dd > *cur_max {
                                *cur_max = dd;
                            }
                        }
                    };

                for step_idx in 0..HORIZON_STEPS {
                    let z_t = rng.next_student_t_unit(gamma_d, gamma_c, two_over_nu, unit_scale);
                    let r_t = neg_half_var + sigma_dt * z_t;
                    let u_bridge = rng.next_open01();
                    let disc = (r_t * r_t - two_sigma_sq * u_bridge.ln()).max(0.0).sqrt();

                    if params.is_short {
                        let log_ext = log_s + 0.5 * (r_t + disc);
                        if funding_exhausted_arr[step_idx]
                            || log_ext >= log_liq_thresh_arr[step_idx]
                        {
                            liquidated_day = Some(step_idx + 1);
                            max_dd = 1.0;
                            break;
                        }
                        if log_ext > trough_since_peak {
                            trough_since_peak = log_ext;
                        }
                        log_s += r_t;
                        if log_s < peak_log {
                            flush_dd(peak_log, trough_since_peak, true, leverage, &mut max_dd);
                            peak_log = log_s;
                            trough_since_peak = log_s;
                        } else if log_s > trough_since_peak {
                            trough_since_peak = log_s;
                        }
                    } else {
                        let log_ext = log_s + 0.5 * (r_t - disc);
                        if funding_exhausted_arr[step_idx]
                            || log_ext <= log_liq_thresh_arr[step_idx]
                        {
                            liquidated_day = Some(step_idx + 1);
                            max_dd = 1.0;
                            break;
                        }
                        if log_ext < trough_since_peak {
                            trough_since_peak = log_ext;
                        }
                        log_s += r_t;
                        if log_s > peak_log {
                            flush_dd(peak_log, trough_since_peak, false, leverage, &mut max_dd);
                            peak_log = log_s;
                            trough_since_peak = log_s;
                        } else if log_s < trough_since_peak {
                            trough_since_peak = log_s;
                        }
                    }
                }

                if let Some(day) = liquidated_day {
                    if day <= 5 {
                        liq_5d += 1;
                    }
                    if day <= 20 {
                        liq_20d += 1;
                    }
                    liq_60d += 1;
                    liq_days.push(day as f64);
                    final_returns.push(-100.0);
                    max_dds.push(100.0);
                } else {
                    flush_dd(
                        peak_log,
                        trough_since_peak,
                        params.is_short,
                        leverage,
                        &mut max_dd,
                    );
                    let s_final = log_s.exp();
                    let close_price_ret = if params.is_short {
                        1.0 - s_final
                    } else {
                        s_final - 1.0
                    };
                    let final_equity = (1.0 + leverage * close_price_ret).max(0.0);
                    final_returns.push((final_equity - 1.0) * 100.0);
                    max_dds.push((max_dd * 100.0).clamp(0.0, 100.0));
                }
            } else {
                // Funding drag active: checks liquidation in log-space and uses exact
                // inequality guards so exp() is only called when peak or max_dd can update.
                let mut peak_equity = 1.0_f64;
                let mut max_dd = 0.0_f64;
                let mut peak_log_guard = 0.0_f64; // For f_dt > 0, close_equity cannot beat peak_equity unless log_s beats this
                let inv_lev = 1.0 / leverage;

                for step_idx in 0..HORIZON_STEPS {
                    let z_t = rng.next_student_t_unit(gamma_d, gamma_c, two_over_nu, unit_scale);
                    let r_t = neg_half_var + sigma_dt * z_t;
                    let u_bridge = rng.next_open01();
                    let disc = (r_t * r_t - two_sigma_sq * u_bridge.ln()).max(0.0).sqrt();
                    let cum_funding_t = cum_funding_arr[step_idx];

                    let log_ext = if params.is_short {
                        log_s + 0.5 * (r_t + disc)
                    } else {
                        log_s + 0.5 * (r_t - disc)
                    };

                    let is_liq = funding_exhausted_arr[step_idx]
                        || if params.is_short {
                            log_ext >= log_liq_thresh_arr[step_idx]
                        } else {
                            log_ext <= log_liq_thresh_arr[step_idx]
                        };
                    if is_liq {
                        liquidated_day = Some(step_idx + 1);
                        max_dd = 1.0;
                        break;
                    }

                    // Necessary condition for wick_dd > max_dd:
                    // wick_equity < peak_equity * (1 - max_dd)
                    let dd_eq_target = peak_equity * (1.0 - max_dd);
                    let need_wick_check = if params.is_short {
                        // exp(x) >= 1 + x; check upper bound only if log_ext > 0 or close to threshold
                        let s_req = 1.0 - (dd_eq_target - 1.0 + cum_funding_t) * inv_lev;
                        s_req <= 0.0 || log_ext > (s_req.ln())
                    } else {
                        // exp(log_ext) < s_req; since exp(x) >= 1 + x, if 1 + log_ext >= s_req we can skip exp()
                        let s_req = 1.0 + (dd_eq_target - 1.0 + cum_funding_t) * inv_lev;
                        s_req > 0.0 && (1.0 + log_ext) < s_req
                    };

                    if need_wick_check {
                        let s_ext = log_ext.exp();
                        let wick_price_ret = if params.is_short {
                            1.0 - s_ext
                        } else {
                            s_ext - 1.0
                        };
                        let wick_equity =
                            (1.0 + leverage * wick_price_ret - cum_funding_t).max(0.0);
                        let wick_dd = (peak_equity - wick_equity) / peak_equity;
                        if wick_dd > max_dd {
                            max_dd = wick_dd;
                        }
                    }

                    log_s += r_t;
                    let can_beat_peak = if f_dt > 0.0 {
                        if params.is_short {
                            log_s < peak_log_guard
                        } else {
                            log_s > peak_log_guard
                        }
                    } else {
                        true
                    };

                    if can_beat_peak {
                        let s_close = log_s.exp();
                        let close_price_ret = if params.is_short {
                            1.0 - s_close
                        } else {
                            s_close - 1.0
                        };
                        let close_equity =
                            (1.0 + leverage * close_price_ret - cum_funding_t).max(0.0);
                        if close_equity > peak_equity {
                            peak_equity = close_equity;
                            peak_log_guard = log_s;
                        } else {
                            let close_dd = (peak_equity - close_equity) / peak_equity;
                            if close_dd > max_dd {
                                max_dd = close_dd;
                            }
                        }
                    }
                }

                if let Some(day) = liquidated_day {
                    if day <= 5 {
                        liq_5d += 1;
                    }
                    if day <= 20 {
                        liq_20d += 1;
                    }
                    liq_60d += 1;
                    liq_days.push(day as f64);
                    final_returns.push(-100.0);
                    max_dds.push(100.0);
                } else {
                    let cum_funding_60 = cum_funding_arr[HORIZON_STEPS - 1];
                    let s_final = log_s.exp();
                    let close_price_ret = if params.is_short {
                        1.0 - s_final
                    } else {
                        s_final - 1.0
                    };
                    let final_equity =
                        (1.0 + leverage * close_price_ret - cum_funding_60).max(0.0);
                    final_returns.push((final_equity - 1.0) * 100.0);
                    max_dds.push((max_dd * 100.0).clamp(0.0, 100.0));
                }
            }
            continue;
        }

        let mut s = 1.0_f64;
        let mut peak_equity = 1.0_f64;
        let mut max_dd = 0.0_f64;

        for step_idx in 0..HORIZON_STEPS {
            let z_t = rng.next_student_t_unit(gamma_d, gamma_c, two_over_nu, unit_scale);
            let r_t = neg_half_var + sigma_dt * z_t;
            let u_bridge = rng.next_open01();
            let cum_funding_t = cum_funding_arr[step_idx];
            let thresh = liq_thresh_arr[step_idx];

            let disc = (r_t * r_t - two_sigma_sq * u_bridge.ln()).max(0.0).sqrt();
            let m_ext = if params.is_short {
                0.5 * (r_t + disc)
            } else {
                0.5 * (r_t - disc)
            };

            let (s_next, s_extreme) = if params.is_soxl {
                let r_b = r_t.exp() - 1.0;
                let r_soxl = (3.0 * r_b).max(-0.99);
                let s_n = s * (1.0 + r_soxl);

                let r_b_ext = m_ext.exp() - 1.0;
                let r_soxl_ext = (3.0 * r_b_ext).max(-0.99);
                let s_ext = s * (1.0 + r_soxl_ext);
                (s_n, s_ext)
            } else {
                (s * r_t.exp(), s * m_ext.exp())
            };

            let is_liq = funding_exhausted_arr[step_idx]
                || if params.is_short {
                    s_extreme >= thresh
                } else {
                    s_extreme <= thresh
                };

            if is_liq {
                liquidated_day = Some(step_idx + 1);
                max_dd = 1.0;
                break;
            }

            let wick_price_ret = if params.is_short {
                1.0 - s_extreme
            } else {
                s_extreme - 1.0
            };
            let wick_equity = (1.0 + leverage * wick_price_ret - cum_funding_t).max(0.0);
            let wick_dd = (peak_equity - wick_equity) / peak_equity;
            if wick_dd > max_dd {
                max_dd = wick_dd;
            }

            s = s_next;
            let close_price_ret = if params.is_short { 1.0 - s } else { s - 1.0 };
            let close_equity = (1.0 + leverage * close_price_ret - cum_funding_t).max(0.0);
            if close_equity > peak_equity {
                peak_equity = close_equity;
            } else {
                let close_dd = (peak_equity - close_equity) / peak_equity;
                if close_dd > max_dd {
                    max_dd = close_dd;
                }
            }
        }

        if let Some(day) = liquidated_day {
            if day <= 5 {
                liq_5d += 1;
            }
            if day <= 20 {
                liq_20d += 1;
            }
            liq_60d += 1;
            liq_days.push(day as f64);
            final_returns.push(-100.0);
            max_dds.push(100.0);
        } else {
            let cum_funding_60 = cum_funding_arr[HORIZON_STEPS - 1];
            let close_price_ret = if params.is_short { 1.0 - s } else { s - 1.0 };
            let final_equity = (1.0 + leverage * close_price_ret - cum_funding_60).max(0.0);
            final_returns.push((final_equity - 1.0) * 100.0);
            max_dds.push((max_dd * 100.0).clamp(0.0, 100.0));
        }
    }

    final_returns.sort_unstable_by(f64::total_cmp);
    max_dds.sort_unstable_by(f64::total_cmp);
    liq_days.sort_unstable_by(f64::total_cmp);
    let mut liq_prob_by_step = [0.0_f64; HORIZON_STEPS];
    for (step, prob) in liq_prob_by_step.iter_mut().enumerate() {
        let hit = liq_days.partition_point(|day| *day <= (step + 1) as f64);
        *prob = (hit as f64) * 100.0 / (paths as f64);
    }

    let inv_paths_pct = 100.0 / (paths as f64);
    let liq_prob_5d = (liq_5d as f64) * inv_paths_pct;
    let liq_prob_20d = (liq_20d as f64) * inv_paths_pct;
    let liq_prob_60d = (liq_60d as f64) * inv_paths_pct;

    let median_return_pct = percentile_sorted(&final_returns, 0.50);
    let p05_return_pct = percentile_sorted(&final_returns, 0.05);
    let p01_return_pct = percentile_sorted(&final_returns, 0.01);

    let tail_count = ((paths as f64) * 0.05).floor().max(1.0) as usize;
    let cvar_95_pct = final_returns[..tail_count].iter().sum::<f64>() / (tail_count as f64);

    let p95_max_dd_pct = percentile_sorted(&max_dds, 0.95);
    let p99_max_dd_pct = percentile_sorted(&max_dds, 0.99);

    let median_days_to_liq = if liq_days.is_empty() {
        None
    } else {
        Some(percentile_sorted(&liq_days, 0.50))
    };

    let elapsed_ms = (now_ms() - start_ms).max(0.0);

    SimulationOutput {
        liq_prob_5d,
        liq_prob_20d,
        liq_prob_60d,
        median_return_pct,
        p05_return_pct,
        p01_return_pct,
        cvar_95_pct,
        p95_max_dd_pct,
        p99_max_dd_pct,
        median_days_to_liq,
        elapsed_ms,
        seed: params.seed,
        liq_prob_by_step,
    }
}

#[wasm_bindgen]
#[allow(clippy::too_many_arguments)]
pub fn simulate_position(
    steps_per_year: f64,
    annual_vol: f64,
    nu: f64,
    leverage: f64,
    mm: f64,
    is_short: bool,
    is_soxl: bool,
    funding_apr: f64,
    include_funding: bool,
    seed: Option<u64>,
) -> SimulationOutput {
    run_monte_carlo(SimulationParams {
        steps_per_year,
        annual_vol,
        nu,
        leverage,
        mm,
        is_short,
        is_soxl,
        funding_apr,
        include_funding,
        paths: DEFAULT_PATHS,
        seed: seed.unwrap_or(DEFAULT_SEED),
    })
}

#[wasm_bindgen]
pub fn default_seed() -> u64 {
    DEFAULT_SEED
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::Instant;

    fn calibrated_params(
        steps_per_year: f64,
        annual_vol: f64,
        nu: f64,
        mm: f64,
        is_soxl: bool,
    ) -> SimulationParams {
        SimulationParams {
            steps_per_year,
            annual_vol,
            nu,
            leverage: 5.0,
            mm,
            is_short: false,
            is_soxl,
            funding_apr: 0.0,
            include_funding: false,
            paths: DEFAULT_PATHS,
            seed: DEFAULT_SEED,
        }
    }

    #[test]
    fn anchor_btc_5x_long() {
        let out = run_monte_carlo(calibrated_params(365.0, 0.62, 5.0, 0.01, false));
        println!(
            "BTC 5x (sigma=0.62, nu=5.0): 5d={:.2}% 20d={:.2}% 60d={:.2}% elapsed={:.2}ms",
            out.liq_prob_5d, out.liq_prob_20d, out.liq_prob_60d, out.elapsed_ms
        );
        assert!(out.liq_prob_5d <= out.liq_prob_20d && out.liq_prob_20d <= out.liq_prob_60d);
        assert!(
            (out.liq_prob_5d - 3.0).abs() <= 3.0,
            "BTC 5d {:.2}% out of 3%+-3%p",
            out.liq_prob_5d
        );
        assert!(
            (out.liq_prob_20d - 15.0).abs() <= 5.0,
            "BTC 20d {:.2}% out of 15%+-5%p",
            out.liq_prob_20d
        );
    }

    #[test]
    fn anchor_nvda_5x_long() {
        let out = run_monte_carlo(calibrated_params(252.0, 0.43, 5.0, 0.025, false));
        println!(
            "NVDA 5x (sigma=0.43, nu=5.0): 5d={:.2}% 20d={:.2}% 60d={:.2}% elapsed={:.2}ms",
            out.liq_prob_5d, out.liq_prob_20d, out.liq_prob_60d, out.elapsed_ms
        );
        assert!(out.liq_prob_5d <= out.liq_prob_20d && out.liq_prob_20d <= out.liq_prob_60d);
        assert!(
            (out.liq_prob_5d - 3.0).abs() <= 3.0,
            "NVDA 5d {:.2}% out of 3%+-3%p",
            out.liq_prob_5d
        );
        assert!(
            (out.liq_prob_20d - 10.0).abs() <= 5.0,
            "NVDA 20d {:.2}% out of 10%+-5%p",
            out.liq_prob_20d
        );
    }

    #[test]
    fn anchor_mu_5x_long() {
        let out = run_monte_carlo(calibrated_params(252.0, 0.85, 4.5, 0.025, false));
        println!(
            "MU 5x (sigma=0.85, nu=4.5): 5d={:.2}% 20d={:.2}% 60d={:.2}% elapsed={:.2}ms",
            out.liq_prob_5d, out.liq_prob_20d, out.liq_prob_60d, out.elapsed_ms
        );
        assert!(out.liq_prob_5d <= out.liq_prob_20d && out.liq_prob_20d <= out.liq_prob_60d);
        assert!(
            (9.0..=15.0).contains(&out.liq_prob_5d),
            "MU 5d {:.2}% out of honest stationary band 9..15%",
            out.liq_prob_5d
        );
        assert!(
            (out.liq_prob_20d - 38.0).abs() <= 6.0,
            "MU 20d {:.2}% out of 38%+-6%p",
            out.liq_prob_20d
        );
    }

    #[test]
    fn anchor_soxl_5x_long() {
        let out = run_monte_carlo(calibrated_params(252.0, 0.45, 5.0, 0.025, true));
        println!(
            "SOXL 5x (sigma=0.45, nu=5.0, 3x reset): 5d={:.2}% 20d={:.2}% 60d={:.2}% elapsed={:.2}ms",
            out.liq_prob_5d, out.liq_prob_20d, out.liq_prob_60d, out.elapsed_ms
        );
        assert!(out.liq_prob_5d <= out.liq_prob_20d && out.liq_prob_20d <= out.liq_prob_60d);
        assert!(
            (out.liq_prob_5d - 34.0).abs() <= 5.0,
            "SOXL 5d {:.2}% out of 34%+-5%p",
            out.liq_prob_5d
        );
        assert!(
            (out.liq_prob_20d - 59.0).abs() <= 7.0,
            "SOXL 20d {:.2}% out of 59%+-7%p",
            out.liq_prob_20d
        );
    }

    #[test]
    fn liq_prob_by_step_matches_the_fixed_horizons() {
        for (is_short, is_soxl) in [(false, false), (true, false), (false, true)] {
            let mut params = calibrated_params(252.0, 0.85, 5.0, 0.03, is_soxl);
            params.is_short = is_short;
            let out = run_monte_carlo(params);
            assert!((out.liq_prob_at(5) - out.liq_prob_5d).abs() < 1e-9);
            assert!((out.liq_prob_at(20) - out.liq_prob_20d).abs() < 1e-9);
            assert!((out.liq_prob_at(60) - out.liq_prob_60d).abs() < 1e-9);
            assert!(out.liq_prob_by_step.windows(2).all(|w| w[0] <= w[1]));
            assert!(out.liq_prob_at(1) < out.liq_prob_at(5));
            assert!(out.liq_prob_at(0).is_nan() && out.liq_prob_at(61).is_nan());
        }
    }

    /// With near-normal steps, the chance of touching a level within one step has a closed form.
    /// It only matches when the level sits at each side's own liquidation distance.
    #[test]
    fn distance_uses_each_sides_own_formula() {
        for (is_short, expected) in [(false, 0.05 / 0.95), (true, 0.05 / 1.05)] {
            let mut params = calibrated_params(365.0, 0.5, 200.0, 0.05, false);
            params.leverage = 10.0;
            params.is_short = is_short;
            params.paths = 400_000;
            let sigma = 0.5 / 365f64.sqrt();
            let level = if is_short { 1.0 + expected } else { 1.0 - expected };
            let b = f64::ln(level).abs();
            let drift = if is_short { -0.5 } else { 0.5 } * sigma * sigma;
            let phi = |x: f64| {
                // Zelen and Severo 26.2.17, error below 1e-7
                let t = 1.0 / (1.0 + 0.2316419 * x.abs());
                let poly = t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
                let tail = (-0.5 * x * x).exp() / (2.0 * std::f64::consts::PI).sqrt() * poly;
                if x > 0.0 { 1.0 - tail } else { tail }
            };
            let touch = phi((-b + drift) / sigma) + (2.0 * drift * b / (sigma * sigma)).exp() * phi((-b - drift) / sigma);
            let engine = run_monte_carlo(params).liq_prob_at(1) / 100.0;
            let noise = (touch * (1.0 - touch) / 400_000.0).sqrt();
            println!("short={is_short}: engine {engine:.4} closed form {touch:.4} noise {noise:.5}");
            assert!((engine - touch).abs() < 5.0 * noise + 0.0005, "short={is_short}: {engine:.4} against {touch:.4}");
        }
    }

    #[test]
    fn invariant_cross_asset_risk_ordering() {
        let btc = run_monte_carlo(calibrated_params(365.0, 0.62, 5.0, 0.01, false));
        let nvda = run_monte_carlo(calibrated_params(252.0, 0.43, 5.0, 0.025, false));
        let mu = run_monte_carlo(calibrated_params(252.0, 0.85, 4.5, 0.025, false));
        let soxl = run_monte_carlo(calibrated_params(252.0, 0.45, 5.0, 0.025, true));

        assert!(nvda.liq_prob_20d < mu.liq_prob_20d);
        assert!(btc.liq_prob_20d < mu.liq_prob_20d);
        assert!(mu.liq_prob_20d < soxl.liq_prob_20d);
        assert!(nvda.liq_prob_60d < mu.liq_prob_60d);
        assert!(btc.liq_prob_60d < mu.liq_prob_60d);
        assert!(mu.liq_prob_60d < soxl.liq_prob_60d);
    }

    #[test]
    fn reverse_bit_exact_seed_reproducibility() {
        let params = calibrated_params(365.0, 0.62, 5.0, 0.01, false);
        let a = run_monte_carlo(params);
        let b = run_monte_carlo(params);
        assert_eq!(a.seed, DEFAULT_SEED);
        assert_eq!(a.liq_prob_5d.to_bits(), b.liq_prob_5d.to_bits());
        assert_eq!(a.liq_prob_20d.to_bits(), b.liq_prob_20d.to_bits());
        assert_eq!(a.liq_prob_60d.to_bits(), b.liq_prob_60d.to_bits());
        assert_eq!(a.median_return_pct.to_bits(), b.median_return_pct.to_bits());
        assert_eq!(a.p05_return_pct.to_bits(), b.p05_return_pct.to_bits());
        assert_eq!(a.p01_return_pct.to_bits(), b.p01_return_pct.to_bits());
        assert_eq!(a.cvar_95_pct.to_bits(), b.cvar_95_pct.to_bits());
        assert_eq!(a.p95_max_dd_pct.to_bits(), b.p95_max_dd_pct.to_bits());
        assert_eq!(a.p99_max_dd_pct.to_bits(), b.p99_max_dd_pct.to_bits());
        assert_eq!(
            a.median_days_to_liq.map(f64::to_bits),
            b.median_days_to_liq.map(f64::to_bits)
        );
    }

    #[test]
    fn reverse_funding_apr_clamping_and_nan_inf() {
        assert_eq!(sanitize_funding_apr(5.0), 2.0);
        assert_eq!(sanitize_funding_apr(-5.0), -2.0);
        assert_eq!(sanitize_funding_apr(f64::NAN), 0.0);
        assert_eq!(sanitize_funding_apr(f64::INFINITY), 0.0);
        assert_eq!(sanitize_funding_apr(f64::NEG_INFINITY), 0.0);

        let base = SimulationParams {
            steps_per_year: 365.0,
            annual_vol: 0.62,
            nu: 5.0,
            leverage: 5.0,
            mm: 0.01,
            is_short: false,
            is_soxl: false,
            funding_apr: 2.0,
            include_funding: true,
            paths: DEFAULT_PATHS,
            seed: DEFAULT_SEED,
        };
        let over = SimulationParams {
            funding_apr: 5.0, // +500%
            ..base
        };
        assert_eq!(
            run_monte_carlo(base).liq_prob_60d.to_bits(),
            run_monte_carlo(over).liq_prob_60d.to_bits()
        );

        let under_base = SimulationParams {
            funding_apr: -2.0,
            ..base
        };
        let under = SimulationParams {
            funding_apr: -5.0, // -500%
            ..base
        };
        assert_eq!(
            run_monte_carlo(under_base).liq_prob_60d.to_bits(),
            run_monte_carlo(under).liq_prob_60d.to_bits()
        );

        let zero = SimulationParams {
            funding_apr: 0.0,
            ..base
        };
        let nan_run = SimulationParams {
            funding_apr: f64::NAN,
            ..base
        };
        assert_eq!(
            run_monte_carlo(zero).liq_prob_60d.to_bits(),
            run_monte_carlo(nan_run).liq_prob_60d.to_bits()
        );
    }

    #[test]
    fn reverse_short_negative_funding_raises_liq_prob() {
        let zero_short = SimulationParams {
            steps_per_year: 252.0,
            annual_vol: 0.45,
            nu: 5.0,
            leverage: 5.0,
            mm: 0.025,
            is_short: true,
            is_soxl: true,
            funding_apr: 0.0,
            include_funding: true,
            paths: DEFAULT_PATHS,
            seed: DEFAULT_SEED,
        };
        let neg_short = SimulationParams {
            funding_apr: -1.3543, // -135.43% APR: shorts pay funding
            ..zero_short
        };
        let r0 = run_monte_carlo(zero_short);
        let r_neg = run_monte_carlo(neg_short);
        assert!(
            r_neg.liq_prob_20d > r0.liq_prob_20d,
            "Expected negative funding on SHORT to raise 20d liq prob: neg={:.2}% vs zero={:.2}%",
            r_neg.liq_prob_20d,
            r0.liq_prob_20d
        );
        assert!(
            r_neg.liq_prob_60d > r0.liq_prob_60d,
            "Expected negative funding on SHORT to raise 60d liq prob: neg={:.2}% vs zero={:.2}%",
            r_neg.liq_prob_60d,
            r0.liq_prob_60d
        );
    }

    #[test]
    fn reverse_btc_20x_long_zero_vol_funding_drag_unit() {
        let out = run_monte_carlo(SimulationParams {
            steps_per_year: 365.0,
            annual_vol: 0.0,
            nu: 5.0,
            leverage: 20.0,
            mm: 0.01,
            is_short: false,
            is_soxl: false,
            funding_apr: 0.1095, // +10.95% APR
            include_funding: true,
            paths: DEFAULT_PATHS,
            seed: DEFAULT_SEED,
        });
        // Exhaustion occurs around (1/20 - 0.01) / (0.1095 / 365) = 133.33 days (> 60d horizon)
        assert_eq!(out.liq_prob_5d, 0.0);
        assert_eq!(out.liq_prob_20d, 0.0);
        assert_eq!(out.liq_prob_60d, 0.0);
        assert!(out.median_days_to_liq.is_none());
        // Margin-unit equity after 60d funding: 1 - 60 * (0.1095 / 365) * 20 = 0.64 -> -36.0%
        assert!(
            (out.median_return_pct - (-36.0)).abs() < 1e-6,
            "Expected -36.0% margin-unit return, got {:.6}%",
            out.median_return_pct
        );
    }

    #[test]
    fn reverse_soxl_5x_short_zero_vol_funding_exhaustion_day() {
        let out = run_monte_carlo(SimulationParams {
            steps_per_year: 252.0,
            annual_vol: 0.0,
            nu: 5.0,
            leverage: 5.0,
            mm: 0.025,
            is_short: true,
            is_soxl: true,
            funding_apr: -1.3543, // -135.43% APR: shorts pay funding
            include_funding: true,
            paths: DEFAULT_PATHS,
            seed: DEFAULT_SEED,
        });
        // Exhaustion occurs at (1/5 - 0.025) / (1.3543 / 252) = 32.563 trading days -> day 33
        assert_eq!(out.liq_prob_5d, 0.0);
        assert_eq!(out.liq_prob_20d, 0.0);
        assert_eq!(out.liq_prob_60d, 100.0);
        let med_day = out
            .median_days_to_liq
            .expect("Expected deterministic liquidation day");
        assert!(
            (32.0..=33.0).contains(&med_day),
            "Expected liquidation around trading day 32-33, got {:.2}",
            med_day
        );
    }

    #[test]
    fn benchmark_release_under_30ms() {
        let params = calibrated_params(365.0, 0.62, 5.0, 0.01, false);
        // Warmup one run then take best of 3 to avoid parallel test-runner CPU contention jitter
        let _ = run_monte_carlo(params);
        let mut best_ms = f64::INFINITY;
        for _ in 0..3 {
            let t0 = Instant::now();
            let out = run_monte_carlo(params);
            let ms = t0.elapsed().as_secs_f64() * 1000.0;
            if ms < best_ms {
                best_ms = ms;
            }
            assert!(out.elapsed_ms >= 0.0);
        }
        println!("Native release 10k x 60 best elapsed: {:.2}ms", best_ms);
        if !cfg!(debug_assertions) {
            assert!(
                best_ms < 30.0,
                "Release 10k x 60 run took {:.2}ms >= 30ms",
                best_ms
            );
        }
    }
}
