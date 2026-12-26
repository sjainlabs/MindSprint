import { Routes } from '@angular/router';
import { ParentLoginPageComponent } from './auth/parent-login-page.component';
import { parentAuthGuard } from './guards/parent-auth.guard';
import { teacherAuthGuard } from './guards/teacher-auth.guard';
import { adminAuthGuard } from './guards/admin-auth.guard';
import { viewerAuthGuard } from './guards/viewer-auth.guard';
import { studentAuthGuard } from './guards/student-auth.guard';
import { analystGuard, toAnalystEntry } from './analyst/analyst.guard';

export const routes: Routes = [
  // Loaded on demand like every other page, so a child or parent going straight to their own page doesn't download it
  { path: '', loadComponent: () => import('./landing/landing-page.component').then((m) => m.LandingPageComponent) },
  { path: 'about', loadComponent: () => import('./landing/about-page.component').then((m) => m.AboutPageComponent) },
  { path: 'trial-ended', loadComponent: () => import('./trial/trial-ended-page.component').then((m) => m.TrialEndedPageComponent) },
  { path: 'speaking-help', loadComponent: () => import('./landing/speaking-note-page.component').then((m) => m.SpeakingNotePageComponent) },
  { path: 'contact', loadComponent: () => import('./landing/contact-page.component').then((m) => m.ContactPageComponent) },
  { path: 'privacy', loadComponent: () => import('./landing/privacy-page.component').then((m) => m.PrivacyPageComponent) },
  { path: 'how-it-works', loadComponent: () => import('./landing/guide-page.component').then((m) => m.GuidePageComponent) },
  { path: 'guide', redirectTo: 'how-it-works', pathMatch: 'full' },
  { path: 'auth/parent-login', component: ParentLoginPageComponent },
  { path: 'auth/access-code', loadComponent: () => import('./auth/access-code-page.component').then((m) => m.AccessCodePageComponent) },
  // Guest analyst: one child's plan and insights, read-only, opened with a code a parent shared.
  { path: 'auth/analyst', loadComponent: () => import('./auth/analyst-entry-page.component').then((m) => m.AnalystEntryPageComponent) },
  { path: 'analyst', pathMatch: 'full', redirectTo: toAnalystEntry },
  {
    path: 'analyst',
    canActivate: [analystGuard],
    canActivateChild: [analystGuard],
    loadComponent: () => import('./analyst/analyst-shell.component').then((m) => m.AnalystShellComponent),
    children: [
      { path: 'plan', loadComponent: () => import('./analyst/analyst-plan-page.component').then((m) => m.AnalystPlanPageComponent) },
      { path: 'insights', data: { analyst: true }, loadComponent: () => import('./insights/insights-page.component').then((m) => m.InsightsPageComponent) },
      { path: '**', redirectTo: 'plan' },
    ],
  },
  { path: 'feedback', canActivate: [parentAuthGuard], loadComponent: () => import('./feedback/feedback-page.component').then((m) => m.FeedbackPageComponent) },
  { path: 'parent/dashboard', canActivate: [parentAuthGuard], loadComponent: () => import('./parent/parent-dashboard-page.component').then((m) => m.ParentDashboardPageComponent) },
  // Reports a parent shared with this Google account (grandparents, school teachers, tutors)
  { path: 'shared', canActivate: [viewerAuthGuard], loadComponent: () => import('./shared-reports/shared-reports-page.component').then((m) => m.SharedReportsPageComponent) },
  // Admin only: sign-ups and usage (the backend checks the email on every request)
  { path: 'admin', canActivate: [adminAuthGuard], loadComponent: () => import('./admin/admin-report-page.component').then((m) => m.AdminReportPageComponent) },
  { path: 'teacher', canActivate: [teacherAuthGuard], loadComponent: () => import('./teacher/teacher-dashboard-page.component').then((m) => m.TeacherDashboardPageComponent) },
  // ?studentId=…&worksheetId=… from the dashboard's Fix typos list or the parent view of insights.
  // Old link to the manual test writer, now part of the Tests module; the query string carries over.
  { path: 'parent/custom-test', redirectTo: '/tests/manual', pathMatch: 'full' },
  { path: 'parent/fix-answers', canActivate: [parentAuthGuard], loadComponent: () => import('./parent/fix-answers-page.component').then((m) => m.FixAnswersPageComponent) },
  // The learning plan. Parents open it from their dashboard with ?studentId=…, which the guard allows.
  { path: 'student/dashboard', canActivate: [studentAuthGuard], loadComponent: () => import('./student/student-dashboard-page.component').then((m) => m.StudentDashboardPageComponent) },
  // The child's learning plan on its own page, so their home stays short and leads with the next step
  { path: 'student/plan', canActivate: [studentAuthGuard], data: { planPage: true }, loadComponent: () => import('./student/student-dashboard-page.component').then((m) => m.StudentDashboardPageComponent) },
  // First-time placement check (?restart=1 runs it again).
  // Deeper check on one area's assumed topics (?area= starts one); before 'placement' is fine, paths match exactly
  { path: 'placement/deep-check', canActivate: [studentAuthGuard], loadComponent: () => import('./placement/deep-check-page.component').then((m) => m.DeepCheckPageComponent) },
  { path: 'placement', canActivate: [studentAuthGuard], loadComponent: () => import('./placement/placement-page.component').then((m) => m.PlacementPageComponent) },
  { path: 'exams', canActivate: [studentAuthGuard], loadComponent: () => import('./exams/exams-page.component').then((m) => m.ExamsPageComponent) },
  { path: 'exams/:id', canActivate: [studentAuthGuard], loadComponent: () => import('./exams/exam-take-page.component').then((m) => m.ExamTakePageComponent) },
  { path: 'mistakes', canActivate: [studentAuthGuard], loadComponent: () => import('./mistakes/mistakes-page.component').then((m) => m.MistakesPageComponent) },
  { path: 'student/topics', canActivate: [studentAuthGuard], loadComponent: () => import('./student/plan-topics-page.component').then((m) => m.PlanTopicsPageComponent) },
  { path: 'onboarding/grade-selection', canActivate: [studentAuthGuard], loadComponent: () => import('./onboarding/grade-selection-page.component').then((m) => m.GradeSelectionPageComponent) },
  { path: 'onboarding/topic-selection', canActivate: [studentAuthGuard], loadComponent: () => import('./onboarding/topic-selection-page.component').then((m) => m.TopicSelectionPageComponent) },
  { path: 'diagnostic/start', canActivate: [studentAuthGuard], loadComponent: () => import('./diagnostic/diagnostic-page.component').then((m) => m.DiagnosticPageComponent) },
  { path: 'diagnostic/result', canActivate: [studentAuthGuard], loadComponent: () => import('./diagnostic/diagnostic-result-page.component').then((m) => m.DiagnosticResultPageComponent) },
  { path: 'practice/hub', canActivate: [studentAuthGuard], loadComponent: () => import('./pages/practice-hub/practice-hub.component').then((m) => m.PracticeHubComponent) },
  { path: 'practice/topic/:topicId', canActivate: [studentAuthGuard], loadComponent: () => import('./topic/topic-detail-page.component').then((m) => m.TopicDetailPageComponent) },
  { path: 'practice/worksheet', canActivate: [studentAuthGuard], loadComponent: () => import('./worksheet/worksheet-page.component').then((m) => m.WorksheetPageComponent) },
  { path: 'practice/printed', canActivate: [studentAuthGuard], loadComponent: () => import('./print/enter-printed-answers-page.component').then((m) => m.EnterPrintedAnswersPageComponent) },
  { path: 'practice/print', canActivate: [studentAuthGuard], loadComponent: () => import('./print/print-worksheet-page.component').then((m) => m.PrintWorksheetPageComponent) },
  // Reports: Overview and Worksheet & test history tabs (?tab=history). Parents open it with ?studentId=….
  { path: 'reports', canActivate: [studentAuthGuard], loadComponent: () => import('./insights/insights-page.component').then((m) => m.InsightsPageComponent) },
  { path: 'tests', canActivate: [studentAuthGuard], loadComponent: () => import('./tests/tests-hub-page.component').then((m) => m.TestsHubPageComponent) },
  { path: 'tests/custom', canActivate: [studentAuthGuard], loadComponent: () => import('./tests/custom-test-builder-page.component').then((m) => m.CustomTestBuilderPageComponent) },
  // Manual test: a parent types in questions and answers for one child (?studentId=…&name=…).
  { path: 'tests/manual', canActivate: [parentAuthGuard], loadComponent: () => import('./parent/parent-test-page.component').then((m) => m.ParentTestPageComponent) },
  { path: 'tests/custom/take', canActivate: [studentAuthGuard], loadComponent: () => import('./tests/custom-test-take-page.component').then((m) => m.CustomTestTakePageComponent) },
  { path: 'tests/review/take', canActivate: [studentAuthGuard], loadComponent: () => import('./tests/custom-test-take-page.component').then((m) => m.CustomTestTakePageComponent), data: { review: true } },
  // A test a parent typed in, opened from the Tests page.
  { path: 'tests/parent/take', canActivate: [studentAuthGuard], loadComponent: () => import('./tests/custom-test-take-page.component').then((m) => m.CustomTestTakePageComponent), data: { parentTest: true } },
  { path: 'tests/scheduled', canActivate: [studentAuthGuard], loadComponent: () => import('./tests/scheduled-tests-page.component').then((m) => m.ScheduledTestsPageComponent) },
  { path: 'tests/surprise', canActivate: [studentAuthGuard], loadComponent: () => import('./tests/surprise-test-page.component').then((m) => m.SurpriseTestPageComponent) },
  { path: 'tests/topic/:topicId', canActivate: [studentAuthGuard], loadComponent: () => import('./tests/topic-test-page.component').then((m) => m.TopicTestPageComponent) },
  { path: 'daily', canActivate: [studentAuthGuard], loadComponent: () => import('./daily/daily-home-page.component').then((m) => m.DailyHomePageComponent) },
  { path: 'daily/play', canActivate: [studentAuthGuard], loadComponent: () => import('./daily/daily-play-page.component').then((m) => m.DailyPlayPageComponent) },
  // Parents open these from their dashboard with ?studentId=…, which the guard allows.
  { path: 'daily/progress', canActivate: [studentAuthGuard], loadComponent: () => import('./daily/daily-progress-page.component').then((m) => m.DailyProgressPageComponent) },
  // The old Daily Challenge chart grew into Active time (every activity, by day, week, month or year).
  { path: 'daily/chart', redirectTo: '/reports/activity', pathMatch: 'full' },
  { path: 'reports/activity', canActivate: [studentAuthGuard], loadComponent: () => import('./reports/activity-report-page.component').then((m) => m.ActivityReportPageComponent) },
  // New sections load on first visit to keep the initial download small.
  // Tables, facts and flash cards work without a login (flash cards then aren't saved); games need one.
  {
    path: 'math-brain',
    loadComponent: () => import('./components/section-shell/section-shell.component').then((m) => m.SectionShellComponent),
    data: {
      title: '🧠 Math Brain',
      tabs: [
        { path: 'facts', label: '📚 Tables & Facts' },
        { path: 'cards', label: '🃏 Flash Cards' },
      ],
    },
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'facts' },
      { path: 'facts', loadComponent: () => import('./math-brain/facts.component').then((m) => m.MathBrainFactsComponent) },
      { path: 'cards', loadComponent: () => import('./math-brain/flash-cards.component').then((m) => m.FlashCardsComponent) },
      // The abacus moved to Math Games; keep old links working.
      { path: 'abacus', pathMatch: 'full', redirectTo: '/math-games/abacus' },
      { path: 'abacus/parent', pathMatch: 'full', redirectTo: '/math-games/abacus/parent' },
    ],
  },
  {
    path: 'math-games',
    loadComponent: () => import('./components/section-shell/section-shell.component').then((m) => m.SectionShellComponent),
    data: {
      title: '🎮 Math Games',
      tabs: [{ path: 'abacus', label: '🧮 Abacus' }, { path: 'tools', label: '🧰 Number tools' }],
    },
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'abacus' },
      // Parents open abacus/parent from their dashboard with ?studentId=…, which the guard allows.
      { path: 'abacus', canActivate: [studentAuthGuard], loadComponent: () => import('./math-games/abacus.component').then((m) => m.AbacusComponent) },
      { path: 'abacus/parent', canActivate: [studentAuthGuard], loadComponent: () => import('./math-games/abacus-parent.component').then((m) => m.AbacusParentComponent) },
      // Free play with ten frames, a number line and base-ten blocks; no sign-in needed
      { path: 'tools', loadComponent: () => import('./math-games/number-tools-page.component').then((m) => m.NumberToolsPageComponent) },
    ],
  },
  // Parents open this from their dashboard with ?studentId=…; it sits outside the kid's tabs.
  { path: 'rewards/parent', canActivate: [parentAuthGuard], loadComponent: () => import('./rewards/reward-shop-parent-page.component').then((m) => m.RewardShopParentPageComponent) },
  {
    path: 'rewards',
    loadComponent: () => import('./components/section-shell/section-shell.component').then((m) => m.SectionShellComponent),
    data: {
      title: '⭐ Rewards',
      tabs: [
        { path: 'me', label: '🏅 My rewards' },
        { path: 'shop', label: '🛍️ Reward shop' },
      ],
    },
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'me' },
      { path: 'me', canActivate: [studentAuthGuard], loadComponent: () => import('./rewards/rewards-page.component').then((m) => m.RewardsPageComponent) },
      { path: 'shop', canActivate: [studentAuthGuard], loadComponent: () => import('./rewards/reward-shop-page.component').then((m) => m.RewardShopPageComponent) },
    ],
  },
  // Study guides are for children and parents reading together, so no student login is required.
  // Maths in real life: loan, savings, graph and data explorers, public like the study guides
  { path: 'real-world', loadComponent: () => import('./real-world/real-world-page.component').then((m) => m.RealWorldPageComponent) },
  // Smart Tricks are public, like the study guides
  { path: 'tricks', loadComponent: () => import('./tricks/tricks-page.component').then((m) => m.TricksPageComponent) },
  { path: 'tricks/:id', loadComponent: () => import('./tricks/trick-page.component').then((m) => m.TrickPageComponent) },
  { path: 'study-guides', loadComponent: () => import('./study-guides/study-guide-index-page.component').then((m) => m.StudyGuideIndexPageComponent) },
  { path: 'study-guides/topic/:topicId', loadComponent: () => import('./study-guides/study-guide-page.component').then((m) => m.StudyGuidePageComponent) },
  { path: 'progression/overview', canActivate: [studentAuthGuard], loadComponent: () => import('./pages/topic-progress-page/topic-progress-page.component').then((m) => m.TopicProgressPageComponent) },


  // Legacy aliases.
  { path: 'parent-login', redirectTo: '/auth/parent-login', pathMatch: 'full' },
  { path: 'access-code', redirectTo: '/auth/access-code', pathMatch: 'full' },
  { path: 'onboarding/grade', redirectTo: '/onboarding/grade-selection', pathMatch: 'full' },
  { path: 'onboarding/topics', redirectTo: '/onboarding/topic-selection', pathMatch: 'full' },
  { path: 'diagnostic', redirectTo: '/diagnostic/start', pathMatch: 'full' },
  { path: 'practice-hub', redirectTo: '/practice/hub', pathMatch: 'full' },
  // Insights is now Reports; the query string (studentId, tab) carries over.
  { path: 'insights', redirectTo: '/reports', pathMatch: 'full' },
  { path: 'topic/:topicId', redirectTo: '/practice/topic/:topicId', pathMatch: 'full' },
  { path: 'worksheet', redirectTo: '/practice/worksheet', pathMatch: 'full' },
  { path: 'login/parent', redirectTo: '/auth/parent-login', pathMatch: 'full' },
  { path: 'login/student', redirectTo: '/auth/access-code', pathMatch: 'full' },
  { path: 'student/home', redirectTo: '/student/dashboard', pathMatch: 'full' },
  { path: '**', redirectTo: '' },
];
