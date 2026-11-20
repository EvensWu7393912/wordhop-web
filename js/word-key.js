/** Preserve legacy English save keys; isolate homographs in other languages. */
export function wordKey(entry) {
  return !entry.language || entry.language === 'en' ? entry.word : `${entry.language}:${entry.word}`;
}
