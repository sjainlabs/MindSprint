import { Component, Input, Output, EventEmitter } from '@angular/core';
import { TopicSummaryComponent } from '../../topics/topic-summary.component';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { kindergartenYear } from '../../utils/school-grade';
import { lockMessage, type TopicTestStatus } from '../../../services/topic-test.service';

@Component({
  selector: 'app-practice-card',
  standalone: true,
  imports: [CommonModule, RouterLink, TopicSummaryComponent],
  templateUrl: './app-practice-card.component.html',
  styleUrls: ['./app-practice-card.component.css'],
})
export class AppPracticeCardComponent {
  /** Badge for optional stretch topics, and what it means */
  readonly challengeLabel: Record<string, string> = { olympiad: '🏅 Olympiad', 'sat-act': '🎯 SAT/ACT', advanced: '🎓 AP/Advanced' };
  readonly challengeHint: Record<string, string> = {
    olympiad: 'Olympiad-style puzzles. Optional: not part of the learning plan.',
    'sat-act': 'SAT/ACT-style practice. Optional: not part of the learning plan.',
    advanced: 'AP/Advanced practice beyond the CBSE syllabus. Optional: not part of the learning plan.',
  };

  @Input() topic: any;

  /** The band letter means nothing on its own */
  get bandTip(): string {
    return `Difficulty step ${this.topic?.band}. Steps go from the easiest (6A, 5A … 2A, A, B) up to the hardest; the G badge is the school grade.`;
  }
  @Input() selected = false;
  /** Sheets done, accuracy and Topic Test progress; the row is hidden when not set */
  @Input() testStatus: TopicTestStatus | null = null;
  /** Route to this topic's study guide; the button is hidden when not set. */
  @Input() guideLink: string | null = null;
  @Output() toggle = new EventEmitter<void>();
  @Output() start = new EventEmitter<void>();
  @Output() takeTest = new EventEmitter<void>();
  /** Questions on a sheet, shown on the Start button */
  @Input() questionCount: number | null = null;
  /** This card's sheet is being made */
  @Input() starting = false;
  /** Some sheet is being made: no second Start until it is ready */
  @Input() busy = false;
  /** Why this card's Start failed */
  @Input() error = '';

  /** Says what Start does for where the child is with this topic */
  get startLabel(): string {
    if (this.starting) return 'Making your sheet…';
    const s = this.testStatus;
    if (!s || this.isNew) return '▶ Start';
    if (s.state === 'passed' || s.state === 'eligible') return '▶ Practise';
    return '▶ Next sheet';
  }

  /** The test is the main thing to do once unlocked, so Start steps back */
  get startIsSecondary(): boolean {
    return this.testStatus?.state === 'eligible';
  }

  /** For children following Indian maths: Kindergarten topics say whether they are LKG or UKG work */
  @Input() kgYears = false;

  get kgYear(): 'LKG' | 'UKG' | null {
    return this.kgYears && this.topic ? kindergartenYear(this.topic) : null;
  }

  /** Nothing practised and no test taken yet */
  get isNew(): boolean {
    const s = this.testStatus;
    return !!s && s.state === 'practising' && !s.sheetsCompleted && !s.attempts;
  }

  get sheetsDone(): number {
    return this.testStatus?.sheetsCompleted ?? 0;
  }

  get accuracy(): number | null {
    return this.testStatus?.averageAccuracy ?? null;
  }

  /** Short words for the test tile */
  get testValue(): string {
    const s = this.testStatus;
    if (!s) return '';
    if (s.state === 'passed') return s.lastTestAccuracy !== null ? `🏆 ${s.lastTestAccuracy}%` : '🏆';
    if (s.state === 'eligible') return 'Ready';
    if (s.state === 'locked') return '🔒';
    return `${s.sheetsRemaining} to go`;
  }

  get testLabel(): string {
    const s = this.testStatus;
    if (!s) return '';
    if (s.state === 'passed') return 'test passed';
    if (s.state === 'eligible') return 'topic test';
    if (s.state === 'locked') return 'test waiting';
    return 'for the test';
  }

  /** The full story, shown on hover or tap */
  get testTip(): string {
    const s = this.testStatus;
    if (!s) return '';
    if (s.state === 'passed') return 'Topic Test passed: this topic is mastered.';
    if (s.state === 'eligible') return 'The Topic Test is unlocked: 20 questions, pass at 80%. Tap Take test.';
    if (s.state === 'locked') return `${lockMessage(s.lockedBy)}. Only one topic test can be open at a time.`;
    if (this.isNew) return `Practise this topic: ${s.sheetsRequired} sheets at 80% or better unlock the Topic Test. Sheets under 80% still count as practice.`;
    const sheets = `${s.sheetsRemaining} more practice sheet${s.sheetsRemaining === 1 ? '' : 's'} at 80% or better unlock the Topic Test (${s.qualifyingSheets} of ${s.sheetsRequired} done).`;
    const retry = s.attempts > 0 && s.lastTestAccuracy !== null ? ` Last test: ${s.lastTestAccuracy}%, so the count started again.` : '';
    return `${sheets}${retry} Sheets under 80% still count as practice.`;
  }

  /** No icon, or a file path / URL, rather than an emoji. */
  get iconIsImage(): boolean {
    const icon: unknown = this.topic?.icon;
    return typeof icon !== 'string' || !icon.trim() || /[./]/.test(icon);
  }
}

