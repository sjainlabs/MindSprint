import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService } from '../../services/auth.service';
import { YoungLearnerService } from './young-learner.service';

describe('YoungLearnerService', () => {
  let studentId: string | null;
  let http: HttpTestingController;
  let service: YoungLearnerService;

  beforeEach(() => {
    localStorage.clear();
    studentId = 'kai';
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: AuthService, useValue: { getStoredStudentId: () => studentId } }],
    });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(YoungLearnerService);
  });

  it('looks up the child\'s grade once, and knows a Kindergartner can\'t read yet', async () => {
    const first = service.load();
    http.expectOne((r) => r.url.endsWith('/students/kai/grade')).flush({ grade: 0 });
    await first;
    expect(service.preReader()).toBe(true);
    expect(service.young()).toBe(true);
    await service.load();
    http.expectNone((r) => r.url.endsWith('/grade'));
  });

  it('treats Grade 2 as young but not a pre-reader, and Grade 5 as neither', async () => {
    studentId = 'mia';
    let loading = service.load();
    http.expectOne((r) => r.url.endsWith('/students/mia/grade')).flush({ grade: 2 });
    await loading;
    expect([service.young(), service.preReader()]).toEqual([true, false]);

    studentId = 'raj';
    loading = service.load();
    http.expectOne((r) => r.url.endsWith('/students/raj/grade')).flush({ grade: 5 });
    await loading;
    expect([service.young(), service.preReader()]).toEqual([false, false]);
  });

  it('stays off when the grade can\'t be read, and asks again next time', async () => {
    let loading = service.load();
    http.expectOne(() => true).flush({}, { status: 500, statusText: 'Error' });
    await loading;
    expect(service.young()).toBe(false);
    loading = service.load();
    http.expectOne(() => true).flush({ grade: 0 });
    await loading;
    expect(service.preReader()).toBe(true);
  });

  it('remembers if a parent turns auto-read off', () => {
    expect(service.autoRead()).toBe(true);
    service.setAutoRead(false);
    expect(localStorage.getItem('mindsprint.readQuestionsAloud')).toBe('0');
  });
});
