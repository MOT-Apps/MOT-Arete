/**
 * The address of the live MOT Arete website.
 *
 * GitHub Pages publishes this repo at a case-sensitive path. The lowercase
 * address https://mot-apps.github.io/mot-arete returns a 404. The address
 * below is the one GitHub actually serves (the same pages as main).
 */
export const ARETE_URL = 'https://mot-apps.github.io/MOT-Arete/';

/** Marble background used by the website, so the shell matches while the page loads. */
export const PAPER = '#f4f1ea';

/** Deep blue used for the Arete wordmark. */
export const INK = '#1f3a6e';

const ARETE_ORIGIN = 'https://mot-apps.github.io';

/**
 * True when a navigation should stay inside the app.
 * Blank pages, file downloads and the Arete site itself are allowed.
 * Anything else (a stray link off the site) is refused.
 */
export function isAreteUrl(url: string): boolean {
  if (!url || url.startsWith('about:') || url.startsWith('blob:') || url.startsWith('data:')) {
    return true;
  }
  try {
    return new URL(url).origin === ARETE_ORIGIN;
  } catch {
    return false;
  }
}
