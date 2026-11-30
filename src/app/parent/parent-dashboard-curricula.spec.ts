import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService } from '../services/auth.service';
import { LearningApiService } from '../services/learning-api.service';
import { ParentDashboardPageComponent } from './parent-dashboard-page.component';

describe('ParentDashboardPageComponent: one-time India / US question', () => {
  async function setup() {
    const api = {
      getParentStudents: vi.fn().mockResolvedValue([
        { id: 'new', name: 'Mia', grade: '3', masterySummary: '', upcomingTests: [], curricula: [] },
        { id: 'set', name: 'Raj', grade: '5', masterySummary: '', upcomingTests: [], curricula: ['india'] },
      ]),
      updateStudent: vi.fn().mockResolvedValue(undefined),
    };
    TestBed.configureTestingModule({
      imports: [ParentDashboardPageComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LearningApiService, useValue: api },
        { provide: AuthService, useValue: { setActiveStudentId: vi.fn(), logout: vi.fn() } },
      ],
    });
    // The page logic only; its child components call the server and aren't under test here
    const component = TestBed.runInInjectionContext(() => new ParentDashboardPageComponent());
    await component.loadStudents();
    return { api, component };
  }

  it('asks only for children without a choice, and saves just the choice', async () => {
    const { component, api } = await setup();
    const [mia, raj] = component.students();
    expect(mia.curricula).toEqual([]);
    expect(raj.curricula).toEqual(['india']);

    await component.chooseCurricula(mia, ['us']);
    // Only the choice is sent, so the grade check isn't restarted
    expect(api.updateStudent).toHaveBeenCalledWith('new', { curricula: ['us'] });
    expect(component.students()[0].curricula).toEqual(['us']);
    expect(component.savingCurricula()).toBe('');
  });
});
