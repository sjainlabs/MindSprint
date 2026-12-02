import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService } from '../../services/auth.service';
import { LearningApiService } from '../../services/learning-api.service';
import { LearningPlanService } from '../../services/learning-plan.service';
import { PracticeTopicCatalogService } from '../../services/practice-topic-catalog.service';
import { TopicTestService } from '../../services/topic-test.service';
import { PracticeHubComponent } from './practice-hub.component';
import { YoungLearnerService } from '../../shared/young-learner/young-learner.service';

describe('PracticeHubComponent: each topic card\'s progress bar', () => {
  function setup(topics: () => Promise<unknown>) {
    const catalogTopics = [
      { id: 'equivalent-fractions', name: 'Equivalent Fractions', cbseGrade: 3 },
      { id: 'comparing-fractions', name: 'Comparing Fractions', cbseGrade: 3 },
      { id: 'expanded-form', name: 'Expanded Form', cbseGrade: 3 },
    ];
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        // Overall mastery is one number, not a per-topic map: it must not end up on the cards
        { provide: LearningApiService, useValue: { getFullInsights: vi.fn().mockResolvedValue({ mastery: 62, topicTests: [] }) } },
        { provide: LearningPlanService, useValue: { topics: vi.fn().mockImplementation(topics) } },
        { provide: PracticeTopicCatalogService, useValue: { catalogFor: vi.fn().mockResolvedValue(catalogTopics), curriculaFor: vi.fn().mockResolvedValue(['india']), loadMergedCatalogAsync: vi.fn() } },
        { provide: TopicTestService, useValue: { ingest: vi.fn(), statusFor: vi.fn(), notStartedStatus: vi.fn() } },
        { provide: AuthService, useValue: { getStoredStudentId: () => 'sia' } },
        { provide: YoungLearnerService, useValue: { load: async () => undefined, preReader: () => false } },
      ],
    });
    return TestBed.runInInjectionContext(() => new PracticeHubComponent());
  }

  const progressOf = (hub: PracticeHubComponent) =>
    Object.fromEntries((hub as unknown as { topics: () => Array<{ id: string; progress: number }> }).topics().map((t) => [t.id, t.progress]));

  it('shows each topic\'s learning plan score, rounded, and 0 for topics not practised yet', async () => {
    const hub = setup(async () => [
      { topicId: 'equivalent-fractions', score: 84.6 },
      { topicId: 'comparing-fractions', score: 41 },
      { topicId: 'expanded-form', score: null },
    ]);
    await hub.loadDynamicTopics('sia');
    expect(progressOf(hub)).toEqual({ 'equivalent-fractions': 85, 'comparing-fractions': 41, 'expanded-form': 0 });
  });

  it('still lists the topics with empty bars when the plan can\'t load', async () => {
    const hub = setup(async () => { throw new Error('GRADE_REQUIRED'); });
    await hub.loadDynamicTopics('sia');
    expect(progressOf(hub)).toEqual({ 'equivalent-fractions': 0, 'comparing-fractions': 0, 'expanded-form': 0 });
  });
});
