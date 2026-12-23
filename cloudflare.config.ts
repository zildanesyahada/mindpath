import type { CloudflareConfig } from "cf/config";

export default {
  accountId: "2cba28585c283c5b591c3ca894ca19ac",
  worker: {
    name: "mindpath-academy-3d",
    compatibilityDate: "2026-12-08",
    observability: {
      enabled: true,
      traces: {
        enabled: true
      }
    },
    assets: {
      notFoundHandling: "single-page-application"
    },
    domains: ["mindpath.renyutaka.dev"]
  }
} satisfies CloudflareConfig;
