import { CommonModule } from '@angular/common';
import { childGradeLabel, skillCheckFirst } from '../shared/utils/school-grade';
import { Component, DestroyRef, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { PracticeTopicCatalogService } from '../services/practice-topic-catalog.service';
import {
  LearningApiService,
  ParentStudentSummary,
  StudentCreateResponse,
} from '../services/learning-api.service';
import { ConsentAskComponent } from './consent/consent-ask.component';
import { EraseChildModalComponent } from './erase-child-modal.component';
import { AddStudentModalComponent, AddStudentPayload } from './add-student-modal.component';
import { EditChildModalComponent, EditChildPayload } from './edit-child-modal.component';
import { AccessCodeModalComponent } from './access-code-modal.component';
import { ShareLoginComponent } from './share-login.component';
import { RemindersCardComponent } from './reminders-card.component';
import { PlacementService } from '../services/placement.service';
import { ReviewModalComponent } from './review-modal.component';
import { ShareReportsModalComponent } from './share-reports-modal.component';
import { TeachersModalComponent } from './teachers-modal.component';
import { TrialBannerComponent } from '../trial/trial-banner.component';
import { SpeechSupportPanelComponent } from '../shared/components/speech-support-panel.component';
import type { SpeechSupport } from '../shared/speech-support.service';
import { curriculaText, normaliseCurricula, type Curriculum } from '../shared/curricula';
import { recheckDue } from '../shared/skill-recheck';
import { LearningPlanService } from '../services/learning-plan.service';
import { ReviewService } from '../services/review.service';
import { daysIdle, lastPractised, summariseChild, type ChildSummary } from './child-summary';

/** A note on a child's card that needs the parent */
interface CardAlert {
  kind: 'suggestion' | 'idle' | 'test';
  text: string;
  link?: string;
}

const TAB_KEY = 'mindsprint.parentTab';
const RATE_SNOOZE_KEY = 'mindsprint.rateSnoozedUntil';
/** Practice days (any child) before asking for a rating */
const RATE_AFTER_DAYS = 3;
const RATE_SNOOZE_DAYS = 14;
/** Days without practice before the card says so */
const IDLE_DAYS = 4;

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
  /** The last code sign-in on the child's own device, or null */
  signedInAt?: string | null;
  /** True until the parent has agreed to the current consent wording for this child */
  consentNeeded?: boolean;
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
    ShareLoginComponent,
    RemindersCardComponent,
    ConsentAskComponent,
    EraseChildModalComponent,
    RouterLink,
  ],
  template: `
    <main class="page">
      <header class="top">
        <div class="hello">
          <h1>Your children today</h1>
        </div>
        <div class="top-actions">
          <!-- Rate us and Report are in the header's Help menu -->
          <button type="button" class="logout" (click)="logout()">Log out</button>
        </div>
      </header>

      <!-- Asked once a child has really used the app, and not again for a while after "Not now"; never
           at the same time as the consent check, so there's one ask at a time -->
      @if (askToRate() && !needConsent().length) {
        <section class="rate-ask" aria-labelledby="rate-ask-title">
          <h2 id="rate-ask-title" class="rate-text">⭐ Is MindSprint-Math helping<span translate="no">{{ ratingChild() ? ' ' + firstName(ratingChild()!) : '' }}</span>?</h2>
          <div class="rate-actions">
            <button type="button" class="rate-go" (click)="openReview()">Rate us</button>
            <button type="button" class="rate-later" (click)="snoozeRating()">Not now</button>
          </div>
        </section>
      }

      <section class="card" *ngIf="loading()">Loading your children…</section>
      <section class="card error" *ngIf="!loading() && loadError()" role="alert">
        <p>{{ loadError() }}</p>
        <button type="button" class="open" (click)="loadStudents()">Try again</button>
      </section>
      <!-- The one-time consent ask for children added before Add child asked for it -->
      @if (!loading() && needConsent().length) {
        <app-consent-ask [children]="needConsent()" (confirmed)="consentGiven($event)" />
      }
      <!-- Phone reminders, once there's a child to be reminded about; installing is the header's "Get the app" -->
      <div class="app-extras" *ngIf="!loading() && students().length > 0">
        <app-reminders-card />
      </div>

      <section class="card empty" *ngIf="!loading() && !loadError() && students().length === 0">
        <p><strong>Add your first child</strong> to get their login code and find their skill band.</p>
        <button type="button" class="open" (click)="showAddStudent.set(true)">＋ Add child</button>
      </section>

      <!-- One child at a time, on any screen; adding another is the last tab -->
      <nav class="tabs" *ngIf="students().length > 0" aria-label="Your children">
        <button
          type="button"
          *ngFor="let student of students()"
          [class.active]="student.id === selectedId()"
          [attr.aria-pressed]="student.id === selectedId()"
          (click)="select(student.id)"
        >
          <span translate="no">{{ firstName(student.name) }}</span>
          <span class="dot" *ngIf="students().length > 1 && attention(student).length" aria-label="needs you"></span>
        </button>
        <button type="button" class="add-tab" (click)="showAddStudent.set(true)">＋ Add child</button>
      </nav>

      <section
        class="card child"
        *ngFor="let student of students()"
        [class.not-selected]="students().length > 1 && student.id !== selectedId()"
        [attr.aria-label]="student.name"
      >
        <div class="child-head">
          <div class="who">
            <h2><span translate="no">{{ student.name }}</span>
              <span class="streak" *ngIf="(summaries()[student.id]?.streak ?? 0) > 1" [attr.aria-label]="summaries()[student.id]!.streak + ' days in a row'">🔥 {{ summaries()[student.id]!.streak }}</span>
            </h2>
            <p class="meta">{{ gradeText(student.grade) }}<ng-container *ngIf="student.curricula.length"> · {{ curriculaText(student.curricula) }} maths</ng-container></p>
          </div>
          <div class="head-actions">
            <button class="open" (click)="openStudentView(student)">▶ Practise as <span translate="no">{{ firstName(student.name) }}</span></button>
            <details class="menu" #menu>
              <summary [attr.aria-label]="'More for ' + student.name">⋯</summary>
              <div class="menu-list" role="menu">
                <button role="menuitem" (click)="menu.open = false; openEdit(student)">✏️ Edit child</button>
                <button role="menuitem" (click)="menu.open = false; showAccessCode(student)">🔑 Login code</button>
                <button role="menuitem" (click)="menu.open = false; generateAccessCode(student)">🔄 New login code (the old one stops working)</button>
                <button role="menuitem" (click)="menu.open = false; teachersFor.set(student)">👩‍🏫 Teachers</button>
                <button role="menuitem" (click)="menu.open = false; sharingStudent.set(student)">👪 Share reports</button>
                <button role="menuitem" class="danger" (click)="menu.open = false; removing.set(student)">🗑️ Remove child</button>
                <button role="menuitem" class="danger" (click)="menu.open = false; erasing.set(student)">⛔ Delete all data</button>
              </div>
            </details>
          </div>
        </div>

        <!-- What needs the parent, first -->
        <div class="ask-curricula" *ngIf="!student.curricula.length" role="group" [attr.aria-label]="'School maths for ' + student.name">
          <p><strong>Which school maths does <span translate="no">{{ firstName(student.name) }}</span> follow?</strong> We'll show the right topics and money (₹ or $).</p>
          <div class="ask-choices">
            <button type="button" [disabled]="savingCurricula() === student.id" (click)="chooseCurricula(student, ['india'])">🇮🇳 India</button>
            <button type="button" [disabled]="savingCurricula() === student.id" (click)="chooseCurricula(student, ['us'])">🇺🇸 US</button>
            <button type="button" [disabled]="savingCurricula() === student.id" (click)="chooseCurricula(student, ['india', 'us'])">Both</button>
          </div>
        </div>

        <!-- Added but never used: the two ways to begin, so a parent who closed the code isn't stuck -->
        <div class="start-box" *ngIf="notStarted(student)">
          <p class="start-title">
            <ng-container *ngIf="student.signedInAt; else neverSignedIn">👋 <span translate="no">{{ firstName(student.name) }}</span> signed in {{ signedInText(student.signedInAt) }} but hasn't practised yet.</ng-container>
            <ng-template #neverSignedIn>👋 <span translate="no">{{ firstName(student.name) }}</span> hasn't started yet. Two ways to begin:</ng-template>
          </p>
          <div class="ways">
            <div class="way">
              <strong>On this device</strong>
              <span>Sit with <span translate="no">{{ firstName(student.name) }}</span> and start {{ wantsSkillCheck(student) ? 'the skill check: about 20 questions, no timer' : 'practising' }}.</span>
              <button type="button" class="todo-go" (click)="wantsSkillCheck(student) ? startSkillCheck(student) : openStudentView(student)">Start now ▶</button>
            </div>
            <div class="way" *ngIf="student.accessCode">
              <strong>On <span translate="no">{{ firstName(student.name) }}</span>'s own device</strong>
              <span>Send them the link: tapping it signs them in.</span>
              <app-share-login [code]="student.accessCode" [childName]="firstName(student.name)" />
            </div>
          </div>
        </div>

        <div class="todo" *ngIf="wantsSkillCheck(student) && !notStarted(student)">
          <span class="todo-icon" aria-hidden="true">💡</span>
          <div class="todo-text">
            <strong>Find <span translate="no">{{ firstName(student.name) }}</span>'s skill band</strong>
            <span>About 20 questions, no timer. Practice then starts at the right level in each area.</span>
          </div>
          <button type="button" class="todo-go" (click)="startSkillCheck(student)">Start ▶</button>
        </div>

        <ul class="alerts" *ngIf="alerts(student).length">
          <li *ngFor="let alert of alerts(student)" [class]="alert.kind">
            <a *ngIf="alert.link; else plain" [routerLink]="alert.link" [queryParams]="{ studentId: student.id, view: 'parent' }">{{ alert.text }} →</a>
            <ng-template #plain>{{ alert.text }}</ng-template>
          </li>
        </ul>

        <!-- The week at a glance -->
        <!-- Only once they have practised: before that the card's to-do says what to do -->
        <div class="glance" *ngIf="summaries()[student.id] as s">
          <ng-container *ngIf="s.lastDay">
            <div class="stat"><span class="label">Last practised</span><strong>{{ lastPractised(s.lastDay) }}</strong></div>
            <div class="stat"><span class="label">This week</span><strong>{{ s.minutes }} min · {{ s.sheets }} {{ s.sheets === 1 ? 'sheet' : 'sheets' }}</strong></div>
            <div class="stat"><span class="label">Right this week</span><strong>{{ s.accuracy === null ? '–' : s.accuracy + '%' }}</strong></div>
          </ng-container>
        </div>

        <div class="band" *ngIf="student.skillBand as band">
          <span class="band-text"><span aria-hidden="true">⭐ </span><span class="sr-only">Skill band </span><strong>{{ gradeName(band.grade) }}</strong><span class="band-note"> · {{ bandNote(band) }}</span></span>
          <button type="button" class="band-btn" [class.due]="recheckDue(band.checkedAt)"
            [title]="recheckDue(band.checkedAt) ? '4 weeks since the last check: an optional re-check shows the progress' : 'Take the skill check again'"
            (click)="startSkillCheck(student, true)">{{ recheckDue(band.checkedAt) ? '🔔 Re-check (4 weeks)' : 'Check again' }}</button>
        </div>
        <!-- The first check counts topics below the band as known; say so, and offer to confirm them now -->
        <div class="assumed" *ngIf="student.skillBand && placedTotals()[student.id] !== undefined">
          <ng-container *ngIf="placedTotals()[student.id]! > 0; else allConfirmed">
            <span>🔎 {{ placedTotals()[student.id] }} {{ placedTotals()[student.id] === 1 ? 'topic' : 'topics' }} below the band not yet confirmed</span>
            <button type="button" class="band-btn" title="Counted as known by the skill check. Each is confirmed when it comes up in the Daily Challenge, or now with a deeper check (about 8 questions per area)." (click)="openDeepCheck(student)">Check in detail</button>
          </ng-container>
          <ng-template #allConfirmed><span>✅ Every topic below the band has been confirmed.</span></ng-template>
        </div>

        <app-trial-banner [studentId]="student.id" [compact]="true" />

        <details class="more">
          <summary>📊 Reports, games &amp; rewards</summary>
          <div class="more-body">
            <div class="links">
              <a class="link" routerLink="/student/dashboard" [queryParams]="{ studentId: student.id, view: 'parent' }">📋 Learning plan</a>
              <a class="link" routerLink="/reports" [queryParams]="{ studentId: student.id }">📈 Overview</a>
              <a class="link" routerLink="/reports" [queryParams]="{ studentId: student.id, tab: 'history' }">🗂️ Worksheet &amp; test history</a>
              <a class="link" routerLink="/reports/activity" [queryParams]="{ studentId: student.id }">⏱️ Active time</a>
              <a class="link" routerLink="/daily/progress" [queryParams]="{ studentId: student.id }">🗺️ Daily challenge</a>
              <a class="link" routerLink="/math-games/abacus/parent" [queryParams]="{ studentId: student.id }">🧮 Abacus levels</a>
              <a class="link" routerLink="/rewards/parent" [queryParams]="{ studentId: student.id }">🎁 Reward shop</a>
            </div>
          </div>
        </details>

        <!-- Folded away: most children never need it -->
        <app-speech-support-panel class="more-panel" [studentId]="student.id" [childName]="student.name" [initial]="student.speech" />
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
          <app-review-modal (closed)="afterReview()" />
        }
      }


      @if (removing(); as child) {
        <div class="backdrop" (click)="removing.set(null)">
          <section class="confirm" role="alertdialog" aria-modal="true" aria-labelledby="remove-title" aria-describedby="remove-text" (click)="$event.stopPropagation()">
            <h2 id="remove-title">Remove <span translate="no">{{ child.name }}</span>?</h2>
            <p id="remove-text">
              <span translate="no">{{ firstName(child.name) }}</span> leaves your dashboard and their login code stops working on every device.
              Their worksheets and reports are kept, not deleted: to bring them back, use <a routerLink="/contact">Contact us</a>.
              To delete everything for good instead, choose <b>Delete all data</b> in the ⋯ menu.
            </p>
            <div class="confirm-actions">
              <button type="button" class="ghost-btn" (click)="removing.set(null)" [disabled]="removingBusy()" autofocus>Keep</button>
              <button type="button" class="danger-btn" (click)="removeChild(child)" [disabled]="removingBusy()">{{ removingBusy() ? 'Removing…' : 'Remove' }}</button>
            </div>
          </section>
        </div>
      }

      @if (erasing(); as child) {
        <app-erase-child-modal [child]="child" (closed)="erasing.set(null)" (erased)="childErased(child)" />
      }
      @if (notice()) { <section class="card" role="status">{{ notice() }}</section> }

      <section class="card error" *ngIf="errorMessage()">{{ errorMessage() }}</section>
    </main>
  `,
  styles: [
    `
      .page { max-width: 880px; margin: 0 auto; padding: 16px; display: grid; gap: 12px; }
      .card { background: #fff; border-radius: 16px; padding: 16px; box-shadow: 0 8px 24px rgba(15, 23, 42, 0.08); }
      button { border: 0; border-radius: 12px; padding: 10px 12px; font: inherit; font-weight: 700; background: #e2e8f0; cursor: pointer; min-height: 44px; }
      button:focus-visible, .link:focus-visible, summary:focus-visible, a:focus-visible { outline: 3px solid #6366f1; outline-offset: 2px; }
      h1, h2, h3, p { margin: 0; }
      .error { color: #b91c1c; }

      /* Header: a greeting, Add child, and the rest tucked in a menu */
      .top { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 4px 2px; }
      .top h1 { font-size: clamp(1.15rem, 3.6vw, 1.5rem); color: #1e1b4b; line-height: 1.25; }
      .top-actions { display: flex; align-items: center; gap: 8px; flex: none; }
      .logout { background: #fff; color: #334155; border: 1px solid #cbd5e1; white-space: nowrap; }
      .logout:hover { background: #f1f5f9; }
      @media (max-width: 420px) { .top-actions button { padding: 8px 10px; font-size: 0.9rem; } }
      .tabs .add-tab { flex: none; background: #fff; border: 2px dashed #c7d2fe; border-radius: 999px; padding: 8px 14px; color: #4338ca; }
      .tabs .add-tab:hover { background: #eef2ff; }

      /* The rating ask: warm, one tap away, easy to put off */
      .rate-ask { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; padding: 8px 12px; border-radius: 14px; background: linear-gradient(120deg, #fffbeb, #fef3c7); border: 2px solid #fcd34d; }
      .rate-text { flex: 1 1 200px; margin: 0; font-size: 0.95rem; color: #78350f; }
      .rate-actions { display: flex; gap: 8px; }
      .rate-go { background: #f59e0b; color: #1f1300; }
      .rate-go:hover { background: #d97706; }
      .rate-later { background: transparent; color: #92400e; }
      .empty { display: grid; gap: 12px; justify-items: start; }

      /* Child tabs: phones only; wider screens show every child */
      .tabs { display: flex; gap: 6px; overflow-x: auto; padding-bottom: 2px; }
      .child.not-selected { display: none; }
      .tabs button { position: relative; flex: none; background: #fff; border: 2px solid #e2e8f0; border-radius: 999px; padding: 8px 16px; color: #334155; }
      .tabs button.active { background: #4f46e5; border-color: #4f46e5; color: #fff; }
      .dot { position: absolute; top: 4px; right: 6px; width: 9px; height: 9px; border-radius: 50%; background: #f59e0b; border: 2px solid #fff; }
      @media (max-width: 699px) { .top h1 { font-size: 1.1rem; } }

      /* One child */
      .child { display: grid; gap: 12px; }
      .child-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; flex-wrap: wrap; }
      .who { min-width: 0; display: grid; gap: 2px; }
      .who h2 { font-size: 1.25rem; color: #0f172a; }
      .meta { font-size: 0.9rem; color: #475569; overflow-wrap: anywhere; }
      .head-actions { display: flex; align-items: center; gap: 8px; }
      .open { background: #2563eb; color: #fff; }
      .open:hover { background: #1d4ed8; }
      @media (max-width: 480px) { .head-actions { width: 100%; } .head-actions .open { flex: 1; } }

      .menu { position: relative; }
      .menu summary { list-style: none; cursor: pointer; display: grid; place-items: center; width: 44px; height: 44px; border-radius: 12px; background: #f1f5f9; font-size: 1.3rem; font-weight: 800; color: #334155; }
      .menu summary::-webkit-details-marker { display: none; }
      .menu-list { position: absolute; right: 0; top: calc(100% + 6px); z-index: 5; display: grid; gap: 2px; min-width: 200px; background: #fff; border-radius: 14px; padding: 6px; box-shadow: 0 12px 32px rgba(15, 23, 42, 0.18); }
      .menu-list button { background: none; text-align: left; }
      .menu-list button:hover { background: #f1f5f9; }
      .menu-list .danger { color: #b91c1c; }
      .backdrop { position: fixed; inset: 0; z-index: 50; background: rgba(15, 23, 42, 0.45); display: grid; place-items: center; padding: 16px; }
      .confirm { background: #fff; border-radius: 18px; padding: 20px; max-width: 420px; width: 100%; display: grid; gap: 12px; box-shadow: 0 20px 50px rgba(15, 23, 42, 0.3); }
      .confirm h2 { font-size: 1.2rem; color: #0f172a; }
      .confirm p { color: #334155; line-height: 1.5; font-size: 0.95rem; }
      .confirm a { color: #1d4ed8; font-weight: 700; }
      .confirm-actions { display: flex; justify-content: flex-end; gap: 8px; }
      .ghost-btn { background: #f1f5f9; color: #334155; }
      .danger-btn { background: #dc2626; color: #fff; }
      .danger-btn:hover { background: #b91c1c; }
      .confirm button:disabled { opacity: 0.6; cursor: wait; }

      .ask-curricula { padding: 10px 12px; border-radius: 12px; background: #eff6ff; border: 1px solid #bfdbfe; display: grid; gap: 8px; }
      .ask-curricula p { font-size: 0.9rem; color: #1e293b; }
      .ask-choices { display: flex; flex-wrap: wrap; gap: 8px; }
      .ask-choices button { border: 1px solid #93c5fd; background: #fff; color: #1d4ed8; border-radius: 999px; padding: 8px 14px; min-height: 40px; }
      .ask-choices button:hover { background: #dbeafe; }
      .ask-choices button:disabled { opacity: 0.6; cursor: wait; }

      /* The skill check still to do: the one bold thing on the card */
      .todo { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 12px 14px; border-radius: 14px; color: #fff; background: linear-gradient(120deg, #3b82f6, #6d28d9); }
      .todo-icon { font-size: 1.8rem; line-height: 1; }
      .todo-text { flex: 1 1 200px; display: grid; gap: 2px; }
      .todo-text span { color: #e0e7ff; font-size: 0.88rem; }
      .todo-go { background: #facc15; color: #1e1b4b; }
      .todo-go:hover { background: #fde047; }

      .alerts { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
      .alerts li { padding: 8px 12px; border-radius: 12px; font-size: 0.92rem; font-weight: 700; }
      .alerts a { color: inherit; text-decoration: none; }
      .alerts a:hover { text-decoration: underline; }
      .alerts .suggestion { background: #f5f3ff; color: #5b21b6; border: 1px solid #ddd6fe; }
      .alerts .idle { background: #fff7ed; color: #9a3412; border: 1px solid #fed7aa; }
      .alerts .test { background: #f0fdf4; color: #166534; border: 1px solid #bbf7d0; }

      /* The week in numbers */
      .glance { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); border-radius: 12px; background: #f8fafc; border: 1px solid #e2e8f0; }
      .glance:empty { display: none; }
      .stat { display: grid; gap: 2px; padding: 8px 10px; min-width: 0; }
      .stat + .stat { border-left: 1px solid #e2e8f0; }
      .stat .label { font-size: 0.72rem; color: #64748b; font-weight: 700; line-height: 1.2; }
      .stat strong { font-size: 0.95rem; color: #0f172a; line-height: 1.3; }
      .streak { font-size: 0.85rem; font-weight: 800; color: #c2410c; background: #fff7ed; border: 1px solid #fed7aa; border-radius: 999px; padding: 1px 8px; vertical-align: middle; margin-left: 4px; }

      .band { display: flex; align-items: center; gap: 6px 10px; flex-wrap: wrap; padding: 6px 6px 6px 12px; border-radius: 14px; background: linear-gradient(120deg, #fffbeb, #f5f3ff); border: 1px solid #fde68a; }
      .band-text { flex: 1; min-width: 160px; color: #1e293b; font-size: 0.95rem; }
      .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
      .band-text strong { color: #6d28d9; }
      .band-note { color: #475569; font-weight: 600; font-size: 0.85rem; }
      .band-btn { border-radius: 999px; background: #ede9fe; color: #6d28d9; font-weight: 800; padding: 6px 12px; min-height: 36px; font-size: 0.88rem; }
      .band-btn:hover { background: #ddd6fe; }
      .band-btn.due { background: #6d28d9; color: #fff; }

      /* Folded sections */
      .more, .more-panel { display: block; border-top: 1px solid #e2e8f0; padding-top: 10px; }
      .more summary { list-style: none; cursor: pointer; font-size: 0.92rem; font-weight: 800; color: #475569; min-height: 32px; display: flex; align-items: center; }
      .more summary::-webkit-details-marker { display: none; }
      .more summary::after { content: ' ▸'; color: #6366f1; margin-left: 4px; }
      .more[open] summary::after { content: ' ▾'; }
      .more-body { padding-top: 8px; }
      .links { display: flex; flex-wrap: wrap; gap: 8px; }
      .app-extras { display: grid; gap: 10px; }
      .app-extras:empty { display: none; }
      .start-box { display: grid; gap: 10px; border: 2px solid #c4b5fd; background: #f5f3ff; border-radius: 14px; padding: 12px 14px; }
      .start-title { margin: 0; font-weight: 800; color: #4c1d95; }
      .ways { display: grid; gap: 10px; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); }
      .way { display: grid; gap: 6px; align-content: start; background: #fff; border-radius: 12px; padding: 10px 12px; }
      .way strong { color: #1e1b4b; }
      .way > span { color: #475569; font-size: 0.92rem; }
      .way .todo-go { justify-self: start; }
      .assumed { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; font-size: 0.88rem; color: #475569; }
      .assumed span { flex: 1 1 200px; }
      .link { display: inline-flex; align-items: center; min-height: 44px; border-radius: 12px; padding: 0 14px; font-weight: 700; background: #eef2ff; color: #3730a3; text-decoration: none; }
      .link:hover { background: #e0e7ff; }
    `,
  ],
})
export class ParentDashboardPageComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly api = inject(LearningApiService);
  private readonly router = inject(Router);
  private readonly catalog = inject(PracticeTopicCatalogService);

  readonly loading = signal(true);
  readonly errorMessage = signal('');
  readonly students = signal<DashboardStudent[]>([]);
  /** The children could not be loaded: never shown as "no children" */
  readonly loadError = signal('');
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
  readonly lastPractised = (day: string | null) => lastPractised(day);
  private readonly plans = inject(LearningPlanService);

  private readonly placement = inject(PlacementService);
  /** Topics the skill check counted as known and nothing has confirmed yet, by child; missing until loaded */
  readonly placedTotals = signal<Record<string, number>>({});

  /**
   * Added but never used: no practice and no finished skill check. Only once the week has loaded, so
   * a child who practises isn't shown as not started while it loads.
   */
  notStarted(student: DashboardStudent): boolean {
    const summary = this.summaries()[student.id];
    return !!summary && !summary.lastDay && student.skillCheck !== 'done';
  }

  /** "today", "yesterday" or "on 3 Dec" */
  signedInText(at: string): string {
    const days = Math.floor((Date.now() - Date.parse(at)) / 86_400_000);
    if (!Number.isFinite(days)) return '';
    if (days <= 0) return 'today';
    if (days === 1) return 'yesterday';
    return `on ${new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`;
  }

  /** The current code, without making a new one */
  showAccessCode(student: DashboardStudent): void {
    if (!student.accessCode) {
      void this.generateAccessCode(student);
      return;
    }
    this.codeFor.set(student);
    this.activeAccessCode.set(student.accessCode);
  }

  /** Opens the app as the child on the deeper check */
  async openDeepCheck(student: DashboardStudent): Promise<void> {
    this.authService.setActiveStudentId(student.id);
    await this.router.navigate(['/placement/deep-check']);
  }

  /** Each child's week at a glance, by id; missing until it loads (or when reports are closed) */
  readonly summaries = signal<Record<string, ChildSummary>>({});
  /** The child shown on phones when there are several */
  readonly selectedId = signal<string>(readTab());

  private readonly reviews = inject(ReviewService);
  /** Whether this parent has rated us; unknown (null) until asked */
  readonly hasRated = signal<boolean | null>(null);
  private readonly rateSnoozed = signal(readSnooze() > Date.now());

  private readonly practisedEnough = (studentId: string) => (this.summaries()[studentId]?.activeDays ?? 0) >= RATE_AFTER_DAYS;
  /**
   * The child named in the rating ask: the one on screen, when they have practised enough to judge.
   * Never another child's name: with the tab on a child who hasn't, the ask has no name.
   */
  readonly ratingChild = computed(() => {
    const shown = this.students().find((student) => student.id === this.selectedId()) ?? this.students()[0];
    return shown && this.practisedEnough(shown.id) ? shown.name : null;
  });
  /** Asked once any child has really used the app */
  readonly askToRate = computed(() =>
    this.hasRated() === false && !this.rateSnoozed() && this.students().some((student) => this.practisedEnough(student.id)));

  openReview(): void {
    this.showReview.set(true);
  }

  /** Back after the form closes: rated now, or still not */
  async afterReview(): Promise<void> {
    this.showReview.set(false);
    await this.checkRated();
  }

  snoozeRating(): void {
    this.rateSnoozed.set(true);
    try {
      localStorage.setItem(RATE_SNOOZE_KEY, String(Date.now() + RATE_SNOOZE_DAYS * 86_400_000));
    } catch {
      // Hidden for this visit only
    }
  }

  private async checkRated(): Promise<void> {
    try {
      this.hasRated.set((await this.reviews.mine()) !== null);
    } catch {
      this.hasRated.set(null);
    }
  }

  /** The child whose data the parent is deleting, and the message once it's done */
  readonly erasing = signal<DashboardStudent | null>(null);
  readonly notice = signal('');

  childErased(child: DashboardStudent): void {
    const rest = this.students().filter((student) => student.id !== child.id);
    this.students.set(rest);
    if (this.selectedId() === child.id && rest.length) this.select(rest[0].id);
    this.erasing.set(null);
    this.notice.set(`All of ${this.firstName(child.name)}'s data has been deleted.`);
  }

  /** The child the "Remove?" question is about */
  readonly removing = signal<DashboardStudent | null>(null);
  readonly removingBusy = signal(false);

  @HostListener('document:keydown.escape')
  closeRemove(): void {
    if (!this.removingBusy()) this.removing.set(null);
  }

  async removeChild(child: DashboardStudent): Promise<void> {
    this.removingBusy.set(true);
    this.errorMessage.set('');
    try {
      await this.api.removeStudent(child.id);
      const rest = this.students().filter((student) => student.id !== child.id);
      this.students.set(rest);
      if (this.selectedId() === child.id && rest.length) this.select(rest[0].id);
      this.removing.set(null);
    } catch {
      this.removing.set(null);
      this.errorMessage.set(`Couldn't remove ${child.name}. Check your connection and try again.`);
    } finally {
      this.removingBusy.set(false);
    }
  }

  select(studentId: string): void {
    this.selectedId.set(studentId);
    try {
      localStorage.setItem(TAB_KEY, studentId);
    } catch {
      // Not remembered; still selected
    }
  }

  firstName(name: string): string {
    return (name ?? '').trim().split(/\s+/)[0] || name;
  }

  /** Things on a child's card that need the parent, most important first */
  alerts(student: DashboardStudent): CardAlert[] {
    const summary = this.summaries()[student.id];
    const list: CardAlert[] = [];
    if (summary?.suggestionWaiting) list.push({ kind: 'suggestion', text: '🧠 A new AI suggestion is waiting for your review', link: '/student/dashboard' });
    const idle = daysIdle(summary?.lastDay ?? null);
    if (idle !== null && idle >= IDLE_DAYS) list.push({ kind: 'idle', text: `😴 No practice for ${idle} days` });
    if (student.upcomingTests.length) list.push({ kind: 'test', text: `📅 Coming up: ${student.upcomingTests.join(', ')}` });
    return list;
  }

  /** For the dot on a child's tab */
  attention(student: DashboardStudent): unknown[] {
    return [...(this.wantsSkillCheck(student) || !student.curricula.length ? [true] : []), ...this.alerts(student)];
  }

  /** Activity and suggestions for every child, side by side; a child whose reports are closed just shows none */
  private async loadSummaries(students: DashboardStudent[]): Promise<void> {
    await Promise.all(
      students.map(async (student) => {
        try {
          const [activity, proposals] = await Promise.all([
            this.api.getActivity(student.id),
            this.plans.proposals(student.id).catch(() => []),
          ]);
          const summary = summariseChild(activity?.items ?? [], proposals ?? []);
          this.summaries.update((all) => ({ ...all, [student.id]: summary }));
          if (student.skillBand) {
            const deep = await this.placement.deepCheck(student.id).catch(() => null);
            if (deep) this.placedTotals.update((all) => ({ ...all, [student.id]: deep.placedTotal }));
          }
        } catch {
          // No summary for this child; the rest of the card still works
        }
      }),
    );
  }

  ngOnInit(): void {
    void this.loadStudents();
    // Help → Rate us opens this page with ?rate=1: show the rating form, then tidy the address
    if (this.router.parseUrl(this.router.url).queryParams['rate'] === '1') {
      this.openReview();
      void this.router.navigate([], { queryParams: { rate: null }, queryParamsHandling: 'merge', replaceUrl: true });
    }
    // A failed load tries again when the parent comes back to the tab or the connection returns
    const retry = () => {
      if (!document.hidden && this.loadError() && !this.loading()) void this.loadStudents();
    };
    document.addEventListener('visibilitychange', retry);
    window.addEventListener('online', retry);
    this.destroyRef.onDestroy(() => {
      document.removeEventListener('visibilitychange', retry);
      window.removeEventListener('online', retry);
    });
  }

  async loadStudents(): Promise<void> {
    this.loading.set(true);
    this.errorMessage.set('');
    this.loadError.set('');

    try {
      const students = (await this.api.getParentStudents()).map((student) => this.toViewModel(student));
      // A child who still needs their skill check comes first; otherwise the order they were added
      const ordered = [...students.filter((student) => this.wantsSkillCheck(student)), ...students.filter((student) => !this.wantsSkillCheck(student))];
      this.students.set(ordered);
      if (!ordered.some((student) => student.id === this.selectedId()) && ordered.length) this.selectedId.set(ordered[0].id);
      void this.loadSummaries(ordered);
      if (ordered.length) void this.checkRated();
    } catch (error) {
      this.loadError.set(error instanceof Error ? error.message : "We couldn't load your children just now. Please try again.");
    } finally {
      this.loading.set(false);
    }
  }

  /** Children whose parent hasn't yet agreed to the current consent wording */
  readonly needConsent = computed(() => this.students().filter((student) => student.consentNeeded).map(({ id, name }) => ({ id, name })));

  consentGiven(ids: string[]): void {
    this.students.set(this.students().map((student) => (ids.includes(student.id) ? { ...student, consentNeeded: false } : student)));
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
      this.select(createdStudent.id);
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
      signedInAt: student.signedInAt ?? null,
      consentNeeded: student.consentNeeded === true,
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

function readTab(): string {
  try {
    return localStorage.getItem(TAB_KEY) ?? '';
  } catch {
    return '';
  }
}

function readSnooze(): number {
  try {
    return Number(localStorage.getItem(RATE_SNOOZE_KEY) ?? 0);
  } catch {
    return 0;
  }
}
