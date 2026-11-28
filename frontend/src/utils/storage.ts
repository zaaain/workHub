/** Safe wrapper around localStorage for non-sensitive UI preferences only (never tokens). */
export const prefs = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(`workhub.${key}`);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      localStorage.setItem(`workhub.${key}`, value);
    } catch {
      /* storage unavailable (private mode) */
    }
  },
};
