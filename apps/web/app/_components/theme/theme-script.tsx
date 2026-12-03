/**
 * Runs before first paint so the chosen theme never flashes.
 * Order: explicit user choice (localStorage) → operating system preference → light.
 * Key matches ThemeToggle and must not change without migrating stored values.
 */
const THEME_BOOT = `(function(){try{var s=localStorage.getItem('mediasswint-theme');var d=s==='dark'||s==='light'?s:(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');document.documentElement.dataset.theme=d;}catch(e){document.documentElement.dataset.theme='light';}})();`;

export function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />;
}
