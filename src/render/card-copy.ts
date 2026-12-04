import type { FrozenCardRecord } from "../engine/types";
import type { CardText } from "../lib/card-localization";
import type { RoleDetailEntry, SharedBasePack } from "../lib/content-types";
import { resolveCardWish } from "./card-wish";

export function resolveCardCopy(card: FrozenCardRecord, detail: RoleDetailEntry, shared: SharedBasePack, text: CardText) {
  const outfit = detail.dna.outfits[card.outfitIdx] ?? detail.dna.outfits[0];
  const act = shared.actions.find(x => x.actId === card.actId);
  const scene = shared.scenes.find(x => x.sceneId === card.sceneId);
  return {
    edition: outfit ? text(`outfit.${detail.roleNum}.${outfit.id}`, outfit.name) : "",
    activity: act ? text(`action.${act.actId}.name`, act.name) : "—",
    location: scene ? text(`scene.${scene.sceneId}.name`, scene.name) : "—",
    sceneCode: scene?.code ?? detail.dna.defaultScene ?? "stage",
    wish: text(`wish.${card.wishId}`, resolveCardWish(card.wishId, detail, shared)),
  };
}
