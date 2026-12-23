/* @ts-self-types="./fable_risk_core.d.ts" */

export class SimulationOutput {
    static __wrap(ptr) {
        const obj = Object.create(SimulationOutput.prototype);
        obj.__wbg_ptr = ptr;
        SimulationOutputFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        SimulationOutputFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_simulationoutput_free(ptr, 0);
    }
    /**
     * @returns {number}
     */
    get cvar_95_pct() {
        const ret = wasm.__wbg_get_simulationoutput_cvar_95_pct(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    get elapsed_ms() {
        const ret = wasm.__wbg_get_simulationoutput_elapsed_ms(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    get liq_prob_20d() {
        const ret = wasm.__wbg_get_simulationoutput_liq_prob_20d(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    get liq_prob_5d() {
        const ret = wasm.__wbg_get_simulationoutput_liq_prob_5d(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    get liq_prob_60d() {
        const ret = wasm.__wbg_get_simulationoutput_liq_prob_60d(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number | undefined}
     */
    get median_days_to_liq() {
        const ret = wasm.__wbg_get_simulationoutput_median_days_to_liq(this.__wbg_ptr);
        return ret[0] === 0 ? undefined : ret[1];
    }
    /**
     * @returns {number}
     */
    get median_return_pct() {
        const ret = wasm.__wbg_get_simulationoutput_median_return_pct(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    get p01_return_pct() {
        const ret = wasm.__wbg_get_simulationoutput_p01_return_pct(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    get p05_return_pct() {
        const ret = wasm.__wbg_get_simulationoutput_p05_return_pct(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    get p95_max_dd_pct() {
        const ret = wasm.__wbg_get_simulationoutput_p95_max_dd_pct(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    get p99_max_dd_pct() {
        const ret = wasm.__wbg_get_simulationoutput_p99_max_dd_pct(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {bigint}
     */
    get seed() {
        const ret = wasm.__wbg_get_simulationoutput_seed(this.__wbg_ptr);
        return BigInt.asUintN(64, ret);
    }
    /**
     * @param {number} arg0
     */
    set cvar_95_pct(arg0) {
        wasm.__wbg_set_simulationoutput_cvar_95_pct(this.__wbg_ptr, arg0);
    }
    /**
     * @param {number} arg0
     */
    set elapsed_ms(arg0) {
        wasm.__wbg_set_simulationoutput_elapsed_ms(this.__wbg_ptr, arg0);
    }
    /**
     * @param {number} arg0
     */
    set liq_prob_20d(arg0) {
        wasm.__wbg_set_simulationoutput_liq_prob_20d(this.__wbg_ptr, arg0);
    }
    /**
     * @param {number} arg0
     */
    set liq_prob_5d(arg0) {
        wasm.__wbg_set_simulationoutput_liq_prob_5d(this.__wbg_ptr, arg0);
    }
    /**
     * @param {number} arg0
     */
    set liq_prob_60d(arg0) {
        wasm.__wbg_set_simulationoutput_liq_prob_60d(this.__wbg_ptr, arg0);
    }
    /**
     * @param {number | null} [arg0]
     */
    set median_days_to_liq(arg0) {
        wasm.__wbg_set_simulationoutput_median_days_to_liq(this.__wbg_ptr, !isLikeNone(arg0), isLikeNone(arg0) ? 0 : arg0);
    }
    /**
     * @param {number} arg0
     */
    set median_return_pct(arg0) {
        wasm.__wbg_set_simulationoutput_median_return_pct(this.__wbg_ptr, arg0);
    }
    /**
     * @param {number} arg0
     */
    set p01_return_pct(arg0) {
        wasm.__wbg_set_simulationoutput_p01_return_pct(this.__wbg_ptr, arg0);
    }
    /**
     * @param {number} arg0
     */
    set p05_return_pct(arg0) {
        wasm.__wbg_set_simulationoutput_p05_return_pct(this.__wbg_ptr, arg0);
    }
    /**
     * @param {number} arg0
     */
    set p95_max_dd_pct(arg0) {
        wasm.__wbg_set_simulationoutput_p95_max_dd_pct(this.__wbg_ptr, arg0);
    }
    /**
     * @param {number} arg0
     */
    set p99_max_dd_pct(arg0) {
        wasm.__wbg_set_simulationoutput_p99_max_dd_pct(this.__wbg_ptr, arg0);
    }
    /**
     * @param {bigint} arg0
     */
    set seed(arg0) {
        wasm.__wbg_set_simulationoutput_seed(this.__wbg_ptr, arg0);
    }
    /**
     * Percent of paths liquidated by the end of `step`. NaN outside 1..=HORIZON_STEPS.
     * @param {number} step
     * @returns {number}
     */
    liq_prob_at(step) {
        const ret = wasm.simulationoutput_liq_prob_at(this.__wbg_ptr, step);
        return ret;
    }
}
if (Symbol.dispose) SimulationOutput.prototype[Symbol.dispose] = SimulationOutput.prototype.free;

/**
 * @returns {bigint}
 */
export function default_seed() {
    const ret = wasm.default_seed();
    return BigInt.asUintN(64, ret);
}

/**
 * @param {number} steps_per_year
 * @param {number} annual_vol
 * @param {number} nu
 * @param {number} leverage
 * @param {number} mm
 * @param {boolean} is_short
 * @param {boolean} is_soxl
 * @param {number} funding_apr
 * @param {boolean} include_funding
 * @param {bigint | null} [seed]
 * @returns {SimulationOutput}
 */
export function simulate_position(steps_per_year, annual_vol, nu, leverage, mm, is_short, is_soxl, funding_apr, include_funding, seed) {
    const ret = wasm.simulate_position(steps_per_year, annual_vol, nu, leverage, mm, is_short, is_soxl, funding_apr, include_funding, !isLikeNone(seed), isLikeNone(seed) ? BigInt(0) : seed);
    return SimulationOutput.__wrap(ret);
}
function __wbg_get_imports() {
    const import0 = {
        __proto__: null,
        __wbg___wbindgen_is_function_741ff2bb612836f5: function(arg0) {
            const ret = typeof(arg0) === 'function';
            return ret;
        },
        __wbg___wbindgen_is_undefined_be5b34249ff1fc15: function(arg0) {
            const ret = arg0 === undefined;
            return ret;
        },
        __wbg___wbindgen_number_get_934b640d0889af78: function(arg0, arg1) {
            const obj = arg1;
            const ret = typeof(obj) === 'number' ? obj : undefined;
            getDataViewMemory0().setFloat64((arg0 >>> 0) + 8 * 1, isLikeNone(ret) ? 0 : ret, true);
            getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 0, !isLikeNone(ret), true);
        },
        __wbg___wbindgen_throw_4c88d8bf264fd984: function(arg0, arg1) {
            throw new Error(getStringFromWasm0(arg0, arg1));
        },
        __wbg_call_40b008ba32f73991: function() { return handleError(function (arg0, arg1) {
            const ret = arg0.call(arg1);
            return ret;
        }, arguments); },
        __wbg_get_2080c49015e35254: function() { return handleError(function (arg0, arg1) {
            const ret = Reflect.get(arg0, arg1);
            return ret;
        }, arguments); },
        __wbg_now_463ac581d2fc7ea3: function() {
            const ret = Date.now();
            return ret;
        },
        __wbg_static_accessor_GLOBAL_THIS_003ee833af9699fc: function() {
            const ret = typeof globalThis === 'undefined' ? undefined : globalThis;
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_static_accessor_GLOBAL_e4293fb22cbe77da: function() {
            const ret = typeof global === 'undefined' ? undefined : global;
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_static_accessor_SELF_53bb20457401453d: function() {
            const ret = typeof self === 'undefined' ? undefined : self;
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_static_accessor_WINDOW_b5e0810bfecb7feb: function() {
            const ret = typeof window === 'undefined' ? undefined : window;
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbindgen_generic_0000000000000001: function(arg0, arg1) {
            // Cast intrinsic for `Ref(String) -> Externref`.
            const ret = getStringFromWasm0(arg0, arg1);
            return ret;
        },
        __wbindgen_init_externref_table: function() {
            const table = wasm.__wbindgen_externrefs;
            table.set(0, undefined);
            table.set(1024, undefined);
            table.set(1025, null);
            table.set(1026, true);
            table.set(1027, false);
        },
    };
    return {
        __proto__: null,
        "./fable_risk_core_bg.js": import0,
    };
}

const SimulationOutputFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_simulationoutput_free(ptr, 1));

function addToExternrefTable0(obj) {
    const idx = wasm.__externref_table_alloc();
    wasm.__wbindgen_externrefs.set(idx, obj);
    return idx;
}

let cachedDataViewMemory0 = null;
function getDataViewMemory0() {
    if (cachedDataViewMemory0 === null || cachedDataViewMemory0.buffer.detached === true || (cachedDataViewMemory0.buffer.detached === undefined && cachedDataViewMemory0.buffer !== wasm.memory.buffer)) {
        cachedDataViewMemory0 = new DataView(wasm.memory.buffer);
    }
    return cachedDataViewMemory0;
}

function getStringFromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return decodeText(getUint8ArrayMemory0().subarray(ptr, ptr + len));
}

let cachedUint8ArrayMemory0 = null;
function getUint8ArrayMemory0() {
    if (cachedUint8ArrayMemory0 === null || cachedUint8ArrayMemory0.byteLength === 0) {
        cachedUint8ArrayMemory0 = new Uint8Array(wasm.memory.buffer);
    }
    return cachedUint8ArrayMemory0;
}

function handleError(f, args) {
    try {
        return f.apply(this, args);
    } catch (e) {
        const idx = addToExternrefTable0(e);
        wasm.__wbindgen_exn_store(idx);
    }
}

function isLikeNone(x) {
    return x === undefined || x === null;
}

let cachedTextDecoder = new TextDecoder('utf-8', { ignoreBOM: true });
cachedTextDecoder.decode();
const MAX_SAFARI_DECODE_BYTES = 2146435072;
let numBytesDecoded = 0;
function decodeText(bytes) {
    numBytesDecoded += bytes.length;
    if (numBytesDecoded >= MAX_SAFARI_DECODE_BYTES) {
        cachedTextDecoder = new TextDecoder('utf-8', { ignoreBOM: true });
        cachedTextDecoder.decode();
        numBytesDecoded = bytes.length;
    }
    return cachedTextDecoder.decode(bytes);
}

let wasmModule, wasmInstance, wasm;
function __wbg_finalize_init(instance, module) {
    wasmInstance = instance;
    wasm = instance.exports;
    wasmModule = module;
    cachedDataViewMemory0 = null;
    cachedUint8ArrayMemory0 = null;
    wasm.__wbindgen_start();
    return wasm;
}

async function __wbg_load(module, imports) {
    if (typeof Response === 'function' && module instanceof Response) {
        if (!module.ok) {
            throw new Error(`failed to fetch Wasm: ${module.status} ${module.statusText} fetching '${module.url}'`);
        }

        if (typeof WebAssembly.instantiateStreaming === 'function') {
            try {
                return await WebAssembly.instantiateStreaming(module, imports);
            } catch (e) {
                const validResponse = expectedResponseType(module.type);

                if (validResponse && module.headers.get('Content-Type') !== 'application/wasm') {
                    console.warn("`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n", e);

                } else { throw e; }
            }
        }

        const bytes = await module.arrayBuffer();
        return await WebAssembly.instantiate(bytes, imports);
    } else {
        const instance = await WebAssembly.instantiate(module, imports);

        if (instance instanceof WebAssembly.Instance) {
            return { instance, module };
        } else {
            return instance;
        }
    }

    function expectedResponseType(type) {
        switch (type) {
            case 'basic': case 'cors': case 'default': return true;
        }
        return false;
    }
}

function initSync(module) {
    if (wasm !== undefined) return wasm;


    if (module !== undefined) {
        if (Object.getPrototypeOf(module) === Object.prototype) {
            ({module} = module)
        } else {
            console.warn('using deprecated parameters for `initSync()`; pass a single object instead')
        }
    }

    const imports = __wbg_get_imports();
    if (!(module instanceof WebAssembly.Module)) {
        module = new WebAssembly.Module(module);
    }
    const instance = new WebAssembly.Instance(module, imports);
    return __wbg_finalize_init(instance, module);
}

let __wbg_init_promise;
async function __wbg_init(module_or_path) {
    if (wasm !== undefined) return wasm;
    if (__wbg_init_promise === undefined) {
        __wbg_init_promise = __wbg_init_once(module_or_path);
        __wbg_init_promise.catch(() => { __wbg_init_promise = undefined; });
    }
    return __wbg_init_promise;
}

async function __wbg_init_once(module_or_path) {

    if (module_or_path !== undefined) {
        if (Object.getPrototypeOf(module_or_path) === Object.prototype) {
            ({module_or_path} = module_or_path)
        } else {
            console.warn('using deprecated parameters for the initialization function; pass a single object instead')
        }
    }

    if (module_or_path === undefined) {
        module_or_path = new URL('fable_risk_core_bg.wasm', import.meta.url);
    }
    const imports = __wbg_get_imports();

    if (typeof module_or_path === 'string' || (typeof Request === 'function' && module_or_path instanceof Request) || (typeof URL === 'function' && module_or_path instanceof URL)) {
        module_or_path = fetch(module_or_path);
    }

    const { instance, module } = await __wbg_load(await module_or_path, imports);

    return __wbg_finalize_init(instance, module);
}

export { initSync, __wbg_init as default };
