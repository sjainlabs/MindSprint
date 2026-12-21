import { CommonModule } from '@angular/common';
import { InstallAppComponent } from '../shared/components/install-app.component';
import { InstallService } from '../services/install.service';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { WHATSAPP_COMMUNITY_URL, isWhatsAppInvite } from '../shared/community';
import { AuthService } from '../services/auth.service';

interface SignInChoice {
  icon: string;
  who: string;
  /** What they need to sign in, so a teacher and an analyst can tell their doors apart */
  what: string;
  path: string;
  query?: Record<string, string>;
}

interface Reason {
  icon: string;
  title: string;
  /** The one line shown before it is opened */
  line: string;
  text: string;
  link: { label: string; path: string };
}

/**
 * The front door. New parents get the promise and one clear "get started"; everyone who already has an
 * account signs in from the panel beside it (below it on phones), so nobody scrolls to log in. The
 * detail lives on the About and How it works tabs.
 */
@Component({
  selector: 'app-landing-page',
  standalone: true,
  imports: [CommonModule, RouterLink, InstallAppComponent],
  template: `
    <main class="page">
      <!-- Someone who has signed in on this device before goes straight back in -->
      @if (adultSignedIn() || child) {
        <section class="welcome" aria-label="Welcome back">
          <span class="wave" aria-hidden="true">👋</span>
          <p>Welcome back!</p>
          <div class="welcome-actions">
            @if (child) {
              <a routerLink="/student/dashboard" class="btn primary">{{ child.name ? 'Continue as ' + child.name : 'Continue practising' }} ▶</a>
            }
            @if (adultSignedIn()) {
              <a [routerLink]="adultHome" class="btn" [class.primary]="!child" [class.ghost]="!!child">{{ adultLabel }} ▶</a>
            }
          </div>
        </section>
      }

      <!-- 1. Promise + sign-in, both on the first screen -->
      <section class="hero">
        <div class="pitch">
          <!-- The header shows the tagline on wider screens; phones hide it there, so it shows here instead -->
          <p class="eyebrow"><span class="wide-only">Maths practice · India (CBSE) &amp; US · K to Grade 12</span><span class="phone-only">AI-powered maths practice, created by a parent</span></p>
          <h1>Find where your child really is in maths, and grow them a little every day.</h1>
          <p class="sub">
            A 10-minute check finds their level, a few minutes a day builds from there, and AI finds <em>why</em> they lose marks.
            <span class="wide-only">Every two weeks it suggests what to work on next, and you decide.</span>
          </p>
          <div class="ctas">
            <a routerLink="/auth/parent-login" class="btn primary">Get started as a parent</a>
            <a routerLink="/how-it-works" class="btn ghost">See how it works</a>
            <a routerLink="/about" class="btn ghost">About us</a>
          </div>
          @if (install.available()) {
            <button type="button" class="btn get-app-cta" (click)="install.install()">📲 Get the free app</button>
          }
          <a routerLink="/study-guides" class="explore">Just looking? Try a study guide, no sign-up needed →</a>
          <ul class="facts" aria-label="At a glance">
            <li>📚 370+ topics, India (CBSE) &amp; US, K–12</li>
            <li>🧭 10-minute skill check</li>
            <li>📱 Phone, tablet or computer</li>
          </ul>
        </div>

        <aside class="signin" aria-labelledby="signin-title">
          <h2 id="signin-title">Sign in</h2>
          <ul>
            @for (c of choices; track c.who) {
              <li>
                <a class="choice" [routerLink]="c.path" [queryParams]="c.query ?? {}">
                  <span class="icon" aria-hidden="true">{{ c.icon }}</span>
                  <span class="text">
                    <span class="who">{{ c.who }}</span>
                    <span class="what">{{ c.what }}</span>
                  </span>
                  <span class="go" aria-hidden="true">→</span>
                </a>
              </li>
            }
          </ul>
        </aside>
      </section>

      <!-- 2. Why MindSprint: one line each, tap to read more -->
      <section class="reasons" aria-labelledby="why-title">
        <h2 id="why-title">Why families choose MindSprint-Math</h2>
        <ul>
          @for (r of reasons; track r.title) {
            <li>
              <details class="reason" [class.highlight]="r.icon === '🧠'">
                <summary>
                  <span class="r-icon" aria-hidden="true">{{ r.icon }}</span>
                  <span class="r-head">
                    <span class="r-title">{{ r.title }}</span>
                    <span class="r-line">{{ r.line }}</span>
                  </span>
                  <span class="chev" aria-hidden="true"></span>
                </summary>
                <div class="r-body">
                  <p>{{ r.text }}</p>
                  <a [routerLink]="r.link.path" class="more">{{ r.link.label }} →</a>
                </div>
              </details>
            </li>
          }
        </ul>
        <a routerLink="/about" class="story-line">Built by a parent, for their Grade 3 daughter. Read why →</a>
      </section>

      <!-- 3. Getting started -->
      <section class="steps-band" aria-labelledby="steps-title">
        <h2 id="steps-title">Get started in 3 steps</h2>
        <ol>
          @for (s of steps; track s.title; let i = $index) {
            <li>
              <span class="num" aria-hidden="true">{{ i + 1 }}</span>
              <div>
                <h3>{{ s.title }}</h3>
                <p>{{ s.text }}</p>
              </div>
            </li>
          }
        </ol>
      </section>

      <!-- Loaded when scrolled to, so it isn't in the first download -->
      @defer (on viewport) {
        <app-install-app />
      } @placeholder {
        <div aria-hidden="true"></div>
      }

      <!-- Families helping families -->
      <section class="community" *ngIf="communityUrl" aria-labelledby="community-title">
        <span class="community-icon" aria-hidden="true">💬</span>
        <div class="community-text">
          <h2 id="community-title">Join our WhatsApp community</h2>
          <p>Practice ideas, new features first, and help from other MindSprint-Math parents.</p>
        </div>
        <a class="btn whatsapp" [href]="communityUrl" target="_blank" rel="noopener noreferrer">Join on WhatsApp</a>
      </section>


      <footer class="footer">
        <nav aria-label="More about MindSprint-Math">
          <!-- How it works, About and Contact are also the 💡, ⓘ and ✉ buttons at the top of every page -->
          <a routerLink="/about">About MindSprint-Math</a>
          <!-- Plain web pages of every study guide, for search engines (built by the backend's npm run guide-pages) -->
          <a href="learn/">Free maths study guides</a>
        </nav>
        <p>© {{ year }} MindSprint-Math</p>
      </footer>
    </main>
  `,
  styles: [
    `
      :host { display: block; }
      .page { max-width: 1080px; margin: 0 auto; padding: 8px 16px 32px; display: grid; gap: 28px; }
      h1, h2, h3, p { margin: 0; }
      a:focus-visible { outline: 3px solid #6366f1; outline-offset: 2px; }

      /* Buttons */
      .btn { display: inline-flex; align-items: center; justify-content: center; min-height: 48px; padding: 0 20px; border-radius: 12px; font-weight: 800; text-decoration: none; }
      .btn.primary { background: #2563eb; color: #fff; box-shadow: 0 6px 16px rgba(37, 99, 235, 0.25); }
      .btn.primary:hover { background: #1d4ed8; }
      .phone-only { display: none; }
      .btn.ghost { background: #fff; color: #1e3a8a; border: 2px solid #c7d2fe; }
      .btn.ghost:hover { border-color: #93c5fd; }

      /* 1. Hero: pitch beside sign-in on wide screens, stacked on phones */
      .hero { display: grid; gap: 20px; align-items: start; }
      @media (min-width: 900px) { .hero { grid-template-columns: minmax(0, 1.35fr) minmax(300px, 1fr); gap: 32px; padding-top: 12px; } }
      .pitch { display: grid; gap: 16px; padding: 8px 0; }
      .eyebrow { font-size: 0.85rem; font-weight: 800; letter-spacing: 0.04em; text-transform: uppercase; color: #4f46e5; }
      h1 { font-size: clamp(1.45rem, 3.2vw, 2.05rem); line-height: 1.2; color: #1e1b4b; letter-spacing: -0.01em; }
      .sub { font-size: 1.08rem; line-height: 1.6; color: #334155; max-width: 60ch; }
      .sub em { font-style: normal; font-weight: 800; color: #4f46e5; }
      .ctas { display: flex; flex-wrap: wrap; gap: 10px; }
      .get-app-cta { justify-self: start; background: #fff; color: #1e3a8a; border: 2px solid #c7d2fe; cursor: pointer; }
      .explore { color: #4338ca; font-weight: 700; font-size: 0.92rem; text-decoration: none; }
      .explore:hover { text-decoration: underline; }

      /* Welcome back: only on a device that has signed in before */
      .welcome { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 14px; padding: 14px 16px; border-radius: 16px; background: #fff; border: 2px solid #c7d2fe; box-shadow: 0 6px 18px rgba(15, 23, 42, 0.06); }
      .welcome p { font-weight: 800; color: #1e1b4b; font-size: 1.05rem; flex: 1 1 auto; }
      .wave { font-size: 1.5rem; }
      .welcome-actions { display: flex; flex-wrap: wrap; gap: 8px; }
      .facts { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; }
      .facts li { padding: 6px 12px; border-radius: 999px; background: rgba(255, 255, 255, 0.85); border: 1px solid #e0e7ff; font-size: 0.85rem; font-weight: 600; color: #334155; }

      .signin { background: #fff; border-radius: 18px; padding: 18px; box-shadow: 0 12px 32px rgba(15, 23, 42, 0.1); border: 1px solid #e2e8f0; }
      .signin h2 { font-size: 1.1rem; color: #1e1b4b; margin-bottom: 10px; }
      .signin ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
      .choice { display: flex; align-items: center; gap: 12px; padding: 12px; border-radius: 12px; border: 2px solid #eef2ff; text-decoration: none; color: inherit; min-height: 44px; }
      .choice:hover { border-color: #93c5fd; background: #f8fbff; }
      .icon { flex: none; font-size: 1.5rem; }
      .text { display: grid; gap: 2px; min-width: 0; flex: 1; }
      .who { font-weight: 800; color: #0f172a; }
      .what { font-size: 0.82rem; color: #64748b; line-height: 1.35; }
      .go { flex: none; font-weight: 800; color: #2563eb; }

      /* Phones and tablets: sign-in fits on the first screen as a 2 × 2 grid, and the fact chips step aside */
      @media (max-width: 899px) {
        .signin ul { grid-template-columns: 1fr 1fr; }
        .choice { flex-direction: column; align-items: flex-start; gap: 4px; padding: 10px; }
        .go { display: none; }
        .what { font-size: 0.75rem; }
      }
      @media (max-width: 599px) {
        .page { gap: 20px; }
        /* Sign-in: just who, in a tight 2 × 2; each page explains what it needs */
        .signin { padding: 14px; }
        .signin h2 { margin-bottom: 8px; }
        .signin .what { display: none; }
        .choice { flex-direction: row; align-items: center; gap: 8px; padding: 10px; min-height: 52px; }
        .icon { font-size: 1.3rem; }
        .who { font-size: 0.92rem; line-height: 1.2; }
        .community-icon { display: none; }
        .facts, .wide-only, .btn.ghost { display: none; }
        .phone-only { display: inline; }
        .eyebrow { font-size: 0.75rem; }
        .pitch { gap: 10px; padding: 0; }
        .sub { font-size: 0.98rem; line-height: 1.5; }
        .ctas .btn.primary { flex: 1; }
        .welcome-actions, .welcome-actions .btn { flex: 1 1 100%; }
        .welcome .btn.ghost { display: inline-flex; }
        .steps-band { padding: 16px; }
        .steps-band ol { gap: 10px; }
        .num { width: 28px; height: 28px; font-size: 0.9rem; }
        .community { padding: 14px 16px; gap: 10px 12px; }
        .community-icon { font-size: 1.6rem; }
        .community p { font-size: 0.88rem; }
        .btn.whatsapp { width: 100%; }
      }

      /* 2. Reasons */
      .reasons h2, .steps-band h2 { font-size: 1.4rem; color: #1e1b4b; margin-bottom: 14px; }
      .reasons ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; align-items: start; }
      @media (min-width: 760px) { .reasons ul { grid-template-columns: repeat(3, 1fr); } }
      .reason { background: #fff; border-radius: 16px; box-shadow: 0 6px 18px rgba(15, 23, 42, 0.06); border: 1px solid #eef2ff; }
      .reason.highlight { border: 2px solid #c7d2fe; background: linear-gradient(180deg, #f5f3ff 0%, #ffffff 75%); }
      .reason summary { list-style: none; display: flex; align-items: center; gap: 12px; padding: 14px 16px; cursor: pointer; min-height: 48px; border-radius: 16px; }
      .reason summary::-webkit-details-marker { display: none; }
      .reason summary:focus-visible { outline: 3px solid #6366f1; outline-offset: 2px; }
      .r-icon { flex: none; font-size: 1.6rem; }
      .r-head { flex: 1; display: grid; gap: 2px; min-width: 0; }
      .r-title { font-weight: 800; color: #0f172a; }
      .r-line { font-size: 0.88rem; color: #64748b; line-height: 1.35; }
      /* A drawn chevron: turns cleanly, unlike a text glyph */
      .chev { flex: none; width: 9px; height: 9px; margin: 0 4px 4px; border-right: 2.5px solid #4f46e5; border-bottom: 2.5px solid #4f46e5; transform: rotate(45deg); transition: transform 0.15s; }
      .reason[open] .chev { transform: rotate(225deg); margin: 4px 4px 0; }
      @media (prefers-reduced-motion: reduce) { .chev { transition: none; } }
      .r-body { display: grid; gap: 8px; padding: 0 16px 16px; }
      .r-body p { color: #475569; line-height: 1.55; font-size: 0.95rem; }
      .more { color: #1d4ed8; font-weight: 700; text-decoration: none; font-size: 0.92rem; }
      .more:hover { text-decoration: underline; }
      .story-line { display: inline-block; margin-top: 12px; color: #4338ca; font-weight: 700; font-size: 0.92rem; text-decoration: none; }
      .story-line:hover { text-decoration: underline; }

      /* 3. Steps */
      .steps-band { background: #fff; border-radius: 18px; padding: 20px; box-shadow: 0 8px 24px rgba(15, 23, 42, 0.06); }
      .steps-band ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 16px; }
      @media (min-width: 760px) { .steps-band ol { grid-template-columns: repeat(3, 1fr); } }
      .steps-band li { display: flex; gap: 12px; align-items: flex-start; }
      .num { flex: none; display: grid; place-items: center; width: 34px; height: 34px; border-radius: 50%; background: #2563eb; color: #fff; font-weight: 800; }
      .steps-band h3 { font-size: 1rem; color: #0f172a; margin-bottom: 4px; }
      .steps-band p { color: #475569; line-height: 1.5; font-size: 0.93rem; }

      /* WhatsApp community */
      .community { display: flex; flex-wrap: wrap; align-items: center; gap: 14px 18px; padding: 18px 20px; border-radius: 18px; background: #f0fdf4; border: 2px solid #bbf7d0; }
      .community-icon { font-size: 2.2rem; line-height: 1; }
      .community-text { flex: 1 1 260px; display: grid; gap: 4px; }
      .community h2 { font-size: 1.15rem; color: #14532d; }
      .community p { color: #166534; line-height: 1.5; }
      .btn.whatsapp { background: #128c3e; color: #fff; white-space: nowrap; }
      .btn.whatsapp:hover { background: #0f7a35; }

      /* 4. Final call */


      /* Footer: the places public sites keep About (and later privacy and contact) */
      .footer { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; padding: 4px 4px 0; border-top: 1px solid #e2e8f0; padding-top: 16px; font-size: 0.9rem; color: #64748b; }
      .footer nav { display: flex; flex-wrap: wrap; gap: 16px; }
      .footer a { color: #334155; font-weight: 600; text-decoration: none; }
      .footer a:hover { text-decoration: underline; }
    `,
  ],
})
export class LandingPageComponent {
  /** "Get the free app" under the main buttons, while this device can install it */
  readonly install = inject(InstallService);
  private readonly auth = inject(AuthService);
  /** A child signed in with their code on this device */
  readonly child = this.auth.signedInChild();
  /** A parent, teacher or family member still signed in with Google here (known a moment after load) */
  readonly adultSignedIn = signal(this.auth.isParentLoggedIn());
  readonly adultHome = this.auth.adultHome();
  readonly adultLabel =
    this.adultHome === '/teacher' ? 'Continue to your students' : this.adultHome === '/shared' ? 'Continue to shared progress' : 'Continue to parent dashboard';

  constructor() {
    const stop = this.auth.onAuthStateChanged((user) => this.adultSignedIn.set(!!user));
    inject(DestroyRef).onDestroy(stop);
  }

  readonly year = new Date().getFullYear();
  readonly communityUrl = isWhatsAppInvite(WHATSAPP_COMMUNITY_URL) ? WHATSAPP_COMMUNITY_URL.trim() : '';
  readonly choices: SignInChoice[] = [
    { icon: '👪', who: 'Parent', what: 'Sign in with Google', path: '/auth/parent-login' },
    { icon: '🎒', who: 'Student', what: 'Enter the 6-character code from your parent', path: '/auth/access-code' },
    { icon: '👩‍🏫', who: 'Teacher or tutor', what: 'Sign in with Google to see your students', path: '/auth/parent-login', query: { role: 'teacher' } },
    { icon: '👵', who: 'Family & friends', what: "See a child's progress a parent shared with you", path: '/auth/parent-login', query: { role: 'viewer' } },
  ];

  readonly reasons: Reason[] = [
    {
      icon: '🧭',
      title: 'Starts at the right level',
      line: 'A short check finds their real level in each area',
      text: 'School grade and maths level often differ. A short check places your child in each area of maths, even years ahead or behind, so practice is never too easy or too hard.',
      link: { label: 'About the skill check', path: '/about' },
    },
    {
      icon: '🧠',
      title: 'AI that finds the why',
      line: 'Finds the skill behind the mistakes, every two weeks',
      text: 'Every two weeks, AI reviews your child\'s answers and finds the skill underneath the mistakes. If long division keeps going wrong, the real gap is often the multiplying inside it, so the plan builds that first.',
      link: { label: 'How the analysis works', path: '/about' },
    },
    {
      icon: '🤝',
      title: 'You stay in charge',
      line: 'Nothing changes in the plan without your yes',
      text: 'Nothing changes in the plan until you or their teacher approve it. See every worksheet, test and minute practised, add a teacher or tutor, and set your own tests and rewards.',
      link: { label: 'The parent guide', path: '/how-it-works' },
    },
  ];

  readonly steps = [
    { title: 'Add your child', text: 'Sign in with Google; your child gets a login code.' },
    { title: 'Find their skill band', text: 'About 20 questions, no timer.' },
    { title: 'A little every day', text: 'A few minutes a day; you see the progress.' },
  ];
}
