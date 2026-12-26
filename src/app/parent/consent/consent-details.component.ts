import { Component } from '@angular/core';

/**
 * "What we keep and why": the plain-words detail under every consent tick box (Add child and the one-time ask).
 * Changing it means changing CONSENT_VERSION in shared/parental-consent.ts and on the server.
 */
@Component({
  selector: 'app-consent-details',
  standalone: true,
  template: `
    <details class="what-we-keep">
      <summary>What we keep and why</summary>
      <ul>
        <li><b>What:</b> your child's first name and class, their answers, scores and practice time, and speaking help settings if you turn them on.</li>
        <li><b>Why:</b> only to pick the right practice and show you how they are doing. No ads. We never sell it.</li>
        <li><b>Who else sees it:</b> teachers or family only if you invite them. Our service providers store and process it for us: Google Firebase, Supabase and Render (storage and servers), and an AI assistant that helps write progress reviews.</li>
        <li><b>Your choice:</b> you can ask us to remove your child's data at any time from the Contact page.</li>
      </ul>
      <a class="policy" href="#/privacy" target="_blank" rel="noopener">Read the full privacy policy</a>
    </details>
  `,
  styles: [`
    .what-we-keep { color: #334155; font-size: .92rem; }
    .what-we-keep summary { cursor: pointer; font-weight: 700; color: #2563eb; }
    .policy { display: inline-block; margin-top: 6px; color: #2563eb; font-weight: 700; }
    .what-we-keep ul { margin: 6px 0 0; padding-left: 18px; display: grid; gap: 4px; text-align: left; }
  `],
})
export class ConsentDetailsComponent {}
