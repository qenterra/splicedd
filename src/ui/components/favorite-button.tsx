import Hint from "./hint";
import { t } from "../../i18n";
import { Heart } from "lucide-react";
import { toast } from "@heroui/react";
import { toggleFavoritePack, toggleFavoriteSample, useFavorites } from "../../favorites";
import type { SpliceSample, SpliceSamplePack } from "../../splice/api";

type Props = { kind: "pack", item: SpliceSamplePack } | { kind: "sample", item: SpliceSample };

export default function FavoriteButton(props: Props) {
  const favorites = useFavorites();
  const selected = (props.kind == "pack" ? favorites.packs : favorites.samples).some(x => x.uuid == props.item.uuid);
  async function toggle() {
    try {
      if (props.kind == "pack") await toggleFavoritePack(props.item);
      else await toggleFavoriteSample(props.item);
    } catch {
      toast.danger(t("Couldn't save favorites"), { description: t("Please try again.") });
    }
  }
  return <Hint label={t(selected ? "Remove from favorites" : "Add to favorites")}><button type="button" data-draggable="false" aria-pressed={selected}
    aria-label={`${t(selected ? "Remove from favorites" : "Add to favorites")}: ${props.item.name}`}
    onClick={() => void toggle()}
    className={`sample-action flex size-9 items-center justify-center rounded-full cursor-pointer hover:bg-surface-tertiary ${selected ? "text-accent" : "text-muted"}`}>
    <Heart className="size-4" fill={selected ? "currentColor" : "none"} />
  </button></Hint>;
}
