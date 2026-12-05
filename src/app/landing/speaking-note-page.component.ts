import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * A note for parents of a child who stammers: how to talk with them, when to see a speech therapist,
 * and where to find one in India and the US. General information from the Stuttering Foundation and
 * ASHA, not advice for one child; MindSprint-Math is a maths app and doesn't treat stammering.
 */
@Component({
  selector: 'app-speaking-note-page',
  standalone: true,
  imports: [RouterLink],
  template: `
    <main class="page">
      <section class="card head">
        <h1>🗣️ A note for parents: when your child stammers</h1>
        <p>
          Many young children stammer (also called stuttering) for a while as their speech grows. It is nobody's fault, not
          your child's and not yours, and most children who start young grow out of it. Some need a speech therapist's help,
          and help early works best.
        </p>
      </section>

      <section class="card">
        <h2>Talking with your child</h2>
        <p class="lead">From the Stuttering Foundation's tips for parents. They are good habits for talking with any child.</p>
        <ul>
          <li><strong>Slow down yourself.</strong> Speak in an unhurried way with plenty of pauses, and wait a moment after your child finishes before you answer.</li>
          <li><strong>Let them finish.</strong> Don't finish their words or sentences, interrupt, sigh or look away while they're stuck. Keep looking at them, relaxed.</li>
          <li><strong>Listen to what, not how.</strong> Answer what they said, not the way they said it.</li>
          <li><strong>Make talking fun.</strong> Set aside a few calm minutes a day to talk about what interests them, with no rush and no screens.</li>
          <li><strong>Talk about it when they do.</strong> If your child asks, talk about stammering in a matter-of-fact way, at their level.</li>
          <li><strong>Treat them like everyone else.</strong> Same rules, same chances to speak, same praise for what they do.</li>
        </ul>
      </section>

      <section class="card">
        <h2>When to see a speech therapist</h2>
        <p class="lead">Ask for an assessment if any of these fit, or if you're simply worried. Waiting rarely helps.</p>
        <ul>
          <li>The stammering has lasted <strong>6 months or more</strong> (or 3 to 6 months in a child over 3).</li>
          <li>It started at <strong>3½ or older</strong>, or your child is already at school.</li>
          <li>Someone in the family stammers, or stammered as a child.</li>
          <li>You see <strong>tension or struggle</strong>: tight face or lips, blocks where no sound comes, extra movements.</li>
          <li>Your child <strong>avoids talking</strong>, swaps words, or is upset or embarrassed about speaking.</li>
          <li>There are other worries about their speech or language.</li>
        </ul>
      </section>

      <section class="card">
        <h2>Finding help</h2>
        <ul>
          <li>
            <strong>India:</strong> see a speech-language pathologist registered with the
            <a href="https://rehabcouncil.nic.in/" target="_blank" rel="noopener noreferrer">Rehabilitation Council of India</a>
            (ask for their CRR registration number). The
            <a href="https://aiishmysore.in/" target="_blank" rel="noopener noreferrer">All India Institute of Speech and Hearing</a>
            in Mysuru also runs clinics. Your paediatrician can recommend someone near you.
          </li>
          <li>
            <strong>US:</strong> under 3, ask your state's Early Intervention programme; from 3, your public school district.
            Both assess for free. ASHA's <a href="https://find.asha.org/pro/" target="_blank" rel="noopener noreferrer">ProFind</a>
            lists certified speech-language pathologists.
          </li>
          <li>
            <strong>For you:</strong> the <a href="https://www.stutteringhelp.org/" target="_blank" rel="noopener noreferrer">Stuttering Foundation</a>
            has free booklets and videos for parents, and
            <a href="https://www.asha.org/public/speech/disorders/stuttering/" target="_blank" rel="noopener noreferrer">ASHA's page on stuttering</a> explains it simply.
          </li>
        </ul>
      </section>

      <section class="card app">
        <h2>What MindSprint-Math does</h2>
        <p>
          MindSprint-Math is a maths app and doesn't treat stammering. It tries not to get in the way: speaking answers is always
          optional and is never marked, and in <strong>Speaking help</strong> on your child's card you can turn on
          <em>Take my time</em> (the 🎤 waits through pauses and stammered sounds count once), a slower reading voice, or hide the 🎤.
        </p>
        <a routerLink="/parent/dashboard" class="button">Back to your children</a>
        <p class="small">This page is general information, not medical advice for your child. A speech therapist can tell you what fits them.</p>
      </section>
    </main>
  `,
  styles: [
    `
      .page { max-width: 760px; margin: 0 auto; padding: 16px; display: grid; gap: 14px; }
      .card { background: #fff; border-radius: 16px; padding: 20px; box-shadow: 0 8px 24px rgba(15, 23, 42, 0.08); display: grid; gap: 10px; }
      h1, h2, p { margin: 0; }
      h1 { font-size: 1.45rem; color: #1e1b4b; line-height: 1.3; }
      h2 { font-size: 1.15rem; color: #1e1b4b; }
      p, li { color: #334155; line-height: 1.6; }
      .lead { color: #475569; font-size: 0.95rem; }
      ul { margin: 0; padding-left: 20px; display: grid; gap: 8px; list-style: disc; }
      li::marker { color: #6366f1; }
      a { color: #1d4ed8; font-weight: 700; }
      a:focus-visible { outline: 3px solid #6366f1; outline-offset: 2px; border-radius: 4px; }
      .app { border: 2px solid #c7d2fe; }
      .button { justify-self: start; display: inline-flex; align-items: center; min-height: 44px; padding: 0 16px; border-radius: 12px; background: #2563eb; color: #fff; text-decoration: none; }
      .small { font-size: 0.85rem; color: #64748b; }
    `,
  ],
})
export class SpeakingNotePageComponent {}
