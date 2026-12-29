/** a page of the story as subtitles: one sentence each, long ones divided where they breathe */
export function subtitles(text: string): string[] {
  const out: string[] = [];
  for (const s of text.match(/.+?[.?!][”’]?(?=\s+[^a-z\s]|$)|.+$/g) ?? []) {
    const line = s.trim(), last = out.at(-1);
    // an initial or “c.” is not the end of a sentence, and a very short one stays with the one before
    if (last && (/(^|\s)(\p{Lu}|Dr|c)\.$/u.test(last) || last.length + line.length < 58)) out[out.length - 1] = `${last} ${line}`; else out.push(line);
  }
  return out.flatMap(function cut(l: string): string[] {
    if (l.length <= 104) return [l]; let best = -1;
    const look = (re: RegExp, off: number) => { for (const m of l.matchAll(re)) { const at = m.index + off; if (/\d,$/.test(l.slice(0, at)) && /^ \d/.test(l.slice(at))) continue; if (at > 24 && l.length - at > 24 && (best < 0 || Math.abs(at - l.length / 2) < Math.abs(best - l.length / 2))) best = at; } };
    look(/[,;:] /g, 1); if (best < 0 || Math.min(best, l.length - best) < 32) look(/ (?:and|but|that|which|because|with|was|when|if|where|by|to|for|in) /g, 0);
    return best < 0 ? [l] : [...cut(l.slice(0, best)), ...cut(l.slice(best + 1))];
  });
}
