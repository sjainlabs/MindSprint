import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { SwPush } from '@angular/service-worker';
import { of } from 'rxjs';
import { RemindersService, isAppleMobile } from './reminders.service';

describe('RemindersService', () => {
  const sub = { endpoint: 'https://push.example/abc', toJSON: () => ({ endpoint: 'https://push.example/abc', keys: { p256dh: 'k', auth: 'a' } }) };

  function setup(opts: { enabled?: boolean; current?: unknown } = {}) {
    const push = {
      isEnabled: opts.enabled ?? true,
      subscription: of(opts.current ?? null),
      requestSubscription: vi.fn().mockResolvedValue(sub),
      unsubscribe: vi.fn().mockResolvedValue(undefined),
    };
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: SwPush, useValue: push }],
    });
    vi.stubGlobal('Notification', { permission: 'default' });
    vi.stubGlobal('PushManager', function PushManager() {});
    // A browser that can run the app's service worker
    Object.defineProperty(navigator, 'serviceWorker', { value: {}, configurable: true });
    return { service: TestBed.inject(RemindersService), http: TestBed.inject(HttpTestingController), push };
  }

  afterEach(() => {
    vi.unstubAllGlobals();
    delete (navigator as unknown as Record<string, unknown>)['serviceWorker'];
  });

  it('is off until turned on, then sends the subscription and time zone to the server', async () => {
    const { service, http, push } = setup();
    const loading = service.load();
    http.expectOne((r) => r.url.endsWith('/notifications/public-key')).flush({ publicKey: 'BKey' });
    await loading;
    expect(service.state()).toBe('off');

    const turningOn = service.turnOn();
    await vi.waitFor(() => expect(push.requestSubscription).toHaveBeenCalledWith({ serverPublicKey: 'BKey' }));
    const saved = http.expectOne((r) => r.url.endsWith('/notifications/subscribe'));
    expect(saved.request.body.subscription.endpoint).toBe('https://push.example/abc');
    expect(typeof saved.request.body.timeZone).toBe('string');
    saved.flush({ subscribed: true });
    await turningOn;
    expect(service.state()).toBe('on');
  });

  it('says reminders are switched off when the server has no key', async () => {
    const { service, http } = setup();
    const loading = service.load();
    http.expectOne((r) => r.url.endsWith('/public-key')).flush({ publicKey: null });
    await loading;
    expect(service.state()).toBe('server-off');
  });

  it('shows on for a device that already subscribed, and turns off on the server too', async () => {
    const { service, http, push } = setup({ current: sub });
    const loading = service.load();
    http.expectOne((r) => r.url.endsWith('/public-key')).flush({ publicKey: 'BKey' });
    await loading;
    expect(service.state()).toBe('on');
    const turningOff = service.turnOff();
    await vi.waitFor(() => http.expectOne((r) => r.url.endsWith('/notifications/unsubscribe')).flush({ subscribed: false }));
    await turningOff;
    expect(push.unsubscribe).toHaveBeenCalled();
    expect(service.state()).toBe('off');
  });

  it('recognises iPads that call themselves a Mac', () => {
    expect(isAppleMobile({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', maxTouchPoints: 5 })).toBe(true);
    expect(isAppleMobile({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', maxTouchPoints: 0 })).toBe(false);
    expect(isAppleMobile({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', maxTouchPoints: 5 })).toBe(true);
  });
});
