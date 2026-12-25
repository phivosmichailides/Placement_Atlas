/* Runs before the page is drawn, so the text does not change size in front of the person. */
import { followTextSize } from './text-size.js';

followTextSize();
document.addEventListener('visibilitychange', () => { if (!document.hidden) followTextSize(); });   // back from Settings
