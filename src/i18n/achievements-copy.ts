import {
  buildAchievementCatalog,
  ACHIEVEMENT_XP_BY_TIER,
  type AchievementDefinition,
  type AchievementTier,
} from "../engine/economy";
import type { LocaleCode } from "../lib/content-types";

export interface LocalizedAchievementCopy {
  title: string;
  desc: string;
  bonus: string;
}

const BY_CATEGORY_TEMPLATE: Record<
  LocaleCode,
  Record<
    AchievementDefinition["category"],
    (threshold: number, rarityTarget?: string, fullRoster?: boolean) => LocalizedAchievementCopy
  >
> = {
  zh: {
    draws: (n) => ({
      title:
        n === 1
          ? "初次撕封"
          : n <= 25
            ? `抽卡启程 · ${n} 张`
            : n <= 300
              ? `星图常客 · ${n} 张`
              : `传世收藏 · ${n} 张`,
      desc: `累计抽取并收入 ${n} 张卡片`,
      bonus: "计入账号升级奖励进度",
    }),
    uniqueRoles: (n, _rarity, fullRoster) => ({
      title: n === 1 ? "初遇星光" : fullRoster ? "全图鉴星官" : `名录拓印 · ${n} 位`,
      desc: `收录 ${n} 位不同的 VTuber 角色`,
      bonus: n >= 350 ? "高阶里程碑经验加成" : "图鉴收集经验奖励",
    }),
    factions: (n) => ({
      title: n === 5 ? "五洲星图" : `跨阵营收集 · ${n} 阵营`,
      desc: `收集来自 ${n} 个不同阵营的角色卡片`,
      bonus: n === 5 ? "全阵营集齐经验奖励" : "跨阵营收集经验奖励",
    }),
    rarity: (n, r) => ({
      title: `${r ?? "R"} 阶印记 · ${n} 张`,
      desc: `累计获得 ${n} 张 ${r ?? "R"} 稀有度卡片`,
      bonus: `${r ?? "R"} 收藏里程碑经验`,
    }),
    extraOutfits: (n) => ({
      title: `百变衣装 · ${n} 套`,
      desc: `收集 ${n} 张包含额外衣装的卡片`,
      bonus: "衣装收集经验奖励",
    }),
    statTriggers: (n) => ({
      title: `词条共鸣 · ${n} 种`,
      desc: `触发并收集 ${n} 种不同的属性触发词条`,
      bonus: "六维共鸣经验奖励",
    }),
    perfectStat: (n) => ({
      title: "满格锋芒",
      desc: `获得 ${n} 张任一属性达到 100 的卡片`,
      bonus: "传说巅峰经验奖励",
    }),
    level: (n) => ({
      title: `等级徽章 · Lv.${n}`,
      desc: `收藏家账号等级达到 Lv.${n}`,
      bonus: n % 10 === 0 ? "含每 10 级精选包奖励" : "计入后续升级奖励进度",
    }),
  },
  en: {
    draws: (n) => ({
      title: n === 1 ? "First Rip" : `Card Collector · ${n}`,
      desc:
        n === 1
          ? "Draw and collect your first card"
          : `Draw and collect ${n} cards in total`,
      bonus: "Counts toward level-up packs",
    }),
    uniqueRoles: (n, _rarity, fullRoster) => ({
      title:
        n === 1
          ? "First Starlight"
          : fullRoster
            ? "Complete Roster"
            : `Roster Milestone · ${n}`,
      desc: `Collect ${n} unique VTuber${n > 1 ? "s" : ""}`,
      bonus: "Collection milestone XP",
    }),
    factions: (n) => ({
      title: n === 5 ? "All Five Factions" : `Cross-Faction · ${n}`,
      desc:
        n === 1
          ? "Collect a card from any faction"
          : `Collect cards from ${n} different factions`,
      bonus: "Faction collection XP",
    }),
    rarity: (n, r) => ({
      title: `${r ?? "R"} Collector · ${n}`,
      desc: `Pull ${n} ${r ?? "R"} card${n > 1 ? "s" : ""}`,
      bonus: `${r ?? "R"} rarity milestone XP`,
    }),
    extraOutfits: (n) => ({
      title: `Alternate Outfits · ${n}`,
      desc:
        n === 1
          ? "Collect 1 card with an alternate outfit"
          : `Collect ${n} cards with alternate outfits`,
      bonus: "Wardrobe collection XP",
    }),
    statTriggers: (n) => ({
      title: `Talent Resonance · ${n}`,
      desc: `Unlock ${n} different stat-triggered talent${n > 1 ? "s" : ""}`,
      bonus: "Stat resonance XP",
    }),
    perfectStat: (n) => ({
      title: "Perfect 100",
      desc:
        n === 1
          ? "Collect a card with any stat at 100"
          : `Collect ${n} cards with any stat at 100`,
      bonus: "Legend milestone XP",
    }),
    level: (n) => ({
      title: `Level Milestone · Lv.${n}`,
      desc: `Reach Account Level ${n}`,
      bonus: "Unlocks level-up pack rewards",
    }),
  },
  ja: {
    draws: (n) => ({
      title: n === 1 ? "初開封" : `開封記録・${n}枚`,
      desc: `累計${n}枚のカードを獲得する`,
      bonus: "レベルアップ報酬の対象",
    }),
    uniqueRoles: (n, _rarity, fullRoster) => ({
      title:
        n === 1
          ? "最初の出会い"
          : fullRoster
            ? "全員コンプリート"
            : `図鑑収集・${n}名`,
      desc: `異なるVTuberを${n}名収集する`,
      bonus: "図鑑マイルストーン EXP",
    }),
    factions: (n) => ({
      title: n === 5 ? "全5所属制覇" : `所属コレクション・${n}`,
      desc: `${n}つの所属からカードを収集する`,
      bonus: "所属制覇 EXP",
    }),
    rarity: (n, r) => ({
      title: `${r ?? "R"}コレクター・${n}枚`,
      desc: `${r ?? "R"}カードを${n}枚獲得する`,
      bonus: `${r ?? "R"}収集ボーナス EXP`,
    }),
    extraOutfits: (n) => ({
      title: `別衣装コレクション・${n}枚`,
      desc: `別衣装のカードを${n}枚集める`,
      bonus: "衣装実績 EXP",
    }),
    statTriggers: (n) => ({
      title: `才能共鳴・${n}種`,
      desc: `${n}種類のステータス発動才能を解放する`,
      bonus: "共鳴ボーナス EXP",
    }),
    perfectStat: () => ({
      title: "カンスト達成",
      desc: "いずれかのステータスが100のカードを獲得する",
      bonus: "伝説達成 EXP",
    }),
    level: (n) => ({
      title: `レベル到達・Lv.${n}`,
      desc: `アカウントレベルがLv.${n}に到達する`,
      bonus: "レベルアップ報酬を解放",
    }),
  },
  ko: {
    draws: (n) => ({
      title: n === 1 ? "첫 개봉" : `수집가 여정 · ${n}장`,
      desc: `총 ${n}장의 카드를 획득합니다`,
      bonus: "레벨업 보상 팩 진행 반영",
    }),
    uniqueRoles: (n, _rarity, fullRoster) => ({
      title:
        n === 1
          ? "첫 번째 별빛"
          : fullRoster
            ? "전체 도감 완성"
            : `도감 수집 · ${n}명`,
      desc: `서로 다른 버튜버 ${n}명을 수집합니다`,
      bonus: "도감 수집 EXP",
    }),
    factions: (n) => ({
      title: n === 5 ? "5대 소속 제패" : `소속 수집 · ${n}곳`,
      desc: `${n}개 소속의 카드를 수집합니다`,
      bonus: "소속 수집 EXP",
    }),
    rarity: (n, r) => ({
      title: `${r ?? "R"} 컬렉터 · ${n}장`,
      desc: `${r ?? "R"} 등급 카드를 ${n}장 획득합니다`,
      bonus: `${r ?? "R"} 등급 수집 EXP`,
    }),
    extraOutfits: (n) => ({
      title: `추가 의상 · ${n}벌`,
      desc: `추가 의상이 포함된 카드를 ${n}장 수집합니다`,
      bonus: "의상 수집 EXP",
    }),
    statTriggers: (n) => ({
      title: `능력치 공명 · ${n}종`,
      desc: `능력치 발동 특성을 ${n}종 해금합니다`,
      bonus: "공명 보너스 EXP",
    }),
    perfectStat: () => ({
      title: "만점 스탯",
      desc: "능력치 하나 이상이 100인 카드를 획득합니다",
      bonus: "전설 달성 EXP",
    }),
    level: (n) => ({
      title: `레벨 달성 · Lv.${n}`,
      desc: `계정 레벨 ${n}에 도달합니다`,
      bonus: "레벨업 보상 팩 포함",
    }),
  },
};

export function formatAchievementCopy(
  def: AchievementDefinition,
  locale: LocaleCode,
): LocalizedAchievementCopy {
  const table = BY_CATEGORY_TEMPLATE[locale] ?? BY_CATEGORY_TEMPLATE.zh;
  return table[def.category](def.threshold, def.rarityTarget, def.id === "roles:all");
}

export function formatAchievementToast(
  ids: readonly string[],
  locale: LocaleCode,
  headerText: string,
  roleCount: number,
): string {
  const byId = new Map(buildAchievementCatalog(roleCount).map(def => [def.id, def]));
  const parts: string[] = [];
  let totalXp = 0;
  for (const id of ids.slice(0, 3)) {
    const def = byId.get(id);
    if (!def) continue;
    totalXp += ACHIEVEMENT_XP_BY_TIER[def.tier as AchievementTier];
    parts.push(formatAchievementCopy(def, locale).title);
  }
  const extra = ids.length > 3 ? ` +${ids.length - 3}` : "";
  if (parts.length === 0) return headerText;
  const sep = locale === "en" ? ": " : locale === "ko" ? ": " : "：";
  const xpUnit = locale === "en" ? "XP" : "EXP";
  return `${headerText}${sep}${parts.join(" · ")}${extra} (+${totalXp} ${xpUnit})`;
}
