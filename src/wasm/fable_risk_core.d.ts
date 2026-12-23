/* tslint:disable */
/* eslint-disable */

export class SimulationOutput {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Percent of paths liquidated by the end of `step`. NaN outside 1..=HORIZON_STEPS.
     */
    liq_prob_at(step: number): number;
    cvar_95_pct: number;
    elapsed_ms: number;
    liq_prob_20d: number;
    liq_prob_5d: number;
    liq_prob_60d: number;
    get median_days_to_liq(): number | undefined;
    set median_days_to_liq(value: number | null | undefined);
    median_return_pct: number;
    p01_return_pct: number;
    p05_return_pct: number;
    p95_max_dd_pct: number;
    p99_max_dd_pct: number;
    seed: bigint;
}

export function default_seed(): bigint;

export function simulate_position(steps_per_year: number, annual_vol: number, nu: number, leverage: number, mm: number, is_short: boolean, is_soxl: boolean, funding_apr: number, include_funding: boolean, seed?: bigint | null): SimulationOutput;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_get_simulationoutput_cvar_95_pct: (a: number) => number;
    readonly __wbg_get_simulationoutput_elapsed_ms: (a: number) => number;
    readonly __wbg_get_simulationoutput_liq_prob_20d: (a: number) => number;
    readonly __wbg_get_simulationoutput_liq_prob_5d: (a: number) => number;
    readonly __wbg_get_simulationoutput_liq_prob_60d: (a: number) => number;
    readonly __wbg_get_simulationoutput_median_days_to_liq: (a: number) => [number, number];
    readonly __wbg_get_simulationoutput_median_return_pct: (a: number) => number;
    readonly __wbg_get_simulationoutput_p01_return_pct: (a: number) => number;
    readonly __wbg_get_simulationoutput_p05_return_pct: (a: number) => number;
    readonly __wbg_get_simulationoutput_p95_max_dd_pct: (a: number) => number;
    readonly __wbg_get_simulationoutput_p99_max_dd_pct: (a: number) => number;
    readonly __wbg_get_simulationoutput_seed: (a: number) => bigint;
    readonly __wbg_set_simulationoutput_cvar_95_pct: (a: number, b: number) => void;
    readonly __wbg_set_simulationoutput_elapsed_ms: (a: number, b: number) => void;
    readonly __wbg_set_simulationoutput_liq_prob_20d: (a: number, b: number) => void;
    readonly __wbg_set_simulationoutput_liq_prob_5d: (a: number, b: number) => void;
    readonly __wbg_set_simulationoutput_liq_prob_60d: (a: number, b: number) => void;
    readonly __wbg_set_simulationoutput_median_days_to_liq: (a: number, b: number, c: number) => void;
    readonly __wbg_set_simulationoutput_median_return_pct: (a: number, b: number) => void;
    readonly __wbg_set_simulationoutput_p01_return_pct: (a: number, b: number) => void;
    readonly __wbg_set_simulationoutput_p05_return_pct: (a: number, b: number) => void;
    readonly __wbg_set_simulationoutput_p95_max_dd_pct: (a: number, b: number) => void;
    readonly __wbg_set_simulationoutput_p99_max_dd_pct: (a: number, b: number) => void;
    readonly __wbg_set_simulationoutput_seed: (a: number, b: bigint) => void;
    readonly __wbg_simulationoutput_free: (a: number, b: number) => void;
    readonly default_seed: () => bigint;
    readonly simulate_position: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: bigint) => number;
    readonly simulationoutput_liq_prob_at: (a: number, b: number) => number;
    readonly __wbindgen_exn_store: (a: number) => void;
    readonly __externref_table_alloc: () => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
