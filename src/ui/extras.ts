/** Extra sections for the shared sheets, kept out of `ui.ts` so that several people can add to one sheet at once. */
export function extend(label: string, sheet: HTMLElement): void {
  if (label !== 'How to play') return;
  const how = sheet.querySelector('.how'); if (!how) return;
  how.querySelector('.stats')?.insertAdjacentHTML('beforebegin', `<p class="spirit-how"><strong>Fighting spirit</strong> is the thin gold bar under your health. It fills as you take hits, and faster when you counter or parry. Once it is full, the ultimate button does one of two things. While you are being hit, you break free. On your feet, you ignite: for six seconds you hit harder, recover energy faster and win back health with every hit. If your ultimate is ready, the button fires that first.</p>`);
}
