import { useEffect, useMemo, useState } from "react";
import {
  Badge,
  Button,
  Dialog,
  EmptyState,
  FilterChip,
  InlineAlert,
  SearchInput,
} from "@tcrn/ui-react/approved";
import { listOshiSelectableRoles, type GenderFilter } from "../engine";
import { formatBranchLabel, resolveCharacterName, useI18n } from "../i18n";
import type { FactionWalletId, RoleIndexEntry } from "../lib/content-types";

const FACTION_OPTIONS: readonly FactionWalletId[] = [
  "NIJISANJI",
  "hololive",
  "VSPO!",
  "psplive",
  "繁星",
];

const MAX_RENDERED_ROLES = 80;

export function OshiPickDialog({
  open,
  onOpenChange,
  roles,
  streamerMode,
  initialRoleNum,
  onSelect,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  roles: readonly RoleIndexEntry[];
  streamerMode: boolean;
  initialRoleNum?: number | null;
  onSelect: (roleNum: number) => void;
}) {
  const { locale, dict } = useI18n();
  const [search, setSearch] = useState("");
  const [wallet, setWallet] = useState<string>("");
  const [sex, setSex] = useState<GenderFilter>("all");
  const [pickedRoleNum, setPickedRoleNum] = useState<number | null>(
    initialRoleNum ?? null,
  );

  useEffect(() => {
    if (open) {
      setPickedRoleNum(initialRoleNum ?? null);
    }
  }, [initialRoleNum, open]);

  const filtered = useMemo(
    () =>
      listOshiSelectableRoles(roles, {
        streamerMode,
        search,
        wallet: wallet || undefined,
        sex,
      }),
    [roles, search, sex, streamerMode, wallet],
  );

  const visibleRoles = useMemo(
    () => filtered.slice(0, MAX_RENDERED_ROLES),
    [filtered],
  );

  const validSelected = useMemo(() => {
    if (pickedRoleNum === null) return null;
    return filtered.find((r) => r.roleNum === pickedRoleNum) ?? null;
  }, [filtered, pickedRoleNum]);

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      surface="panel"
      size="lg"
      title={dict.drawStudio.oshiModal.title}
      subtitle={dict.drawStudio.oshiModal.subtitle}
      closeLabel={dict.drawStudio.closeDialog}
    >
      <div className="av-dialog-stack">
        {streamerMode && (
          <InlineAlert tone="warning">
            {dict.drawStudio.oshiModal.streamerHint}
          </InlineAlert>
        )}

        <div className="av-oshi-filters">
          <div className="av-field-col" data-tcrn-field-column="">
            <SearchInput
              fill
              shortcut={false}
              value={search}
              aria-label={dict.drawStudio.oshiModal.searchAria}
              placeholder={dict.drawStudio.oshiModal.searchPlaceholder}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="av-chip-row">
            <FilterChip
              variant="primary"
              selected={wallet === ""}
              onClick={() => setWallet("")}
            >
              {dict.drawStudio.oshiModal.allFactions}
            </FilterChip>
            {FACTION_OPTIONS.map((w) => (
              <FilterChip
                key={w}
                variant="primary"
                selected={wallet === w}
                onClick={() => setWallet(w)}
              >
                {dict.packLabels.factions[w]}
              </FilterChip>
            ))}
          </div>

          <div className="av-chip-row">
            {(["all", "f", "m"] as const).map((g) => (
              <FilterChip
                key={g}
                variant="subtle"
                selected={sex === g}
                onClick={() => setSex(g)}
              >
                {g === "all"
                  ? dict.drawStudio.genderAll
                  : g === "f"
                    ? dict.drawStudio.genderFemale
                    : dict.drawStudio.genderMale}
              </FilterChip>
            ))}
            <Badge tone="neutral">
              {dict.drawStudio.oshiModal.eligibleCount}: {filtered.length}
            </Badge>
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState title={dict.drawStudio.oshiModal.emptyResult} />
        ) : (
          <div className="av-oshi-grid" role="listbox" aria-label={dict.drawStudio.oshiModal.title}>
            {visibleRoles.map((role) => {
              const display = resolveCharacterName(role.names, locale);
              const isSelected = validSelected?.roleNum === role.roleNum;
              return (
                <button
                  key={role.roleNum}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className={
                    isSelected
                      ? "av-oshi-item av-oshi-item--selected"
                      : "av-oshi-item"
                  }
                  onClick={() => setPickedRoleNum(role.roleNum)}
                >
                  <span className="av-oshi-item__name">{display}</span>
                  <span className="av-oshi-item__meta">
                    {dict.packLabels.factions[role.primaryWallet]}
                    {role.branches[0] ? ` · ${formatBranchLabel(role.branches[0], locale)}` : ""}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <div className="av-dialog-actions">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            {dict.drawStudio.closeDialog}
          </Button>
          <Button
            variant="primary"
            disabled={!validSelected}
            onClick={() => {
              if (!validSelected) return;
              onSelect(validSelected.roleNum);
              onOpenChange(false);
            }}
          >
            {dict.drawStudio.oshiModal.confirmPick}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
