import { ageLimitMonths, usesDebutScale } from "../src/engine/age-policy.ts";

const activities = new Set(["active", "hiatus", "graduated", "ended", "unknown"]);
const stages = new Set(["undisclosed", "unspecified", "ageless", "adult", "ancient", "unborn", "tensOfThousands"]);
const fields = new Set(["activity", "settingAgeMonths", "debutAgeMonths", "minimumAgeMonths", "pool", "stage", "epochs", "proportionalLifespan"]);
const maxWideMonths = 2 ** 39 - 1;
const month = (n) => Number.isSafeInteger(n) && n >= 0;

export function validateRoleAgeRules(rules, roster) {
  if (!rules || typeof rules !== "object" || Object.keys(rules).length !== roster.size) {
    throw new Error("Age catalogue must cover each roster ID exactly once");
  }
  for (const id of roster.keys()) {
    const rule = rules[id];
    const fail = (message) => { throw new Error(`${id}: ${message}`); };
    if (!rule || !activities.has(rule.activity) || Object.keys(rule).some(k => !fields.has(k))) fail("invalid age rule");
    if (rule.proportionalLifespan !== undefined && (rule.proportionalLifespan !== true || rule.debutAgeMonths === undefined)) fail("scaled lifespan needs a verified debut age");
    for (const field of ["settingAgeMonths", "debutAgeMonths", "minimumAgeMonths"]) {
      if (field in rule && !month(rule[field])) fail(`invalid ${field}`);
    }
    if (rule.epochs !== undefined && (!Array.isArray(rule.epochs) || rule.epochs.length > 16 || !rule.epochs.every(month))) fail("invalid save epochs");
    if (rule.stage !== undefined && !stages.has(rule.stage)) fail("invalid symbolic age");
    if (rule.minimumAgeMonths !== undefined && (rule.minimumAgeMonths >= 0x10000000 || rule.stage !== undefined)) fail("invalid lower-bound stage");
    const cap = rule.activity === "active" ? rule.settingAgeMonths : undefined;
    const symbolic = rule.stage !== undefined || rule.minimumAgeMonths !== undefined;
    if (cap !== undefined && (symbolic || cap > maxWideMonths)) fail("invalid active age cap");
    if (rule.pool === undefined) continue;
    if (!Array.isArray(rule.pool) || !rule.pool.length) fail("missing age pool");
    let previous = -1;
    for (const span of rule.pool) {
      if (!Array.isArray(span) || span.length !== 2 || !span.every(month)) fail("invalid month span");
      const [lo, hi] = span;
      if (hi < lo || lo <= previous) fail("age spans must be ordered and disjoint");
      if (hi > maxWideMonths && !rule.epochs?.some(origin => Math.max(lo, maxWideMonths + 1) >= origin && hi - origin < 0x04000000)) fail("age outside the tuple and role save epochs");
      previous = hi;
    }
  }
  return rules;
}

export function compileRoleAgeRules(rules, roster) {
  validateRoleAgeRules(rules, roster);
  return Object.fromEntries(Object.entries(rules).map(([id, rule]) => {
    const { activity, settingAgeMonths, debutAgeMonths, epochs } = rule;
    const limit = ageLimitMonths(rule);
    if (limit > maxWideMonths) throw new Error(`${id}: draw range is too large to save`);
    return [id, {
      activity, settingAgeMonths, debutAgeMonths, epochs,
      ...(usesDebutScale(rule) ? { proportionalLifespan: true } : {}),
      pool: [[0, limit]],
    }];
  }));
}
