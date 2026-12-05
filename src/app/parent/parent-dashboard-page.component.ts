import { CommonModule } from '@angular/common';
import { childGradeLabel, skillCheckFirst } from '../shared/utils/school-grade';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { PracticeTopicCatalogService } from '../services/practice-topic-catalog.service';
import {
  LearningApiService,
  ParentStudentSummary,
  StudentCreateResponse,
} from '../services/learning-api.service';
import { AddStudentModalComponent, AddStudentPayload } from './add-student-modal.component';
import { EditChildModalComponent, EditChildPayload } from './edit-child-modal.component';
import { AccessCodeModalComponent } from './access-code-modal.component';
import { ReviewModalComponent } from './review-modal.component';
import { ShareReportsModalComponent } from './share-reports-modal.component';
import { TeachersModalComponent } from './teachers-modal.component';
import { TrialBannerComponent } from '../trial/trial-banner.component';
import { SpeechSupportPanelComponent } from '../shared/components/speech-support-panel.component';
import type { SpeechSupport } from '../shared/speech-support.service';
import { curriculaText, normaliseCurricula, type Curriculum } from '../shared/curricula';
import { recheckDue } from '../shared/skill-recheck';

interface DashboardStudent {
  id: string;
  name: string;
  grade: string;
  masterySummary: string;
  upcomingTests: string[];
  accessCode?: string;
  curricula: Curriculum[];
  /** Unknown until the server says; the prompt shows only for 'not-started' */
  skillCheck?: 'not-started' | 'done' | 'skipped';
  skillBand?: { grade: number; schoolGrade: number; checkedAt: string };
  speech?: SpeechSupport;
}

@Component({
  selector: 'app-parent-dashboard-page',
  standalone: true,
  imports: [
    CommonModule,
    AddStudentModalComponent,
    EditChildModalComponent,
    AccessCodeModalComponent,
    ReviewModalComponent,
    ShareReportsModalComponent,
    TeachersModalComponent,
    TrialBannerComponent,
    SpeechSupportPanelComponent,
    RouterLink,
  ],
  template: `
    <main class="page">
      <header class="card row">
        <div>
          <h1>Parent Dashboard</h1>
          <p>Manage your students and generate access codes.</p>
        </div>
        <div class="header-actions">
          @if (students().length > 0) {
            <button class="ghost" (click)="showReview.set(true)" title="Rate MindSprint-Math and tell us what to improve">⭐ Rate us</button>
          }
          <button class="ghost" (click)="logout()">Logout</button>
        </div>
      </header>

      <!-- The first thing to do with a new child: find their level -->
      <section class="skill-banner" *ngIf="needSkillCheck().length" aria-labelledby="skill-banner-title">
        <span class="sb-icon" aria-hidden="true"><span class="bulb">💡</span><span class="sparkle s1">✨</span><span class="sparkle s2">⭐</span></span>
        <div class="sb-text">
          <h2 id="skill-banner-title" *ngIf="needSkillCheck().length === 1">What's <span translate="no">{{ needSkillCheck()[0].name }}</span>'s skill band?</h2>
          <h2 id="skill-banner-title" *ngIf="needSkillCheck().length > 1">What's each child's skill band?</h2>
          <p>About 20 questions, no timer, on this device or theirs. It finds where your child really is in each area of maths, so daily practice is never too easy or too hard.</p>
          <div class="sb-actions">
            <button type="button" class="sb-go" *ngFor="let student of needSkillCheck()" (click)="startSkillCheck(student)">
              Start as <span translate="no">{{ student.name }}</span> ▶
            </button>
          </div>
        </div>
      </section>

      <section class="card">
        <button class="primary" (click)="showAddStudent.set(true)">Add Student</button>
      </section>

      <section class="card" *ngIf="loading()">Loading students...</section>
      <section class="card" *ngIf="!loading() && students().length === 0">No students yet.</section>

      <section class="card child" *ngFor="let student of students()" [attr.aria-label]="student.name">
        <div class="child-head">
          <div class="who">
            <h2 translate="no">{{ student.name }}</h2>
            <p class="meta">{{ gradeText(student.grade) }}<ng-container *ngIf="student.curricula.length"> · {{ curriculaText(student.curricula) }} maths</ng-container> · {{ student.masterySummary }}</p>
            <!-- Asked once, for children added before the choice existed; gone after an answer -->
            <div class="ask-curricula" *ngIf="!student.curricula.length" role="group" [attr.aria-label]="'School maths for ' + student.name">
              <p><strong>Which school maths does <span translate="no">{{ student.name }}</span> follow?</strong> We'll show the right topics and money (₹ or $).</p>
              <div class="ask-choices">
                <button type="button" [disabled]="savingCurricula() === student.id" (click)="chooseCurricula(student, ['india'])">🇮🇳 India</button>
                <button type="button" [disabled]="savingCurricula() === student.id" (click)="chooseCurricula(student, ['us'])">🇺🇸 US</button>
                <button type="button" [disabled]="savingCurricula() === student.id" (click)="chooseCurricula(student, ['india', 'us'])">Both</button>
              </div>
            </div>
            <!-- The skill band: a star to be proud of, or the invitation to find it -->
            <div class="band" *ngIf="student.skillCheck">
              <ng-container *ngIf="student.skillBand as band; else noBand">
                <span class="band-star" aria-hidden="true">⭐</span>
                <span class="band-text">Skill band <strong>{{ gradeName(band.grade) }}</strong>
                  <span class="band-note">{{ bandNote(band) }}</span>
                  <span class="band-due" *ngIf="recheckDue(band.checkedAt)">🔔 4 weeks since the last check: an optional re-check shows the progress</span>
                </span>
                <button type="button" class="band-btn" [class.due]="recheckDue(band.checkedAt)" (click)="startSkillCheck(student, true)">💡 {{ recheckDue(band.checkedAt) ? 'Re-check now' : 'Check again' }}</button>
              </ng-container>
              <ng-template #noBand>
                <span class="band-star" aria-hidden="true">💡</span>
                <span class="band-text">Skill band <strong>not found yet</strong></span>
                <button type="button" class="band-btn" (click)="startSkillCheck(student)">Find it ▶</button>
              </ng-template>
            </div>
            <p class="meta" *ngIf="student.upcomingTests.length">📅 Upcoming tests: {{ student.upcomingTests.join(', ') }}</p>
            <app-trial-banner [studentId]="student.id" [compact]="true" />
          </div>
          <div class="head-actions">
            <button class="open" (click)="openStudentView(student)">Open as {{ student.name }} ▶️</button>
            <details class="menu" #menu>
              <summary [attr.aria-label]="'More for ' + student.name">⋯</summary>
              <div class="menu-list" role="menu">
                <button role="menuitem" (click)="menu.open = false; openEdit(student)">✏️ Edit child</button>
                <button role="menuitem" (click)="menu.open = false; generateAccessCode(student)">🔑 New login code</button>
                <button role="menuitem" (click)="menu.open = false; teachersFor.set(student)">👩‍🏫 Teachers</button>
                <button role="menuitem" (click)="menu.open = false; sharingStudent.set(student)">👪 Share reports</button>
              </div>
            </details>
          </div>
        </div>

        <div class="group">
          <h3 class="group-title">📊 Reports</h3>
          <div class="links">
            <a class="link" routerLink="/student/dashboard" [queryParams]="{ studentId: student.id, view: 'parent' }">📋 Learning plan</a>
            <a class="link" routerLink="/reports" [queryParams]="{ studentId: student.id }">📈 Overview</a>
            <a class="link" routerLink="/reports" [queryParams]="{ studentId: student.id, tab: 'history' }">🗂️ Worksheet &amp; test history</a>
            <a class="link" routerLink="/reports/activity" [queryParams]="{ studentId: student.id }">⏱️ Active time</a>
            <a class="link" routerLink="/daily/progress" [queryParams]="{ studentId: student.id }">🗺️ Daily challenge report</a>
          </div>
          <p class="hint">Spotted a typo in an answer? Open the history and use ✏️ Fix typos on that worksheet.</p>
        </div>

        <div class="group">
          <h3 class="group-title">🎮 Games</h3>
          <div class="links">
            <a class="link" routerLink="/math-games/abacus/parent" [queryParams]="{ studentId: student.id }">🧮 Abacus levels</a>
          </div>
        </div>

        <div class="group">
          <h3 class="group-title">⭐ Rewards</h3>
          <div class="links">
            <a class="link" routerLink="/rewards/parent" [queryParams]="{ studentId: student.id }">🎁 Reward shop</a>
          </div>
        </div>

        <!-- Folded away: most children never need it -->
        <app-speech-support-panel class="group" [studentId]="student.id" [childName]="student.name" [initial]="student.speech" />
      </section>

      <app-add-student-modal
        *ngIf="showAddStudent()"
        (closed)="showAddStudent.set(false)"
        [busy]="addingStudent()"
        (saved)="addStudent($event)"
      />

      <app-edit-child-modal
        *ngIf="editingStudent()"
        [childName]="editingStudent()!.name"
        [grade]="editingStudent()!.grade"
        [initialCurricula]="editingStudent()!.curricula"
        (closed)="editingStudent.set(null)"
        (saved)="saveEdit($event)"
      />

      <app-access-code-modal
        *ngIf="activeAccessCode()"
        [code]="activeAccessCode()!"
        [childName]="codeFor()?.name ?? ''"
        [offerSkillCheck]="!!codeFor() && wantsSkillCheck(codeFor()!)"
        (closed)="activeAccessCode.set('')"
        (startSkillCheck)="startSkillCheck(codeFor()!)"
      />

      <app-teachers-modal
        *ngIf="teachersFor()"
        [studentId]="teachersFor()!.id"
        [studentName]="teachersFor()!.name"
        (closed)="teachersFor.set(null)"
      />

      <!-- Loaded only when opened, to keep the dashboard's first load small -->
      @if (sharingStudent(); as sharing) {
        @defer {
          <app-share-reports-modal [studentId]="sharing.id" [studentName]="sharing.name" (closed)="sharingStudent.set(null)" />
        }
      }

      @if (showReview()) {
        @defer {
          <app-review-modal (closed)="showReview.set(false)" />
        }
      }


      <section class="card error" *ngIf="errorMessage()">{{ errorMessage() }}</section>
    </main>
  `,
  styles: [
    `
      .page { max-width: 880px; margin: 0 auto; padding: 16px; display: grid; gap: 12px; }
      .card { background: #fff; border-radius: 16px; padding: 16px; box-shadow: 0 8px 24px rgba(15, 23, 42, 0.08); }
      .row { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
      button { border: 0; border-radius: 12px; padding: 10px 12px; font: inherit; font-weight: 700; background: #e2e8f0; cursor: pointer; min-height: 44px; }
      button:focus-visible, .link:focus-visible, summary:focus-visible { outline: 3px solid #6366f1; outline-offset: 2px; }
      .primary { background: #2563eb; color: #fff; width: 100%; }
      .ghost { background: #f1f5f9; }
      .header-actions { display: flex; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }

      /* One child: who they are, then reports, practice and rewards */
      .child { display: grid; gap: 14px; }
      .child-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; }
      .who { min-width: 0; }
      .meta { font-size: 0.9rem; color: #475569; overflow-wrap: anywhere; }
      .ask-curricula { margin-top: 8px; padding: 10px 12px; border-radius: 12px; background: #eff6ff; border: 1px solid #bfdbfe; display: grid; gap: 8px; }
      .ask-curricula p { margin: 0; font-size: 0.9rem; color: #1e293b; }
      .skill-banner { display: flex; gap: 14px; align-items: flex-start; border-radius: 18px; padding: 16px 18px; color: #fff; background: linear-gradient(120deg, #3b82f6, #6d28d9); box-shadow: 0 8px 24px rgba(79, 70, 229, 0.25); }
      .sb-icon { position: relative; font-size: 2.6rem; line-height: 1; flex: none; width: 3rem; }
      .sb-icon .bulb { display: inline-block; filter: drop-shadow(0 0 10px rgba(250, 204, 21, 0.85)); animation: bulb-glow 2.4s ease-in-out infinite; }
      .sb-icon .sparkle { position: absolute; font-size: 1rem; animation: sparkle 2.4s ease-in-out infinite; }
      .sb-icon .s1 { top: -6px; right: -6px; }
      .sb-icon .s2 { bottom: -2px; left: -8px; font-size: 0.85rem; animation-delay: 1.2s; }
      @keyframes bulb-glow { 0%, 100% { transform: scale(1); filter: drop-shadow(0 0 6px rgba(250, 204, 21, 0.6)); } 50% { transform: scale(1.1); filter: drop-shadow(0 0 16px rgba(250, 204, 21, 1)); } }
      @keyframes sparkle { 0%, 100% { opacity: 0.2; transform: scale(0.7); } 50% { opacity: 1; transform: scale(1.15); } }
      .band { margin-top: 8px; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 8px 12px; border-radius: 14px; background: linear-gradient(120deg, #fffbeb, #f5f3ff); border: 2px solid #fde68a; }
      .band-star { font-size: 1.7rem; line-height: 1; filter: drop-shadow(0 2px 4px rgba(234, 179, 8, 0.45)); }
      .band-text { display: grid; gap: 1px; flex: 1; min-width: 140px; color: #1e293b; font-size: 0.95rem; }
      .band-text strong { color: #6d28d9; }
      .band-note { color: #475569; font-weight: 600; font-size: 0.85rem; }
      .band-btn { border: 0; border-radius: 999px; background: #ede9fe; color: #6d28d9; font-weight: 800; padding: 7px 14px; cursor: pointer; }
      .band-btn:hover { background: #ddd6fe; }
      .band-btn.due { background: #6d28d9; color: #fff; }
      .band-due { color: #6d28d9; font-weight: 700; font-size: 0.82rem; }
      .band-btn:focus-visible { outline: 3px solid #6366f1; outline-offset: 2px; }
      @media (prefers-reduced-motion: reduce) { .sb-icon .bulb, .sb-icon .sparkle { animation: none; } }
      .sb-text { display: grid; gap: 6px; min-width: 0; }
      .skill-banner h2 { margin: 0; font-size: 1.2rem; font-weight: 800; color: #fff; }
      .skill-banner p { margin: 0; color: #e0e7ff; font-weight: 600; }
      .sb-actions { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 4px; }
      .sb-go { border: 0; background: #facc15; color: #1e1b4b; font-weight: 800; border-radius: 12px; padding: 10px 16px; cursor: pointer; font-size: 0.95rem; }
      .sb-go:hover { background: #fde047; }
      .sb-go:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
      @media (max-width: 480px) { .skill-banner { padding: 14px; gap: 10px; } .sb-icon { font-size: 1.9rem; } }
      .ask-choices { display: flex; flex-wrap: wrap; gap: 8px; }
      .ask-choices button { border: 1px solid #93c5fd; background: #fff; color: #1d4ed8; border-radius: 999px; padding: 8px 14px; min-height: 40px; font: inherit; font-weight: 700; cursor: pointer; }
      .ask-choices button:hover { background: #dbeafe; }
      .ask-choices button:disabled { opacity: 0.6; cursor: wait; }
      .ask-choices button:focus-visible { outline: 3px solid #6366f1; outline-offset: 2px; }
      .head-actions { display: flex; align-items: center; gap: 8px; }
      .open { background: #2563eb; color: #fff; }
      .menu { position: relative; }
      .menu summary { list-style: none; cursor: pointer; display: grid; place-items: center; width: 44px; height: 44px; border-radius: 12px; background: #f1f5f9; font-size: 1.3rem; font-weight: 800; color: #334155; }
      .menu summary::-webkit-details-marker { display: none; }
      .menu-list { position: absolute; right: 0; top: calc(100% + 6px); z-index: 5; display: grid; gap: 2px; min-width: 210px; background: #fff; border-radius: 14px; padding: 6px; box-shadow: 0 12px 32px rgba(15, 23, 42, 0.18); }
      .menu-list button { background: none; text-align: left; }
      .menu-list button:hover { background: #f1f5f9; }
      .group { display: grid; gap: 8px; border-top: 1px solid #e2e8f0; padding-top: 12px; }
      .group-title { margin: 0; font-size: 0.9rem; font-weight: 800; color: #475569; }
      .links { display: flex; flex-wrap: wrap; gap: 8px; }
      .link { display: inline-flex; align-items: center; min-height: 44px; border-radius: 12px; padding: 0 14px; font-weight: 700; background: #eef2ff; color: #3730a3; text-decoration: none; }
      .link:hover { background: #e0e7ff; }
      .hint { font-size: 0.85rem; color: #64748b; }
      h1, h2, h3, p { margin: 0; }
      section p { margin-top: 6px; color: #334155; }
      .error { color: #b91c1c; }
    `,
  ],
})
export class ParentDashboardPageComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly api = inject(LearningApiService);
  private readonly router = inject(Router);
  private readonly catalog = inject(PracticeTopicCatalogService);

  readonly loading = signal(true);
  readonly errorMessage = signal('');
  readonly students = signal<DashboardStudent[]>([]);
  readonly showAddStudent = signal(false);
  readonly editingStudent = signal<DashboardStudent | null>(null);
  readonly activeAccessCode = signal('');
  /** The child the code on screen belongs to */
  readonly codeFor = signal<DashboardStudent | null>(null);
  /** A child is being saved: stops a double tap adding them twice */
  readonly addingStudent = signal(false);
  /** Children who haven't found their level yet, for the banner at the top */
  readonly needSkillCheck = computed(() => this.students().filter((student) => this.wantsSkillCheck(student)));

  /** Not taken yet, and not LKG (the first year: nothing below it to place into) */
  wantsSkillCheck(student: { skillCheck?: string; grade?: string }): boolean {
    return student.skillCheck === 'not-started' && skillCheckFirst(student.grade);
  }
  /** The child whose report sharing is being shown. */
  readonly sharingStudent = signal<DashboardStudent | null>(null);
  /** The child whose teachers are being shown. */
  readonly teachersFor = signal<DashboardStudent | null>(null);
  /** The parent's rating and feedback form */
  readonly showReview = signal(false);
  readonly studentCount = computed(() => this.students().length);
  readonly curriculaText = curriculaText;

  ngOnInit(): void {
    void this.loadStudents();
  }

  async loadStudents(): Promise<void> {
    this.loading.set(true);
    this.errorMessage.set('');

    try {
      const students = await this.api.getParentStudents();
      this.students.set(students.map((student) => this.toViewModel(student)));
    } catch (error) {
      this.errorMessage.set(error instanceof Error ? error.message : 'Unable to load students.');
    } finally {
      this.loading.set(false);
    }
  }

  async addStudent(payload: AddStudentPayload): Promise<void> {
    if (!payload.childName || !payload.grade) {
      this.errorMessage.set('Child name and grade are required.');
      return;
    }

    if (this.addingStudent()) return;
    this.addingStudent.set(true);
    try {
      const created = await this.api.createStudent(payload);
      const createdStudent = this.mapCreatedStudent(created, payload);
      this.students.set([createdStudent, ...this.students()]);
      this.showAddStudent.set(false);
      this.codeFor.set(createdStudent);
      this.activeAccessCode.set(created.accessCode);
    } catch (error) {
      this.errorMessage.set(error instanceof Error ? error.message : 'Unable to add student.');
    } finally {
      this.addingStudent.set(false);
    }
  }

  /** The one-time question for children added before parents could choose India or US */
  readonly savingCurricula = signal('');

  async chooseCurricula(student: DashboardStudent, curricula: Curriculum[]): Promise<void> {
    this.savingCurricula.set(student.id);
    try {
      await this.api.updateStudent(student.id, { curricula });
      this.catalog.forgetCurricula(student.id);
      this.students.set(this.students().map((entry) => (entry.id === student.id ? { ...entry, curricula } : entry)));
    } catch (error) {
      this.errorMessage.set(error instanceof Error ? error.message : 'Unable to save the school maths choice.');
    } finally {
      this.savingCurricula.set('');
    }
  }

  openEdit(student: DashboardStudent): void {
    this.editingStudent.set(student);
  }

  async saveEdit(payload: EditChildPayload): Promise<void> {
    const student = this.editingStudent();
    if (!student) {
      return;
    }

    try {
      await this.api.updateStudent(student.id, payload);
      this.catalog.forgetCurricula(student.id);
      this.students.set(
        this.students().map((entry) =>
          entry.id === student.id ? { ...entry, name: payload.childName, grade: payload.grade, curricula: payload.curricula } : entry,
        ),
      );
      this.editingStudent.set(null);
    } catch (error) {
      this.errorMessage.set(error instanceof Error ? error.message : 'Unable to update student.');
    }
  }

  async generateAccessCode(student: DashboardStudent): Promise<void> {
    try {
      const response = await this.api.generateAccessCode(student.id);
      this.codeFor.set(student);
      this.activeAccessCode.set(response.accessCode);
      this.students.set(
        this.students().map((entry) =>
          entry.id === student.id ? { ...entry, accessCode: response.accessCode } : entry,
        ),
      );
    } catch (error) {
      this.errorMessage.set(error instanceof Error ? error.message : 'Unable to generate access code.');
    }
  }

  async openStudentView(student: DashboardStudent): Promise<void> {
    this.authService.setActiveStudentId(student.id);
    // A child opened for the first time starts with the skill check, as a code sign-in does
    await this.router.navigate([this.wantsSkillCheck(student) ? '/placement' : '/student/dashboard']);
  }

  /** Opens the app as the child, straight into the skill check (a fresh one with `again`) */
  async startSkillCheck(student: DashboardStudent, again = false): Promise<void> {
    this.activeAccessCode.set('');
    this.authService.setActiveStudentId(student.id);
    if (again) await this.router.navigate(['/placement'], { queryParams: { restart: 1 } });
    else await this.router.navigate(['/placement']);
  }

  readonly recheckDue = (checkedAt: string) => recheckDue(checkedAt);

  gradeName(grade: number): string {
    return grade === 0 ? 'Kindergarten' : `Grade ${grade}`;
  }

  /** The child's grade as the parent picked it: LKG, UKG, Kindergarten or Grade 4 */
  gradeText(grade: string): string {
    return childGradeLabel(grade);
  }

  /** How the band compares with school, in a few words */
  bandNote(band: { grade: number; schoolGrade: number }): string {
    const ahead = band.grade - band.schoolGrade;
    if (ahead > 0) return `🚀 ${ahead} ${ahead === 1 ? 'grade' : 'grades'} ahead of school`;
    if (ahead === 0) return '🎯 at school grade';
    return '🌱 building up to school grade';
  }

  async logout(): Promise<void> {
    await this.authService.logout();
    await this.router.navigate(['/']);
  }

  private toViewModel(student: ParentStudentSummary): DashboardStudent {
    return {
      id: student.id,
      name: student.name,
      grade: student.grade,
      masterySummary: student.masterySummary || 'Getting started',
      upcomingTests: student.upcomingTests ?? [],
      accessCode: student.accessCode,
      curricula: normaliseCurricula(student.curricula),
      skillCheck: student.skillCheck,
      skillBand: student.skillBand,
      speech: student.speech,
    };
  }

  private mapCreatedStudent(student: StudentCreateResponse, payload: AddStudentPayload): DashboardStudent {
    return {
      id: student.id ?? student.studentId ?? '',
      name: student.name ?? student.childName ?? payload.childName,
      grade: student.grade,
      masterySummary: 'Getting started',
      upcomingTests: [],
      accessCode: student.accessCode,
      curricula: normaliseCurricula(student.curricula ?? payload.curricula),
      skillCheck: 'not-started',
    };
  }
}
