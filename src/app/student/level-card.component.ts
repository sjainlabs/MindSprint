import { Component, OnChanges, computed, input, output, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { BandSummary, GradeSummary, LevelEstimate, gradeLabel } from '../services/learning-plan.service';

const GAP_CHIPS = 3;
const SECURE_TARGET = 80;
const LEVEL_KEY = 'mindsprint.plan.workingGrade';

const SEGMENTS: Array<{ key: keyof GradeSummary & string; label: string; cls: string }> = [
  { key: 'mastered', label: 'mastered', cls: 'mastered' },
  { key: 'strong', label: 'strong', cls: 'strong' },
  { key: 'learning', label: 'learning', cls: 'learning' },
  { key: 'needsWork', label: 'needs work', cls: 'needs-work' },
  { key: 'notStarted', label: 'not started', cls: 'not-started' },
];

/** Where the kid is: working grade, a ladder of nearby grades, and gaps from earlier grades. */
@Component({
  selector: 'app-level-card',
  standalone: true,
  imports: [RouterLink, NgTemplateOutlet],
  templateUrl: './level-card.component.html',
  styleUrls: ['../tests/test-pages.css', './plan-shared.css', './level-card.component.css'],
})
export class LevelCardComponent implements OnChanges {
  readonly level = input.required<LevelEstimate>();
  readonly studentId = input.required<string>();
  readonly parentMode = input(false);
  /** False when a parent views another child: links carry ?studentId= and there is no daily-challenge button. */
  readonly canAct = input(true);
  /** Guest analyst: nothing links out of the page; a ladder rung asks the page to show that grade's topics. */
  readonly readOnly = input(false);
  readonly gradeSelected = output<number>();

  readonly gradeLabel = gradeLabel;
  readonly segments = SEGMENTS;
  readonly target = SECURE_TARGET;

  readonly showAllGaps = signal(false);
  /** "You've moved up to Grade X!" after a refresh that raised the working grade. */
  readonly levelUp = signal<number | null>(null);

  /** Highest grade first, so the ladder climbs upwards. */
  readonly ladder = computed(() => [...this.level().grades].sort((a, b) => b.grade - a.grade));
  readonly ahead = computed(() => this.level().workingGrade > this.level().profileGrade);
  readonly empty = computed(() => this.level().grades.every((g) => g.notStarted === g.totalTopics));
  readonly gaps = computed(() => (this.showAllGaps() ? this.level().gaps : this.level().gaps.slice(0, GAP_CHIPS)));
  readonly hiddenGaps = computed(() => Math.max(0, this.level().gaps.length - GAP_CHIPS));

  readonly showAllBands = signal(false);
  readonly bands = computed(() => this.level().bands ?? []);
  /** The bands that matter now: one before the secure run ends, through two past the working band */
  readonly bandWindow = computed(() => {
    const bands = this.bands();
    if (this.showAllBands()) return bands;
    const index = (band: string | null | undefined) => bands.findIndex((b) => b.band === band);
    const secure = index(this.level().secureThroughBand);
    const working = Math.max(index(this.level().workingBand), secure + 1);
    return bands.slice(Math.max(0, Math.min(secure, working) - 1), Math.min(bands.length, working + 3));
  });
  readonly workingBandSummary = computed(() => this.bands().find((b) => b.band === this.level().workingBand) ?? null);

  ngOnChanges(): void {
    this.checkLevelUp();
  }

  segmentWidth(g: GradeSummary, key: string): number {
    return g.totalTopics ? ((g[key as keyof GradeSummary] as number) / g.totalTopics) * 100 : 0;
  }

  barLabel(g: GradeSummary): string {
    const parts = SEGMENTS.map((s) => `${g[s.key as keyof GradeSummary]} ${s.label}`);
    return `Grade ${gradeLabel(g.grade)}: ${parts.join(', ')}. ${g.securePercent}% strong.`;
  }

  /** "Classes 3–6", or "Class 2" for one */
  bandClasses(b: BandSummary): string {
    const first = gradeLabel(b.grades[0]);
    const last = gradeLabel(b.grades[b.grades.length - 1]);
    return b.grades.length === 1 ? (first === 'K' ? 'Kindergarten' : `Class ${first}`) : `Classes ${first}–${last}`;
  }

  bandLabel(b: BandSummary): string {
    const strong = b.mastered + b.strong;
    const assumed = b.assumed ? `, ${b.assumed} from earlier classes taken as known` : '';
    return `Band ${b.band} (${this.bandClasses(b)}): ${strong} of ${b.totalTopics} topics strong or mastered${assumed}. ${b.securePercent}% secure.`;
  }

  topicsQuery(grade?: number): Record<string, string | number> {
    return { ...(grade !== undefined ? { grade } : {}), ...(this.canAct() ? {} : { studentId: this.studentId() }) };
  }

  trendIcon(trend: string): string {
    return trend === 'slipping' ? '↓' : trend === 'improving' ? '↑' : '';
  }

  /** Compares with the working grade seen last time on this device; the first visit only records it. */
  private checkLevelUp(): void {
    if (this.readOnly()) return;
    const key = `${LEVEL_KEY}.${this.studentId()}`;
    const now = this.level().workingGrade;
    try {
      const before = window.localStorage.getItem(key);
      if (before !== null && now > Number(before)) {
        this.levelUp.set(now);
        setTimeout(() => this.levelUp.set(null), 4500);
      }
      window.localStorage.setItem(key, String(now));
    } catch {
      // No storage: no celebration, nothing else changes.
    }
  }
}
