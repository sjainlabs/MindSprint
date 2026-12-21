import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AboutContentComponent } from './about-content.component';

/** The About tab: what MindSprint-Math is, why it was built, what it solves, and a way in. */
@Component({
  selector: 'app-about-page',
  standalone: true,
  imports: [RouterLink, AboutContentComponent],
  template: `
    <main class="page">
      <section class="card head">
        <h1>ℹ️ About MindSprint-Math</h1>
        <p>
          MindSprint-Math is an AI-powered maths practice app for children from kindergarten to Grade 12, created by a
          parent. It finds where each child
          really is, gives them a plan and a few minutes of practice every day, and shows parents and teachers how
          they're doing.
        </p>
      </section>

      <!-- The founder's story, kept anonymous on purpose: no names, photos, school or city -->
      <section class="card story" aria-labelledby="story-title">
        <h2 id="story-title">Why I built MindSprint-Math</h2>
        <p>
          I'm a parent who writes software. My daughter is in Grade 3. Like a lot of families, we signed her up at a
          maths centre, and most days she worked through a stack of worksheets.
        </p>
        <p>
          She did the work. But when she got something wrong, I couldn't tell why. Was it the idea itself, a careless
          slip, or a gap from the year before? Every child got the same sheets, and all I ever saw was a score.
        </p>
        <p>So I started building what I wished we had:</p>
        <ul>
          <li><strong>A short check</strong> that finds where she really is, not just where her grade says she should be.</li>
          <li><strong>A few minutes of practice a day</strong> that moves on when she's ready and comes back to what she finds hard.</li>
          <li><strong>A look at her mistakes every two weeks</strong> that explains the <em>why</em> and suggests what to work on next, with me making the call.</li>
        </ul>
        <p>
          That became MindSprint-Math, and she was its first user. I hold it to the standard I want for my own child.
          If something isn't working for yours, <a routerLink="/contact">tell me</a>. I read every message, and I'll fix it.
        </p>
        <p class="sign">A parent, and the maker of MindSprint-Math</p>
      </section>

      <app-about-content />
      <section class="card cta">
        <a routerLink="/auth/parent-login" class="button primary">👪 Get started as a parent</a>
      </section>
    </main>
  `,
  styles: [
    `
      .page { max-width: 760px; margin: 0 auto; padding: 16px; display: grid; gap: 16px; }
      .card { background: #fff; border-radius: 16px; padding: 20px; box-shadow: 0 8px 24px rgba(15, 23, 42, 0.08); }
      h1, p { margin: 0; }
      .head { display: grid; gap: 10px; }
      h1 { font-size: 1.5rem; color: #1e1b4b; }
      .story { display: grid; gap: 12px; border-left: 4px solid #6d28d9; }
      .story h2 { margin: 0; font-size: 1.25rem; color: #1e1b4b; }
      .story ul { margin: 0; padding-left: 20px; list-style: disc; display: grid; gap: 6px; color: #334155; line-height: 1.55; }
      .story a { color: #1d4ed8; font-weight: 700; }
      .story a:focus-visible { outline: 3px solid #6366f1; outline-offset: 2px; border-radius: 4px; }
      .sign { font-style: italic; color: #64748b; }
      p { color: #334155; line-height: 1.55; }
      .cta { display: grid; gap: 12px; }
      .button { display: block; text-align: center; border: 1px solid #cbd5e1; border-radius: 12px; padding: 14px; text-decoration: none; color: #0f172a; font-weight: 700; }
      .button.primary { background: #2563eb; border-color: #2563eb; color: #fff; }
      .button:focus-visible { outline: 3px solid #6366f1; outline-offset: 2px; }
    `,
  ],
})
export class AboutPageComponent {}
