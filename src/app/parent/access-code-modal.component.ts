import { CommonModule } from '@angular/common';
import { ShareLoginComponent } from './share-login.component';
import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'app-access-code-modal',
  standalone: true,
  imports: [CommonModule, ShareLoginComponent],
  template: `
    <div class="backdrop" (click)="closed.emit()">
      <section class="modal" role="dialog" aria-labelledby="code-title" (click)="$event.stopPropagation()">
        <h2 id="code-title">{{ childName ? childName + "'s login code" : 'Student Access Code' }}</h2>
        <p>On their own device, your child taps the link you send, or opens the site, taps "I'm a student" and types this code.</p>
        <p class="code" translate="no">{{ code }}</p>
        <div class="send">
          <app-share-login [code]="code" [childName]="childName || 'your child'" [showCode]="false" />
        </div>
        @if (offerSkillCheck) {
          <div class="next">
            <p class="next-title">🧭 Best first step: the skill check</p>
            <p class="next-text">
              About 20 questions, no timer. It finds where <span translate="no">{{ childName || 'your child' }}</span> really is,
              so daily practice is never too easy or too hard.
            </p>
            <button class="start" (click)="startSkillCheck.emit()">Start it now on this device ▶</button>
          </div>
        }
        <button [class.secondary]="offerSkillCheck" (click)="closed.emit()">{{ offerSkillCheck ? 'Later' : 'Done' }}</button>
      </section>
    </div>
  `,
  styles: [
    `
      .backdrop { position: fixed; inset: 0; background: rgba(15, 23, 42, 0.5); display: grid; place-items: center; padding: 16px; z-index: 50; }
      .modal { width: min(400px, 100%); background: #fff; border-radius: 16px; padding: 18px; display: grid; gap: 10px; text-align: center; }
      .code { font-size: 2rem; letter-spacing: 0.12em; font-weight: 800; margin: 4px 0; }
      button { border: 0; border-radius: 12px; background: #2563eb; color: #fff; padding: 12px; font-weight: 700; cursor: pointer; }
      button.secondary { background: #f1f5f9; color: #334155; }
      .next { display: grid; gap: 8px; text-align: left; background: #f5f3ff; border: 2px solid #c4b5fd; border-radius: 14px; padding: 12px; }
      .next-title { font-weight: 800; color: #4c1d95; }
      .next-text { font-size: 0.92rem; }
      .start { background: #6d28d9; }
      .send { text-align: left; }
      h2, p { margin: 0; }
      p { color: #334155; }
    `,
  ],
})
export class AccessCodeModalComponent {
  @Input({ required: true }) code = '';
  @Input() childName = '';
  /** Show "start the skill check now" for a child who hasn't found their level yet */
  @Input() offerSkillCheck = false;
  @Output() readonly closed = new EventEmitter<void>();
  @Output() readonly startSkillCheck = new EventEmitter<void>();
}
