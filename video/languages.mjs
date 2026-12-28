/** The languages the film is made in. */
export const LANGUAGES = ["ar", "en"];

/** Takes the languages out of the words typed after a script. When none is named, the script does them all. */
export function spoken(given) {
  const named = LANGUAGES.filter((language) => given.includes(language));
  return { languages: named.length ? named : LANGUAGES, rest: given.filter((word) => !LANGUAGES.includes(word)) };
}
