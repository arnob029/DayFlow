// Applies the saved theme before first paint to avoid a flash of the wrong theme.
// Kept as an external file so the production CSP needs no 'unsafe-inline'.
(function () {
  var theme = 'system'
  try {
    var saved = window.localStorage.getItem('dayflow:v1:theme')
    if (saved === 'light' || saved === 'dark' || saved === 'system') theme = saved
  } catch (e) {
    // Storage unavailable: fall back to the system preference.
  }
  var prefersDark =
    !!window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
  var dark = theme === 'dark' || (theme === 'system' && prefersDark)
  document.documentElement.classList.toggle('dark', dark)
})()
