import { knownWithoutSpeechService as k } from './speech-recognition-availability';

const b = (...x: string[]) => x.map((brand) => ({ brand }));
const cases: Array<[string, boolean, Parameters<typeof k>[0]]> = [
  ['Pi Chromium (brands)', true, { userAgent: 'Mozilla/5.0 (X11; Linux aarch64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36', userAgentData: { brands: b('Chromium', 'Not?A_Brand'), mobile: false } }],
  ['Pi Chromium (UA only)', true, { userAgent: 'Mozilla/5.0 (X11; Linux aarch64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36' }],
  ['Pi 32-bit (UA only)', true, { userAgent: 'Mozilla/5.0 (X11; Linux armv7l) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36' }],
  ['Google Chrome Mac', false, { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/130 Safari/537.36', userAgentData: { brands: b('Google Chrome', 'Chromium', 'Not?A_Brand'), mobile: false } }],
  ['Edge Windows', false, { userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/130 Safari/537.36 Edg/130', userAgentData: { brands: b('Microsoft Edge', 'Chromium'), mobile: false } }],
  ['Brave desktop', true, { userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/130 Safari/537.36', userAgentData: { brands: b('Brave', 'Chromium'), mobile: false } }],
  ['Android Chrome', false, { userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/130 Mobile Safari/537.36', userAgentData: { brands: b('Google Chrome', 'Chromium'), mobile: true } }],
  ['Android Samsung/Chromium', false, { userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/130 Mobile Safari/537.36', userAgentData: { brands: b('Chromium'), mobile: true } }],
  ['iPhone Safari', false, { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Mobile/15E148 Safari/604.1' }],
  ['Chromebook ARM (UA only)', false, { userAgent: 'Mozilla/5.0 (X11; CrOS aarch64 15633.69.0) Chrome/130 Safari/537.36' }],
  ['Mac Safari', false, { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/18.0 Safari/605.1.15' }],
];

describe('knownWithoutSpeechService', () => {
  for (const [name, want, nav] of cases) {
    it(`${name}: ${want ? 'no speech service' : 'mic offered'}`, () => expect(k(nav)).toBe(want));
  }
});
