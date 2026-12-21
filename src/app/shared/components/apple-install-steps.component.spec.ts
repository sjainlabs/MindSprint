import { shareButtonPlace } from './apple-install-steps.component';
import { inAppBrowser } from '../device';

const iphone = (v: number) => `Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/${v}.0 Mobile/15E148 Safari/604.1`;

describe('Get the app on devices that cannot install from a button', () => {
  it('points at Share where each browser has it', () => {
    expect(shareButtonPlace(iphone(18), 5)).toBe('iphone-bottom');
    expect(shareButtonPlace(iphone(26), 5)).toBe('iphone-menu');
    expect(shareButtonPlace('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15', 5)).toBe('top-right');
    expect(shareButtonPlace('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) CriOS/131.0 Mobile Safari/604.1', 5)).toBe('top-right');
    expect(shareButtonPlace('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) FxiOS/131.0 Mobile Safari/604.1', 5)).toBe('none');
  });

  it('knows a browser inside another app', () => {
    expect(inAppBrowser('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148 Instagram 350.0')).toBe(true);
    expect(inAppBrowser('Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP2A; wv) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/480.0;]')).toBe(true);
    expect(inAppBrowser('Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36')).toBe(true);
    expect(inAppBrowser(iphone(18))).toBe(false);
    expect(inAppBrowser('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36')).toBe(false);
  });
});
