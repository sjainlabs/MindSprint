import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService } from '../../services/auth.service';
import { LearningApiService } from '../../services/learning-api.service';
import { PracticeTopicCatalogService } from '../../services/practice-topic-catalog.service';
import { TopicTestService } from '../../services/topic-test.service';
import { YoungLearnerService } from '../../shared/young-learner/young-learner.service';
import { PracticeHubComponent } from './practice-hub.component';

describe('PracticeHubComponent: LKG and UKG filter, and Start on a card', () => {
  const catalogTopics = [
    { id: 'counting-1-10', name: 'Counting to 10', cbseGrade: 0, band: '6A' },
    { id: 'k-add-within-5', name: 'Adding within 5', cbseGrade: 0, band: '5A' },
    { id: 'k-subtract-within-10', name: 'Taking away within 10', cbseGrade: 0, band: '4A' },
    { id: 'expanded-form', name: 'Expanded Form', cbseGrade: 1 },
  ];

  const api = { getFullInsights: vi.fn(), createPracticeWorksheetV1: vi.fn() };

  async function setup(curricula: string[]) {
    api.getFullInsights.mockRejectedValue(new Error('offline'));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LearningApiService, useValue: api },
        { provide: PracticeTopicCatalogService, useValue: { catalogFor: vi.fn().mockResolvedValue(catalogTopics), curriculaFor: vi.fn().mockResolvedValue(curricula), loadMergedCatalogAsync: vi.fn() } },
        { provide: TopicTestService, useValue: { ingest: vi.fn(), statusFor: vi.fn(), notStartedStatus: vi.fn() } },
        { provide: AuthService, useValue: { getStoredStudentId: () => 'sia' } },
        { provide: YoungLearnerService, useValue: { load: async () => undefined, preReader: () => false } },
      ],
    });
    const hub = TestBed.runInInjectionContext(() => new PracticeHubComponent());
    await hub.loadDynamicTopics('sia');
    hub.onGradeChange(0);
    return hub;
  }
  const ids = (hub: PracticeHubComponent) => hub.filteredTopics().map((t) => t.id);

  it('filters Kindergarten topics to LKG or UKG for children on Indian maths', async () => {
    const hub = await setup(['india']);
    expect(hub.showKgYearFilter()).toBe(true);
    expect(ids(hub)).toEqual(['counting-1-10', 'k-add-within-5', 'k-subtract-within-10']);
    hub.kgYearFilter.set('LKG');
    expect(ids(hub)).toEqual(['counting-1-10']);
    hub.kgYearFilter.set('UKG');
    expect(ids(hub)).toEqual(['k-add-within-5', 'k-subtract-within-10']);
    // Another grade, and back: both years again
    hub.onGradeChange(1);
    expect(hub.showKgYearFilter()).toBe(false);
    hub.onGradeChange(0);
    expect(hub.kgYearFilter()).toBe('all');
  });

  it('has no LKG/UKG filter for children on US maths only', async () => {
    const hub = await setup(['us']);
    expect(hub.showKgYearFilter()).toBe(false);
  });

  it('starts one topic\'s sheet without dropping the topics picked for a mixed sheet', async () => {
    const { of } = await import('rxjs');
    const hub = await setup(['india']);
    const router = TestBed.inject((await import('@angular/router')).Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    hub.selectTopic(catalogTopics[0] as never);
    hub.selectTopic(catalogTopics[1] as never);
    api.createPracticeWorksheetV1.mockReturnValue(of({ worksheetId: 'w1', questions: [] }));

    await hub.startPractice(catalogTopics[3]);
    expect(api.createPracticeWorksheetV1).toHaveBeenCalledWith(expect.objectContaining({ topic: ['expanded-form'], grade: '1' }));
    expect(navigate).toHaveBeenCalled();
    expect(hub.selectedTopics().map((t) => t.id)).toEqual(['counting-1-10', 'k-add-within-5']);
    expect(hub.startingTopicId()).toBeNull();
  });

  it('shows a failed Start on that topic\'s card', async () => {
    const { throwError } = await import('rxjs');
    const hub = await setup(['india']);
    api.createPracticeWorksheetV1.mockReturnValue(throwError(() => new Error('offline')));
    await hub.startPractice(catalogTopics[3]);
    expect(hub.cardError()).toEqual({ topicId: 'expanded-form', message: expect.stringContaining("couldn't make your sheet") });
    expect(hub.worksheetError()).toBe('');
    expect(hub.generatingWorksheet()).toBe(false);
  });
});
