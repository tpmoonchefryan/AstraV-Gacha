import { useEffect, useState } from "react";
import { Dialog, FilterChip, InlineAlert, Text } from "@tcrn/ui-react/approved";
import type { RoleDetailEntry, RoleIndexEntry } from "../../../src/lib/content-types";
import type { PortalCopy, PortalLocale } from "../i18n/portal-copy";
import { formatRoleDisplayName, formatRoleSecondaryName } from "../lib/role-display";
import { PixelSprite } from "./PixelSprite";

export interface RosterInspectRequest {
  entry: RoleIndexEntry;
  detail: RoleDetailEntry;
  initialOutfitId?: string;
}

export interface PixelZoomDialogProps {
  copy: PortalCopy;
  locale: PortalLocale;
  inspectRequest: RosterInspectRequest | null;
  onClose: () => void;
  getOutfitName: (roleNum: number, outfitId: string, fallback: string) => string;
}

export function PixelZoomDialog({
  copy,
  locale,
  inspectRequest,
  onClose,
  getOutfitName,
}: PixelZoomDialogProps) {
  const [zoomOutfitId, setZoomOutfitId] = useState<string>("orig");
  const [zoomPoseId, setZoomPoseId] = useState<number>(0);

  useEffect(() => {
    if (!inspectRequest) return;
    setZoomOutfitId(
      inspectRequest.initialOutfitId ?? inspectRequest.detail.dna.outfits[0]?.id ?? "orig",
    );
    setZoomPoseId(0);
  }, [inspectRequest]);

  return (
    <Dialog
      open={Boolean(inspectRequest)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      surface="stage"
      size="md"
      title={
        inspectRequest
          ? formatRoleDisplayName(inspectRequest.entry.names, locale)
          : copy.roster.zoomTitle
      }
      subtitle={
        inspectRequest
          ? [
              `${copy.roster.zoomTitle} · #${String(inspectRequest.entry.roleNum).padStart(3, "0")}`,
              formatRoleSecondaryName(inspectRequest.entry.names, locale),
            ]
              .filter(Boolean)
              .join(" · ")
          : undefined
      }
      closeLabel={copy.roster.close}
    >
      {inspectRequest && (
        <div className="ap-zoom-body" data-testid="portal-zoom-dialog">
          <div className="ap-zoom-stage">
            <PixelSprite
              role={inspectRequest.detail.dna}
              outfitId={zoomOutfitId}
              poseId={zoomPoseId}
              size={216}
              eager
              label={formatRoleDisplayName(inspectRequest.entry.names, locale)}
            />
          </div>

          {inspectRequest.entry.isSensitive && (
            <InlineAlert tone="warning">{copy.roster.streamerHiddenNote}</InlineAlert>
          )}

          <div className="ap-zoom-group">
            <Text size="caption">{copy.roster.poseLabel}</Text>
            <div className="ap-chip-row">
              {copy.roster.poses.map((pose) => (
                <FilterChip
                  key={pose.id}
                  variant="subtle"
                  selected={zoomPoseId === pose.id}
                  onClick={() => setZoomPoseId(pose.id)}
                >
                  {pose.label}
                </FilterChip>
              ))}
            </div>
          </div>

          <div className="ap-zoom-group">
            <Text size="caption">
              {inspectRequest.detail.dna.outfits.length} {copy.roster.outfitsUnit}
            </Text>
            <div className="ap-zoom-outfits">
              {inspectRequest.detail.dna.outfits.map((outfit, idx) => {
                const label = getOutfitName(inspectRequest.entry.roleNum, outfit.id, outfit.name);
                const active = outfit.id === zoomOutfitId;
                return (
                  <button
                    key={outfit.id}
                    type="button"
                    className={`ap-outfit-cell ap-outfit-cell--stage ${active ? "is-active" : ""}`}
                    onClick={() => setZoomOutfitId(outfit.id)}
                  >
                    <span className="ap-outfit-cell__order ap-mono">{idx + 1}</span>
                    <PixelSprite
                      role={inspectRequest.detail.dna}
                      outfitId={outfit.id}
                      poseId={0}
                      size={56}
                      eager
                    />
                    <span className="ap-outfit-cell__label">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </Dialog>
  );
}
