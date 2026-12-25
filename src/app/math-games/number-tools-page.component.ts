import { Component } from '@angular/core';
import { NumberToolsComponent } from '../shared/manipulatives/number-tools.component';

/** Math Games → Number tools: ten frames, a number line and base-ten blocks to play with freely */
@Component({
  selector: 'app-number-tools-page',
  standalone: true,
  imports: [NumberToolsComponent],
  template: `
    <section class="intro">
      <h2>🧰 Number tools</h2>
      <p>The same tools children use in class. Make 10 with counters, hop along a number line, or build numbers from tens and ones.</p>
    </section>
    <app-number-tools />
  `,
  styles: [`
    :host { display: grid; gap: 12px; }
    .intro h2 { margin: 0 0 4px; font-size: 1.15rem; }
    .intro p { margin: 0; color: #475569; line-height: 1.5; }
  `],
})
export class NumberToolsPageComponent {}
