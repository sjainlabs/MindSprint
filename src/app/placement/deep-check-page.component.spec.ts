import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { DeepCheckView, PlacementService } from '../services/placement.service';
import { DeepCheckPageComponent } from './deep-check-page.component';

const question = { id: 'd1-fractions', prompt: 'What is 1/2 + 1/4?', type: 'short_text' as const, placeholder: '', layout: 'horizontal' as const, metadata: {}, strand: 'Fractions' };
const areas = [{ area: 'Fractions', placed: 6 }, { area: 'Divide', placed: 3 }];
const idle: DeepCheckView = { areas, placedTotal: 9, check: null };
const running: DeepCheckView = { areas, placedTotal: 9, check: { area: 'Fractions', status: 'in-progress', asked: 0, total: 6, question, lastCorrect: null, confirmed: [], toPractise: [] } };
const done: DeepCheckView = {
  areas: [{ area: 'Divide', placed: 3 }],
  placedTotal: 3,
  check: { area: 'Fractions', status: 'done', asked: 1, total: 1, question: null, lastCorrect: false, confirmed: [], toPractise: ['Adding fractions'] },
};

describe('DeepCheckPageComponent', () => {
  async function setup(params: Record<string, string> = {}, first: DeepCheckView = idle) {
    const api = {
      deepCheck: vi.fn().mockResolvedValue(first),
      startDeepCheck: vi.fn().mockResolvedValue(running),
      answerDeepCheck: vi.fn().mockResolvedValue(done),
      stopDeepCheck: vi.fn().mockResolvedValue(done),
    };
    TestBed.configureTestingModule({
      imports: [DeepCheckPageComponent],
      providers: [
        provideRouter([]),
        { provide: PlacementService, useValue: api },
        { provide: AuthService, useValue: { getStoredStudentId: () => 'kid-1' } },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(params) } } },
      ],
    });
    const fixture = TestBed.createComponent(DeepCheckPageComponent);
    fixture.detectChanges();
    await vi.waitFor(() => expect(fixture.componentInstance.stage()).not.toBe('loading'));
    if (params['area']) await vi.waitFor(() => expect(api.startDeepCheck).toHaveBeenCalled());
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, api, page: fixture.nativeElement as HTMLElement };
  }

  it('lists the areas with assumed topics to choose from', async () => {
    const { fixture, page } = await setup();
    expect(fixture.componentInstance.stage()).toBe('areas');
    expect(page.textContent).toContain('Fractions');
    expect(page.textContent).toContain('6 topics to confirm');
  });

  it('starts the area named in the address, and shows a missed topic as back in practice', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { fixture, api } = await setup({ area: 'Fractions' });
    expect(api.startDeepCheck).toHaveBeenCalledWith('kid-1', 'Fractions');
    expect(fixture.componentInstance.stage()).toBe('question');

    const answering = fixture.componentInstance.submit(true);
    await vi.advanceTimersByTimeAsync(1000);
    await answering;
    vi.useRealTimers();
    fixture.detectChanges();
    expect(api.answerDeepCheck).toHaveBeenCalledWith('kid-1', 'd1-fractions', '', expect.any(Number));
    expect(fixture.componentInstance.stage()).toBe('result');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Adding fractions');
  });

  it('picks up a check left half-way', async () => {
    const { fixture } = await setup({}, running);
    expect(fixture.componentInstance.stage()).toBe('question');
  });
});
