export { formatCardAge } from "./card-age";
export type { AppPageId, LocaleCode, LocalizedNameMap, UiDictionary } from "./types";
export { UI_DICTIONARIES } from "./dictionaries";
export { normalizeLocale, resolveCharacterName, toBcp47Tag } from "./resolve-name";
export {
  formatBranchLabel,
  formatEnvelopeCopy,
  formatPackDisplay,
  formatRarityLabel,
  formatWalletLabel,
} from "./collectibles-copy";
export {
  formatAchievementCopy,
  formatAchievementToast,
  type LocalizedAchievementCopy,
} from "./achievements-copy";
export { I18nProvider, useI18n } from "./context";
