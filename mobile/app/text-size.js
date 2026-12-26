/* Follows the iPhone's own text size setting (Settings, Display & Brightness, Text Size). The page's sizes are in
 * pixels, which ignore that setting, so read how large the phone wants its body text and enlarge every size to match. */
const NORMAL = 17;   // the iPhone's body text at its standard setting, in pixels
// 23px is the largest of the seven ordinary sizes on the slider: 23/17 is 135%. The five accessibility sizes above it
// go to 312%, where a phone-width header or card no longer holds a word per line. Those people get 135% plus pinch zoom.
export const LARGEST = 135;

/** The percentage for a body text size. Never below 100: much of the page is already small at its normal size. */
export const percentFor = size => Number.isFinite(size) ? Math.round(Math.min(LARGEST, Math.max(100, size / NORMAL * 100))) : 100;

export function followTextSize(root = document.documentElement) {
  // Android's web view already enlarges text by itself, and doing it here too would do it twice.
  if (!CSS.supports('font', '-apple-system-body')) return;
  const probe = document.createElement('span'); probe.hidden = true;
  probe.style.cssText = 'font:-apple-system-body;-webkit-text-size-adjust:100%';   // measured without our own enlargement
  root.append(probe); const percent = percentFor(parseFloat(getComputedStyle(probe).fontSize)); probe.remove();
  if (root.style.getPropertyValue('--atlas-text') === String(percent / 100)) return;
  root.style.setProperty('-webkit-text-size-adjust', `${percent}%`); root.style.setProperty('--atlas-text', percent / 100);
  root.toggleAttribute('data-atlas-large-text', percent > 100);
}
