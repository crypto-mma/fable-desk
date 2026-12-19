/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_RISEX_BUILDER_ID?: string;
  readonly VITE_RISEX_BUILDER_SLUG?: string;
  readonly VITE_RISEX_BUILDER_FEE_PPM?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
