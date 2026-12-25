/* Runs before first paint. Follows the choice made in the pharmacy app (read only) unless one was made here. */
(function () {
  var t = null;
  try { t = localStorage.getItem('atlas-pathways-theme') || localStorage.getItem('oriel-desk-theme-v1'); } catch (e) { /* storage unavailable */ }
  if (t !== 'dark' && t !== 'light') t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  document.documentElement.dataset.theme = t;
  // The browser's own bar follows the page: the same two colours as --bg in styles.css.
  var bar = document.querySelector('meta[name=theme-color]'); if (bar) bar.content = t === 'dark' ? '#17191b' : '#f5f5f2';
})();
