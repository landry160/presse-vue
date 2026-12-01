import type { Item } from "./types";
import { KIND, fileTypeLabel, titleOf } from "./format";

/** Minuscules et sans accents : « Épargne » se trouve en tapant « epargne ». */
export const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** L'élément correspond-il à la recherche ? Tous les mots doivent se retrouver (titre, texte, nom, type). */
export function matches(it: Item, query: string): boolean {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = fold([
    titleOf(it), it.name || "", (it.text || "").slice(0, 20000), KIND[it.kind].label,
    it.kind === "file" ? fileTypeLabel(it.mime, it.name || "") : "",
  ].join(" "));
  return words.every((w) => hay.includes(w));
}

/** Ordre affiché : les épinglés d'abord, puis le plus récent en haut. */
export const ordered = (items: Item[]) => [...items.filter((i) => i.pinned), ...items.filter((i) => !i.pinned)];
