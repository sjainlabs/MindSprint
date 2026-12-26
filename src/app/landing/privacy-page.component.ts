import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * The privacy policy, in plain words, for parents in India (DPDP Act) and the US (COPPA). It describes what the app
 * really does; when the app changes what it keeps, change this page, its version, and (if children's data is
 * affected) the consent wording and CONSENT_VERSION. Marked as a draft until a lawyer has reviewed it.
 */
@Component({
  selector: 'app-privacy-page',
  standalone: true,
  imports: [RouterLink],
  template: `
    <main class="page">
      <p class="draft" role="note">📝 Draft for legal review, version {{ version }}. It describes how the app works today.</p>
      <h1>Privacy policy</h1>
      <p class="lead">MindSprint-Math is maths practice for children, used with a parent. We keep as little as we can, we never show ads, and we never sell anything about you or your child.</p>

      <nav class="toc" aria-label="On this page">
        @for (item of sections; track item.id; let last = $last) {
          <a [href]="'#/privacy'" (click)="$event.preventDefault(); go(item.id)">{{ item.label }}</a>@if (!last) { · }
        }
      </nav>

      <section id="short">
        <h2>The short version</h2>
        <ul>
          <li>A <b>parent</b> signs in with Google and adds their child. We ask the parent's permission first.</li>
          <li>Children sign in with a <b>six-letter code</b>, with no email and no password.</li>
          <li>We keep the child's <b>first name, class and maths work</b> to pick the right practice and show the parent how it's going.</li>
          <li><b>No ads, no tracking, no selling.</b> Nothing is shared unless you invite someone.</li>
          <li>You can <b>delete all of your child's data</b> yourself at any time: ⋯ menu → Delete all data.</li>
        </ul>
      </section>

      <section id="children">
        <h2>Children and parental consent</h2>
        <p>The app is for children, so a parent or guardian sets it up. Before we keep anything about a child, the parent ticks a box agreeing to it, and we save when they agreed and to which wording. If the wording changes in a way that affects children's data, we ask again.</p>
        <p>We don't ask children for an email, phone number, photo or address. We don't use children's data for advertising, and we don't build profiles of children for anything other than their maths practice. This follows the US Children's Online Privacy Protection Act (COPPA) and India's Digital Personal Data Protection Act, 2023 (DPDP), which treats everyone under 18 as a child.</p>
      </section>

      <section id="what">
        <h2>What we keep</h2>
        <h3>About the parent (and teachers or family you invite)</h3>
        <ul>
          <li>Your name and email from your Google sign-in, and your account id.</li>
          <li>Your time zone and, if you turn on reminders, your phone's address for notifications.</li>
          <li>Ratings and problem reports you choose to send us.</li>
        </ul>
        <h3>About the child</h3>
        <ul>
          <li>The first name you type (a nickname is fine), their class, and which school maths they follow (India, US or both).</li>
          <li>Their login code, and when they last signed in with it.</li>
          <li>Their answers, scores, time spent, skill check results, mistakes and Daily Challenge progress.</li>
          <li>Stars, rewards, flash card and abacus progress.</li>
          <li>Two-weekly progress reviews and the learning plan you approve.</li>
          <li>Speaking help settings, only if you turn them on.</li>
          <li>Your consent record.</li>
        </ul>
        <h3>On your device</h3>
        <p>The app saves a few things in your browser so it works smoothly: who is signed in, settings such as sound and language, and work in progress. We don't use advertising or tracking cookies.</p>
        <h3>The microphone</h3>
        <p>If a child taps the 🎤 button to say an answer, their browser turns speech into text using its own speech service (for example Google in Chrome, Apple in Safari). We receive only the text, never a recording.</p>
      </section>

      <section id="why">
        <h2>Why we keep it</h2>
        <ul>
          <li>To find your child's level and choose the right next practice.</li>
          <li>To show you, and the people you invite, how they are doing.</li>
          <li>To send the reminders you ask for.</li>
          <li>To fix problems and make the app better (looking at how the app is used overall, not to profile a child).</li>
        </ul>
        <p>We rely on your consent. You can withdraw it at any time by deleting your child's data.</p>
      </section>

      <section id="who">
        <h2>Who else sees it</h2>
        <ul>
          <li><b>People you invite:</b> a teacher you link, or family you share reports with. You can remove them in the ⋯ menu.</li>
          <li><b>Our service providers</b>, who store and process data for us and may not use it for anything else:
            Google Firebase (sign-in and storage), Supabase (database), Render (our servers), GitHub Pages (the website),
            your browser's notification service (reminders), and Anthropic (the AI assistant, see below).</li>
          <li><b>Videos:</b> study guides can play YouTube videos in privacy-enhanced mode, and only after you tap play. Video links open on YouTube, under YouTube's own policy.</li>
          <li><b>The law:</b> only if we are legally required to.</li>
        </ul>
        <p>We never sell or rent personal data, and we never show ads. Our providers may store data outside your country (for example in the US).</p>
      </section>

      <section id="ai">
        <h2>The AI assistant</h2>
        <p>Every two weeks of practice, an AI assistant (Claude, made by Anthropic) reads a child's first name, class and practice results to draft a progress review and suggest what to work on. A person always decides: <b>the parent reads every suggestion and approves or rejects it</b> before anything changes. The AI doesn't contact children and doesn't make decisions on its own.</p>
      </section>

      <section id="rights">
        <h2>Your choices and rights</h2>
        <ul>
          <li><b>See it:</b> your dashboard shows your child's progress, reports and reviews. For a full copy, write to us.</li>
          <li><b>Correct it:</b> ⋯ menu → Edit child.</li>
          <li><b>Pause it:</b> ⋯ menu → Remove child. Your child leaves the dashboard and their code stops working; their work is kept in case you come back.</li>
          <li><b>Delete it:</b> ⋯ menu → Delete all data. This erases everything about your child from our databases straight away and cannot be undone. We keep one note that a deletion happened, with no name or answers in it.</li>
          <li><b>Withdraw consent</b> at any time, by deleting, or by writing to us.</li>
          <li><b>Complain:</b> write to us first and we will reply within 30 days. In India you can also go to the Data Protection Board of India; in the US, to the Federal Trade Commission.</li>
        </ul>
      </section>

      <section id="keep">
        <h2>How long we keep it</h2>
        <p>While your account is in use. If you delete your child's data, it is erased from our databases at once; copies in our providers' backups expire on their schedule. If an account is unused for two years, we may delete it after trying to reach you.</p>
      </section>

      <section id="safe">
        <h2>Keeping it safe</h2>
        <ul>
          <li>Everything travels encrypted (HTTPS). Parents sign in through Google.</li>
          <li>Only the child's own parent can change or delete them; teachers and family can only see what you share.</li>
          <li>Wrong login code guesses are slowed down and blocked.</li>
          <li>If there is ever a breach that affects you, we will tell you and the authorities as the law requires.</li>
        </ul>
      </section>

      <section id="contact">
        <h2>Contact and grievances</h2>
        <p>Questions, a copy of your data, or a complaint: email <a [href]="'mailto:' + email + '?subject=Privacy'">{{ email }}</a>, or use the <a routerLink="/contact">Contact page</a>. Grievance officer: [name to be added before launch].</p>
        <p class="small">Who we are: MindSprint-Math, [legal name and address to be added before launch].</p>
      </section>

      <section>
        <h2>Changes to this policy</h2>
        <p>We will update this page and its version when the app changes what it keeps. If a change affects children's data, we will ask parents again before it applies.</p>
      </section>
    </main>
  `,
  styles: [`
    .page { max-width: 760px; margin: 0 auto; padding: 8px 16px 40px; color: #1e293b; line-height: 1.6; }
    .draft { margin: 0 0 12px; padding: 10px 14px; border-radius: 12px; background: #fef3c7; color: #78350f; font-weight: 700; }
    h1 { margin: 0 0 6px; font-size: 1.9rem; color: #1e1b4b; }
    .lead { font-size: 1.1rem; color: #334155; }
    .toc { margin: 12px 0 8px; padding: 10px 14px; border-radius: 12px; background: #f1f5f9; font-size: .92rem; line-height: 1.9; }
    section { scroll-margin-top: 80px; }
    h2 { margin: 26px 0 6px; font-size: 1.3rem; color: #1e1b4b; }
    h3 { margin: 14px 0 4px; font-size: 1.02rem; color: #334155; }
    ul { padding-left: 20px; display: grid; gap: 4px; }
    a { color: #4338ca; font-weight: 700; }
    .small { font-size: .9rem; color: #64748b; }
  `],
})
export class PrivacyPageComponent {
  readonly version = '2026-12-26';
  /** "On this page": scrolled to in place (a #anchor link would clash with the app's #/ page addresses) */
  readonly sections = [
    { id: 'short', label: 'The short version' }, { id: 'children', label: 'Children' }, { id: 'what', label: 'What we keep' },
    { id: 'why', label: 'Why' }, { id: 'who', label: 'Who else sees it' }, { id: 'ai', label: 'AI' }, { id: 'rights', label: 'Your choices' },
    { id: 'keep', label: 'How long' }, { id: 'safe', label: 'Keeping it safe' }, { id: 'contact', label: 'Contact' },
  ];

  go(id: string): void {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  readonly email = 'sjlabs.mindsprint@gmail.com';
}
