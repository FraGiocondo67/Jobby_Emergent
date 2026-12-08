/**
 * Formato compatto per i namespace (Blocco 20b+): ogni foglia è una tupla
 * [it, en, de, fr, ru], così le 5 traduzioni stanno affiancate e tsc
 * rifiuta una voce con una lingua mancante.
 */
import { LANGS, type Lang } from './langs'

export type T5 = readonly [it: string, en: string, de: string, fr: string, ru: string]
export interface Tree {
  [key: string]: T5 | Tree
}

export function defineNs<T extends Tree>(tree: T): T {
  return tree
}

function isLeaf(v: T5 | Tree): v is T5 {
  return Array.isArray(v)
}

/** Estrae dall'albero le stringhe di una lingua. */
export function pickLang(tree: Tree, lang: Lang): Record<string, unknown> {
  const i = LANGS.indexOf(lang)
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(tree)) out[k] = isLeaf(v) ? v[i] : pickLang(v, lang)
  return out
}
