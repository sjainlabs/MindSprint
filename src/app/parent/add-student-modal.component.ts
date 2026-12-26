import { CommonModule } from '@angular/common';
import { gradeForSyllabus, gradeOptionsFor } from '../shared/utils/school-grade';
import { Component, Input, EventEmitter, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { guessCurricula, type Curriculum } from '../shared/curricula';
import { CurriculaPickerComponent } from './curricula-picker.component';
import { consentAnswer, type ConsentAnswer } from '../shared/parental-consent';

export interface AddStudentPayload {
  childName: string;
  grade: string;
  curricula: Curriculum[];
  consent: ConsentAnswer;
}

@Component({
  selector: 'app-add-student-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, CurriculaPickerComponent],
  template: `
    <div class="backdrop" (click)="closed.emit()">
      <section class="modal" (click)="$event.stopPropagation()">
        <h2>Add Student</h2>
        <label class="label" for="child-name">Child Name</label>
        <input id="child-name" class="input" [(ngModel)]="childName" placeholder="Child name" />

        <label class="label" for="grade">Grade</label>
        <select id="grade" class="input" [(ngModel)]="grade">
          <option value="">Select grade</option>
          <option *ngFor="let option of grades" [value]="option.value">{{ option.label }}</option>
        </select>

        <app-curricula-picker [value]="curricula" (valueChange)="setCurricula($event)" />

        <label class="consent">
          <input type="checkbox" [(ngModel)]="agreed" />
          <span>I am {{ childName.trim() || 'this child' }}'s parent or guardian, and I agree that MindSprint can keep their name, class and maths work to make their practice and reports.</span>
        </label>
        <details class="what-we-keep">
          <summary>What we keep and why</summary>
          <ul>
            <li><b>What:</b> your child's first name and class, their answers, scores and practice time, and speaking help settings if you turn them on.</li>
            <li><b>Why:</b> only to pick the right practice and show you how they are doing. No ads. We never sell it.</li>
            <li><b>Who else sees it:</b> teachers or family only if you invite them. Our service providers store and process it for us: Google Firebase, Supabase and Render (storage and servers), and an AI assistant that helps write progress reviews.</li>
            <li><b>Your choice:</b> you can ask us to remove your child's data at any time from the Contact page.</li>
          </ul>
        </details>

        <div class="actions">
          <button class="secondary" (click)="closed.emit()">Cancel</button>
          <button class="primary" (click)="submit()" [disabled]="busy || !childName.trim() || !grade || !agreed">{{ busy ? 'Creating…' : 'Create' }}</button>
        </div>
      </section>
    </div>
  `,
  styles: [
    `
      .backdrop { position: fixed; inset: 0; background: rgba(15, 23, 42, 0.5); display: grid; place-items: center; padding: 16px; }
      .modal { width: min(440px, 100%); box-sizing: border-box; max-height: calc(100vh - 32px); overflow-y: auto; background: #fff; border-radius: 16px; padding: 16px; display: grid; gap: 10px; }
      .label { font-weight: 700; color: #0f172a; }
      .input { border: 2px solid #cbd5e1; border-radius: 12px; padding: 12px; font-size: 1rem; }
      .actions { display: flex; gap: 10px; justify-content: flex-end; }
      button { border: 0; border-radius: 10px; padding: 10px 14px; font-weight: 700; }
      .primary { background: #2563eb; color: #fff; }
      .primary:disabled { opacity: 0.6; }
      .secondary { background: #e2e8f0; color: #0f172a; }
      h2 { margin: 0; }
      .consent { display: flex; gap: 10px; align-items: flex-start; padding: 10px; border-radius: 12px; background: #f1f5f9; color: #0f172a; line-height: 1.4; cursor: pointer; }
      .consent input { width: 22px; height: 22px; flex: none; margin: 1px 0 0; accent-color: #2563eb; }
      .what-we-keep { color: #334155; font-size: .92rem; }
      .what-we-keep summary { cursor: pointer; font-weight: 700; color: #2563eb; }
      .what-we-keep ul { margin: 6px 0 0; padding-left: 18px; display: grid; gap: 4px; }
    `,
  ],
})
export class AddStudentModalComponent {
  /** While the child is being saved, so a double tap can't add them twice */
  @Input() busy = false;
  @Output() readonly saved = new EventEmitter<AddStudentPayload>();
  @Output() readonly closed = new EventEmitter<void>();

  childName = '';
  grade = '';
  curricula: Curriculum[] = guessCurricula();
  /** The parent's agreement; Create stays off until it is ticked */
  agreed = false;

  /** LKG and UKG for Indian maths, Kindergarten for US maths */
  get grades() {
    return gradeOptionsFor(this.curricula, this.grade);
  }

  setCurricula(curricula: Curriculum[]): void {
    this.curricula = curricula;
    this.grade = gradeForSyllabus(this.grade, curricula);
  }

  submit(): void {
    if (this.busy || !this.agreed) return;
    this.saved.emit({ childName: this.childName.trim(), grade: this.grade, curricula: this.curricula, consent: consentAnswer() });
  }
}
