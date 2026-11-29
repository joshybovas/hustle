/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_VARIANT?: "men" | "women";
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
