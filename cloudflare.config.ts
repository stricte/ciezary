import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./worker/index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "ciezary",
    compatibilityDate: "2026-12-28",
    entrypoint,
    assets: {
      notFoundHandling: "single-page-application",
      runWorkerFirst: ["/polityka-prywatnosci", "/polityka-prywatnosci/"],
    },
    env: {
      ASSETS: bindings.assets(),
    },
  },
});
