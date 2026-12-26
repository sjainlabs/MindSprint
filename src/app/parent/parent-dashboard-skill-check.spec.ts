import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService } from '../services/auth.service';
import { LearningApiService } from '../services/learning-api.service';
import { ParentDashboardPageComponent } from './parent-dashboard-page.component';
import { AccessCodeModalComponent } from './access-code-modal.component';
import { consentAnswer } from '../shared/parental-consent';

describe('ParentDashboardPageComponent: getting a new child to the skill check', () => {
  async function setup() {
    let resolveCreate: (value: unknown) => void = () => undefined;
    const api = {
      getParentStudents: vi.fn().mockResolvedValue([
        { id: 'new', name: 'Mia', grade: '3', masterySummary: '', upcomingTests: [], curricula: ['us'], skillCheck: 'not-started' },
        { id: 'placed', name: 'Raj', grade: '5', masterySummary: '', upcomingTests: [], curricula: ['india'], skillCheck: 'done', skillBand: { grade: 6, schoolGrade: 5, checkedAt: '2026-11-20T10:00:00.000Z' } },
        { id: 'old-server', name: 'Ana', grade: '2', masterySummary: '', upcomingTests: [], curricula: [] },
      ]),
      createStudent: vi.fn().mockImplementation(() => new Promise((resolve) => (resolveCreate = resolve))),
      generateAccessCode: vi.fn().mockResolvedValue({ accessCode: 'NEW123' }),
    };
    const auth = { setActiveStudentId: vi.fn(), logout: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LearningApiService, useValue: api },
        { provide: AuthService, useValue: auth },
      ],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const component = TestBed.runInInjectionContext(() => new ParentDashboardPageComponent());
    await component.loadStudents();
    return { api, auth, navigate, component, finishCreate: (value: unknown) => resolveCreate(value) };
  }

  it('lists only children who have not taken the skill check in the banner', async () => {
    const { component } = await setup();
    expect(component.needSkillCheck().map((student) => student.name)).toEqual(['Mia']);
  });

  it('shows each placed child\'s band against school, and checks it again from the start', async () => {
    const { component, navigate, auth } = await setup();
    const raj = component.students()[1];
    expect(raj.skillBand).toEqual({ grade: 6, schoolGrade: 5, checkedAt: '2026-11-20T10:00:00.000Z' });
    expect(component.bandNote({ grade: 6, schoolGrade: 5 })).toBe('🚀 1 grade ahead of school');
    expect(component.bandNote({ grade: 7, schoolGrade: 4 })).toBe('🚀 3 grades ahead of school');
    expect(component.bandNote({ grade: 3, schoolGrade: 3 })).toBe('🎯 at school grade');
    expect(component.bandNote({ grade: 2, schoolGrade: 3 })).toBe('🌱 building up to school grade');
    expect(component.gradeName(0)).toBe('Kindergarten');

    await component.startSkillCheck(raj, true);
    expect(auth.setActiveStudentId).toHaveBeenLastCalledWith('placed');
    expect(navigate).toHaveBeenLastCalledWith(['/placement'], { queryParams: { restart: 1 } });
  });

  it('opens a child who has not found their level straight into the skill check, and others on their home page', async () => {
    const { component, navigate, auth } = await setup();
    const [mia, raj, ana] = component.students();

    await component.openStudentView(mia);
    expect(auth.setActiveStudentId).toHaveBeenLastCalledWith('new');
    expect(navigate).toHaveBeenLastCalledWith(['/placement']);

    await component.openStudentView(raj);
    expect(navigate).toHaveBeenLastCalledWith(['/student/dashboard']);

    // A server that doesn't send the status yet: no nagging, the usual home page
    expect(ana.skillCheck).toBeUndefined();
    await component.openStudentView(ana);
    expect(navigate).toHaveBeenLastCalledWith(['/student/dashboard']);
  });

  it('adds a child once however many times Create is tapped, then offers the skill check with the code', async () => {
    const { component, api, finishCreate, navigate } = await setup();
    const payload = { childName: 'Zoe', grade: '4', curricula: ['us' as const], consent: consentAnswer() };

    const first = component.addStudent(payload);
    expect(component.addingStudent()).toBe(true);
    await component.addStudent(payload);
    await component.addStudent(payload);
    finishCreate({ id: 'zoe', name: 'Zoe', grade: '4', accessCode: 'ZOE123' });
    await first;

    expect(api.createStudent).toHaveBeenCalledTimes(1);
    expect(component.students().filter((student) => student.name === 'Zoe')).toHaveLength(1);
    expect(component.addingStudent()).toBe(false);
    expect(component.activeAccessCode()).toBe('ZOE123');
    expect(component.codeFor()).toMatchObject({ id: 'zoe', skillCheck: 'not-started' });

    await component.startSkillCheck(component.codeFor()!);
    expect(component.activeAccessCode()).toBe('');
    expect(navigate).toHaveBeenLastCalledWith(['/placement']);
  });

  it('lets a parent add a child again after a failed save', async () => {
    const { component, api } = await setup();
    api.createStudent.mockRejectedValueOnce(new Error('Network down'));
    await component.addStudent({ childName: 'Zoe', grade: '4', curricula: [], consent: consentAnswer() });
    expect(component.errorMessage()).toBe('Network down');
    expect(component.addingStudent()).toBe(false);
  });

  it('does not offer the skill check with a new code for a child who already took it', async () => {
    const { component } = await setup();
    const raj = component.students()[1];
    await component.generateAccessCode(raj);
    expect(component.codeFor()?.skillCheck).toBe('done');
  });
});

describe('AccessCodeModalComponent', () => {
  function render(offerSkillCheck: boolean) {
    TestBed.configureTestingModule({ imports: [AccessCodeModalComponent] });
    const fixture = TestBed.createComponent(AccessCodeModalComponent);
    fixture.componentRef.setInput('code', 'ABC123');
    fixture.componentRef.setInput('childName', 'Mia');
    fixture.componentRef.setInput('offerSkillCheck', offerSkillCheck);
    fixture.detectChanges();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  }

  it('shows the code and a start-now button for the skill check', () => {
    const { fixture, element } = render(true);
    expect(element.textContent).toContain("Mia's login code");
    expect(element.textContent).toContain('ABC123');
    const started = vi.fn();
    fixture.componentInstance.startSkillCheck.subscribe(started);
    const start = [...element.querySelectorAll('button')].find((button) => button.textContent?.includes('Start it now'));
    start!.click();
    expect(started).toHaveBeenCalled();
    expect(element.textContent).toContain('Later');
  });

  it('shows just the code and Done when there is no check to offer', () => {
    const { element } = render(false);
    expect(element.textContent).not.toContain('skill check');
    expect(element.textContent).toContain('Done');
  });
});
