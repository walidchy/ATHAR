/**
 * When each phrase of the narration is on screen, and when each of its words is said, in seconds of the film.
 *
 * @typedef {{ word: string, from: number, to: number }} Word
 * @typedef {{ line: string, from: number, to: number, words: Word[] }} Phrase
 * @param {{ id: string, at: number, text: string[] }[]} lines script.json
 * @param {Record<string, number[][]>} heard words.json: the start and the end of every word of a line
 * @returns {Phrase[]}
 */
export function captions(lines, heard) {
  const phrases = lines.flatMap(({ id, at, text }) => {
    let n = 0;
    return text.map((phrase) => {
      const words = phrase.split(" ").map((word) => {
        const [from, to] = heard[id][n++];
        return { word, from: at + from, to: at + to };
      });
      return { line: id, from: words[0].from - 0.08, to: words[words.length - 1].to, words };
    });
  });
  // a phrase stays until the next one, or long enough to be read when nothing follows
  return phrases.map((phrase, i) => ({ ...phrase, to: Math.min(phrase.to + 0.7, phrases[i + 1]?.from ?? Infinity) }));
}
