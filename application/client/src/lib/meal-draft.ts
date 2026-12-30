// The meal form lived only in component state, so a reload, the back button or following "Set up a plan" after a
// refused save threw away everything typed. sessionStorage keeps it for this tab only; it is cleared on save,
// discard and sign-out. The photo itself is not kept.
import type { PerHundredGramMacros } from '@/types/api'

const KEY = 'nutrilens:meal-draft'

export interface MealDraft<Items> {
  userId: string
  source: string
  items: Items
  // Per-100 g values behind each row, so changing the grams still rescales after a reload.
  links?: (PerHundredGramMacros | null)[]
}

export function readMealDraft<Items>(userId: string): MealDraft<Items> | null {
  try {
    const draft = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as MealDraft<Items> | null
    return draft && draft.userId === userId && Array.isArray(draft.items) && draft.items.length > 0 ? draft : null
  } catch {
    return null
  }
}

export function writeMealDraft<Items>(draft: MealDraft<Items>): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(draft))
  } catch {
    /* storage blocked or full: the form still works, it just is not kept */
  }
}

export function clearMealDraft(): void {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    /* see writeMealDraft */
  }
}
