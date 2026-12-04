export default {
  worker: {
    name: "astrav-gacha",
    compatibilityDate: "2026-12-04",
    triggers: [
      {
        type: "fetch",
        pattern: "vgacha.tcrn-platform.com/*",
        zone: "tcrn-platform.com",
      },
    ],
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
    },
  },
};
