import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { AuthService } from './auth.service';
import { PracticeTopicCatalogService } from './practice-topic-catalog.service';
import { StudyGuideService } from './study-guide.service';

describe('StudyGuideService: guides in the active child\'s school maths', () => {
  let studentId: string | null;
  let http: HttpTestingController;
  let service: StudyGuideService;
  let syllabus: Record<string, string[]>;
  // The cache key waits for the child's syllabus, so requests go out a tick later
  const tick = () => new Promise((resolve) => setTimeout(resolve));

  beforeEach(() => {
    localStorage.clear();
    studentId = 'ava';
    syllabus = { ava: ['us'], isha: ['india'] };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { getStoredStudentId: () => studentId } },
        { provide: PracticeTopicCatalogService, useValue: { curriculaFor: async (id: string) => syllabus[id] ?? [] } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(StudyGuideService);
  });

  afterEach(() => http.verify());

  const index = { method: { title: '', summary: '', steps: [] }, guides: [] };

  it('asks for the active child\'s guides and keeps a separate copy for each child', async () => {
    const ava = firstValueFrom(service.index());
    await tick();
    const first = http.expectOne((req) => req.url.endsWith('/study-guides'));
    expect(first.request.params.get('studentId')).toBe('ava');
    first.flush({ ...index, guides: [{ id: 'us-coins', title: 'US Coins', topicIds: ['money-basics'] }] });
    expect((await ava).guides[0].id).toBe('us-coins');

    // Ava's copy is cached; Isha gets her own
    expect((await firstValueFrom(service.index())).guides[0].id).toBe('us-coins');
    studentId = 'isha';
    const isha = firstValueFrom(service.index());
    await tick();
    const second = http.expectOne((req) => req.url.endsWith('/study-guides'));
    expect(second.request.params.get('studentId')).toBe('isha');
    second.flush({ ...index, guides: [{ id: 'recurring-deposits', title: 'RD', topicIds: ['recurring-deposits'] }] });
    expect((await isha).guides[0].id).toBe('recurring-deposits');
  });

  it('asks without a child when none is active', async () => {
    studentId = null;
    const all = firstValueFrom(service.topicGuide('money-operations'));
    await tick();
    const req = http.expectOne((r) => r.url.endsWith('/study-guides/topic/money-operations'));
    expect(req.request.params.has('studentId')).toBe(false);
    req.flush({ topic: { topicId: 'money-operations' }, guide: {} });
    await all;
  });

  it('falls back to the general guide when this device can no longer speak for the child', async () => {
    const guide = firstValueFrom(service.topicGuide('money-operations'));
    await tick();
    http.expectOne((r) => r.params.get('studentId') === 'ava').flush({}, { status: 401, statusText: 'Unauthorized' });
    const retry = http.expectOne((r) => r.url.endsWith('/study-guides/topic/money-operations') && !r.params.has('studentId'));
    retry.flush({ topic: { topicId: 'money-operations' }, guide: { id: 'money' } });
    expect((await guide).guide.id).toBe('money');
  });

  it('still reports a missing guide as not found', async () => {
    const guide = firstValueFrom(service.topicGuide('nope'));
    await tick();
    http.expectOne(() => true).flush({ error: { code: 'NOT_FOUND' } }, { status: 404, statusText: 'Not Found' });
    await expect(guide).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('fetches a new copy after a parent changes the child\'s syllabus', async () => {
    const before = firstValueFrom(service.topicGuide('money-operations'));
    await tick();
    http.expectOne((r) => r.url.endsWith('/study-guides/topic/money-operations')).flush({ topic: { topicId: 'money-operations' }, guide: { id: 'rupees' } });
    expect((await before).guide.id).toBe('rupees');

    syllabus['ava'] = ['india', 'us'];
    const after = firstValueFrom(service.topicGuide('money-operations'));
    await tick();
    http.expectOne((r) => r.url.endsWith('/study-guides/topic/money-operations')).flush({ topic: { topicId: 'money-operations' }, guide: { id: 'both' } });
    expect((await after).guide.id).toBe('both');
  });
});
