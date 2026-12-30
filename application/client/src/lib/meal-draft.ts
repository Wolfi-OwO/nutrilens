// The meal form lived only in component state, so a reload, the back button or following "Set up a plan" after a
// refused save threw away everything typed. sessionStorage keeps it for this tab only; it is cleared on save,
// discard and sign-out. The photo itself is not kept.
import type { PerHundredGramMacros } from '@/types/api'

const KEY = 'nutrilens:meal-draft'

export interface MealDraft<Items> {
  source: string
  items: Items
  // Per-100 g values behind each row, so changing the grams still rescales after a reload.
  links?: (PerHundredGramMacros | null)[]
}

// One key per account, so a second person in the same tab never sees the first one's meal.
export function readMealDraft<Items>(userId: string): MealDraft<Items> | null {
  try {
    const draft = JSON.parse(sessionStorage.getItem(`${KEY}:${userId}`) ?? 'null') as MealDraft<Items> | null
    return draft && Array.isArray(draft.items) && draft.items.length > 0 ? draft : null
  } catch {
    return null
  }
}

export function writeMealDraft<Items>(userId: string, draft: MealDraft<Items>): void {
  try {
    sessionStorage.setItem(`${KEY}:${userId}`, JSON.stringify(draft))
  } catch {
    /* storage blocked or full: the form still works, it just is not kept */
  }
}

export function clearMealDraft(): void {
  try {
    for (const key of Object.keys(sessionStorage)) if (key.startsWith(KEY)) sessionStorage.removeItem(key)
  } catch {
    /* see writeMealDraft */
  }
}
