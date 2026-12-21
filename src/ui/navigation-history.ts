/** Immutable history used when opening a pack or its creator. */
export function rememberPage<T>(history: readonly T[], current: T): T[] {
  return [...history, current];
}

export function previousPage<T>(history: readonly T[]): { page: T | undefined, history: T[] } {
  return { page: history.at(-1), history: history.slice(0, -1) };
}
