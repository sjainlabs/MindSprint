import { Component, input } from '@angular/core';
import { QuestionVisualComponent } from '../components/question-visual.component';
import type { TopicExample } from '../../services/practice-config.service';

/**
 * Under a topic's name in a list: what it is about, and one example question (with its picture when
 * the question needs one, like a clock), so a parent or child can see what the topic asks.
 */
@Component({
  selector: 'app-topic-summary',
  standalone: true,
  imports: [QuestionVisualComponent],
  template: `
    @if (description()) {
      <span class="about">{{ description() }}</span>
    }
    @if (example(); as ex) {
      <span class="example">
        <span class="label">e.g.</span>
        <span class="prompt" translate="no">{{ ex.prompt }}</span>
      </span>
      @if (ex.visual) {
        <span class="picture"><app-question-visual [visual]="ex.visual" /></span>
      }
    }
  `,
  styles: [
    `
      :host { display: grid; gap: 2px; min-width: 0; font-size: 0.85rem; line-height: 1.35; color: #475569; }
      .about { overflow-wrap: anywhere; }
      .example { display: flex; gap: 6px; align-items: baseline; min-width: 0; }
      .label { flex: none; font-weight: 700; color: #6366f1; }
      .prompt { overflow-wrap: anywhere; color: #1e293b; font-family: inherit; }
      .picture { display: block; max-width: 220px; }
    `,
  ],
})
export class TopicSummaryComponent {
  readonly description = input<string | null | undefined>('');
  readonly example = input<TopicExample | null | undefined>(null);
}
