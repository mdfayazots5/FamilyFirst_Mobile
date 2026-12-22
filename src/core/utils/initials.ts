/**
 * Initials for an avatar (FF-173): the first letter of the first name, plus the first letter of the last word when
 * there is more than one. Text in brackets is ignored ("Rahul Sharma (Family Admin)" -> "RS"). Never empty: with
 * no usable name it uses the first letter of `fallback` (for example the role), else "U".
 */
const hasLetterOrDigit = (word: string) => /[\p{L}\p{N}]/u.test(word);
const firstLetter = (word: string) => {
  const match = Array.from(word).find((character) => /[\p{L}\p{N}]/u.test(character));
  return match ? match.toLocaleUpperCase() : '';
};

export function initialsOf(name?: string | null, fallback?: string | null): string {
  const cleaned = (name ?? '')
    .replace(/[([{][^)\]}]*[)\]}]/g, ' ') // (Family Admin), [Teacher], {x}
    .replace(/[([{].*$/, ' '); // an unclosed bracket and everything after it
  const words = cleaned.split(/\s+/).filter(hasLetterOrDigit);
  if (words.length === 0) return firstLetter(fallback ?? '') || 'U';
  if (words.length === 1) return firstLetter(words[0]);
  return `${firstLetter(words[0])}${firstLetter(words[words.length - 1])}`;
}
