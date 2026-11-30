import { Component, input, output } from '@angular/core';
import { CURRICULUM_OPTIONS, type Curriculum } from '../shared/curricula';

/**
 * Tick India, US or both. The child then practises shared maths plus each ticked country's own
 * topics. At least one stays ticked.
 */
@Component({
  selector: 'app-curricula-picker',
  standalone: true,
  template: `
    <fieldset class="picker">
      <legend>School maths to follow</legend>
      <p class="help">Tick both if your child needs both, for example after a move.</p>
      @for (option of options; track option.value) {
        <label class="option" [class.on]="value().includes(option.value)">
          <input
            type="checkbox"
            [checked]="value().includes(option.value)"
            [disabled]="value().length === 1 && value().includes(option.value)"
            (change)="toggle(option.value)"
          />
          <span class="text">
            <span class="name">{{ option.label }}</span>
            <span class="hint">{{ option.hint }}</span>
          </span>
        </label>
      }
    </fieldset>
  `,
  styles: [
    `
      .picker { border: 0; margin: 0; padding: 0; display: grid; gap: 8px; }
      legend { font-weight: 700; color: #0f172a; padding: 0; margin-bottom: 2px; }
      .help { margin: 0; color: #64748b; font-size: 0.85rem; }
      .option { display: flex; gap: 10px; align-items: flex-start; border: 2px solid #e2e8f0; border-radius: 12px; padding: 10px 12px; cursor: pointer; }
      .option.on { border-color: #2563eb; background: #eff6ff; }
      .option:has(input:focus-visible) { outline: 3px solid #6366f1; outline-offset: 2px; }
      input { width: 20px; height: 20px; margin: 2px 0 0; flex: none; accent-color: #2563eb; }
      input:disabled { cursor: not-allowed; }
      .text { display: grid; gap: 2px; }
      .name { font-weight: 700; color: #0f172a; }
      .hint { color: #475569; font-size: 0.85rem; }
    `,
  ],
})
export class CurriculaPickerComponent {
  readonly value = input.required<Curriculum[]>();
  readonly valueChange = output<Curriculum[]>();
  readonly options = CURRICULUM_OPTIONS;

  toggle(curriculum: Curriculum): void {
    const current = this.value();
    const next = current.includes(curriculum) ? current.filter((item) => item !== curriculum) : [...current, curriculum];
    if (next.length === 0) return;
    this.valueChange.emit(this.options.map((option) => option.value).filter((item) => next.includes(item)));
  }
}
