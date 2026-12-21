/** iPhones, and iPads, which call themselves a Mac but have a touch screen */
export const isAppleMobile = (nav: Pick<Navigator, 'userAgent' | 'maxTouchPoints'> = navigator): boolean =>
  /iPad|iPhone|iPod/.test(nav.userAgent) || (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1);

/** Opened from the home screen rather than in a browser tab */
export const isInstalled = (): boolean =>
  window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

/**
 * A browser inside another app (Facebook, Instagram, the Google app, LinkedIn, Snapchat, an Android
 * web view...). These can't add the app to the home screen, so "Get the app" sends people to a real browser.
 * WhatsApp opens links in Safari's or Chrome's own view, which this can't tell apart from the browser.
 */
export const inAppBrowser = (userAgent: string = navigator.userAgent): boolean =>
  /FBAN|FBAV|FB_IAB|Instagram|Line\/|Snapchat|GSA\/|LinkedInApp|MicroMessenger|Twitter|; wv\)/i.test(userAgent);

/** Android, where a link can ask Chrome to open a page */
export const isAndroid = (userAgent: string = navigator.userAgent): boolean => /Android/i.test(userAgent);
