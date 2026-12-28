const KEY = 26; // ms a character
const COMMA = 150; // and a breath after these
const STOP = 300;

/** When each character is typed, in ms from the start: quicker than reading, with a breath where a person would take one. */
export function typingTimes(text: string): number[] {
  let at = 0;
  return Array.from(text).map((_, i, all) => {
    const said = /["”'’]/.test(all[i - 1] ?? "") ? all[i - 2] : all[i - 1]; // a quote after a mark belongs to it
    if (all[i] === " ") at += /[.!?]/.test(said ?? "") ? STOP : /[,;:]/.test(said ?? "") ? COMMA : 0;
    return (at += KEY);
  });
}

/** How many characters are there after `ms`. */
export const typedBy = (times: number[], ms: number) => {
  const next = times.findIndex((time) => time > ms);
  return next < 0 ? times.length : next;
};
