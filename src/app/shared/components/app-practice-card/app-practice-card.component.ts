import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { kindergartenYear } from '../../utils/school-grade';

@Component({
  selector: 'app-practice-card',
  standalone: true,
  imports: [CommonModule, RouterLink],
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
  @Input() selected = false;
  @Input() progress = 0; // 0-100
  /** Route to this topic's study guide; the button is hidden when not set. */
  @Input() guideLink: string | null = null;
  @Output() toggle = new EventEmitter<void>();
  @Output() start = new EventEmitter<void>();

  /** For children following Indian maths: Kindergarten topics say whether they are LKG or UKG work */
  @Input() kgYears = false;

  get kgYear(): 'LKG' | 'UKG' | null {
    return this.kgYears && this.topic ? kindergartenYear(this.topic) : null;
  }

  /** No icon, or a file path / URL, rather than an emoji. */
  get iconIsImage(): boolean {
    const icon: unknown = this.topic?.icon;
    return typeof icon !== 'string' || !icon.trim() || /[./]/.test(icon);
  }
}

