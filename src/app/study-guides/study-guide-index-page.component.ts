import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { PracticeTopicCatalogService } from '../services/practice-topic-catalog.service';
import { EnhancedTopic } from '../services/practice-config.service';
import { StudyGuideService } from '../services/study-guide.service';
import { isHiddenTopic } from '../constants/hidden-topics';
import { categoryRank } from '../shared/topics/topic-order';

/** Grade bands, the way schools group years */
export const GRADE_BANDS = [
  { key: 'k-2', label: 'K–2', min: 0, max: 2 },
  { key: '3-5', label: '3–5', min: 3, max: 5 },
  { key: '6-8', label: '6–8', min: 6, max: 8 },
  { key: '9-10', label: '9–10', min: 9, max: 10 },
  { key: '11-12', label: '11–12', min: 11, max: 12 },
] as const;
type BandKey = (typeof GRADE_BANDS)[number]['key'];

const OTHER = 'Other topics';

interface GuideTopic {
  id: string;
  name: string;
  grade: number | null;
  level: string | null;
  category: string | null;
  order: number | null;
}

export interface GuideRow {
  id: string;
  title: string;
  summary: string;
  topics: GuideTopic[];
  grades: number[];
  /** The category most of its topics belong to; the guide is listed under it */
  category: string;
  categories: string[];
  /** Lower-case text the search looks through */
  haystack: string;
}

export interface GuideFilters {
  search: string;
  band: BandKey | null;
  grade: number | null;
  category: string | null;
}

/** Every word must appear somewhere (title, summary, key ideas, topic names, category), in any order */
export const matchesGuide = (row: GuideRow, filters: GuideFilters): boolean => {
  const band = GRADE_BANDS.find((entry) => entry.key === filters.band);
  if (band && !row.grades.some((grade) => grade >= band.min && grade <= band.max)) return false;
  if (filters.grade !== null && !row.grades.includes(filters.grade)) return false;
  if (filters.category && !row.categories.includes(filters.category)) return false;
  const words = filters.search.toLowerCase().split(/\s+/).filter(Boolean);
  return words.every((word) => row.haystack.includes(word));
};

const mostCommon = (values: string[]): string => {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  // Ties go to the first topic's category (Map keeps insertion order)
  return [...counts.entries()].reduce((best, entry) => (entry[1] > best[1] ? entry : best), ['', 0])[0];
};

@Component({
  selector: 'app-study-guide-index-page',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './study-guide-index-page.component.html',
  styleUrls: ['./study-guide-index-page.component.css'],
})
export class StudyGuideIndexPageComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly guides = inject(StudyGuideService);
  private readonly catalog = inject(PracticeTopicCatalogService);

  readonly bands = GRADE_BANDS;
  readonly loading = signal(true);
  readonly error = signal('');
  readonly rows = signal<GuideRow[]>([]);
  readonly search = signal('');
  readonly band = signal<BandKey | null>(null);
  readonly grade = signal<number | null>(null);
  readonly category = signal<string | null>(null);
  /** Guide whose topic picker is open (for guides that cover several topics). */
  readonly pickerFor = signal<string | null>(null);

  /** Grades that have guides, narrowed to the chosen band */
  readonly gradeChoices = computed(() => {
    const band = GRADE_BANDS.find((entry) => entry.key === this.band());
    const all = new Set(this.rows().flatMap((row) => row.grades));
    return [...all].filter((grade) => !band || (grade >= band.min && grade <= band.max)).sort((a, b) => a - b);
  });

  readonly categoryChoices = computed(() =>
    [...new Set(this.rows().flatMap((row) => row.categories))].sort((a, b) => categoryRank(a) - categoryRank(b)),
  );

  readonly filtered = computed(() => {
    const filters: GuideFilters = { search: this.search(), band: this.band(), grade: this.grade(), category: this.category() };
    return this.rows().filter((row) => matchesGuide(row, filters));
  });

  readonly groups = computed(() => {
    const chosen = this.category();
    const byCategory = new Map<string, GuideRow[]>();
    for (const row of this.filtered()) {
      // With a topic type chosen, a guide that spans several sits under that one
      const heading = chosen ?? row.category;
      byCategory.set(heading, [...(byCategory.get(heading) ?? []), row]);
    }
    const lowest = (row: GuideRow) => (row.grades.length ? row.grades[0] : 99);
    const firstOrder = (row: GuideRow) => Math.min(...row.topics.map((topic) => topic.order ?? Number.MAX_SAFE_INTEGER));
    return [...byCategory.entries()]
      .sort((a, b) => categoryRank(a[0]) - categoryRank(b[0]))
      .map(([category, guides]) => ({
        category,
        guides: [...guides].sort((a, b) => lowest(a) - lowest(b) || firstOrder(a) - firstOrder(b) || a.title.localeCompare(b.title)),
      }));
  });

  readonly resultCount = computed(() => this.filtered().length);
  readonly filtering = computed(() => !!(this.search().trim() || this.band() || this.grade() !== null || this.category()));

  ngOnInit(): void {
    const params = this.route.snapshot.queryParamMap;
    this.search.set(params.get('q') ?? '');
    const band = params.get('band');
    this.band.set(GRADE_BANDS.some((entry) => entry.key === band) ? (band as BandKey) : null);
    const grade = params.get('grade');
    this.grade.set(grade !== null && /^\d+$/.test(grade) ? Number(grade) : null);
    this.category.set(params.get('type'));
    this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    await this.catalog.loadMergedCatalogAsync();
    const byId = new Map<string, EnhancedTopic>(this.catalog.getCatalog().map((t) => [t.id, t]));

    this.guides.index().subscribe({
      next: (res) => {
        this.rows.set(
          (res.guides ?? [])
            .map((g) => this.toRow(g, byId))
            // A guide whose topics are all drawing-only has nothing to open.
            .filter((row) => row.topics.length > 0),
        );
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(err instanceof Error ? err.message : 'Unable to load study guides.');
        this.loading.set(false);
      },
    });
  }

  setSearch(value: string): void {
    this.search.set(value);
    this.saveFilters();
  }

  setBand(band: BandKey | null): void {
    this.band.set(this.band() === band ? null : band);
    // A grade outside the new band would hide everything
    const chosen = GRADE_BANDS.find((entry) => entry.key === this.band());
    const grade = this.grade();
    if (chosen && grade !== null && (grade < chosen.min || grade > chosen.max)) this.grade.set(null);
    this.saveFilters();
  }

  setGrade(grade: number | null): void {
    this.grade.set(this.grade() === grade ? null : grade);
    this.saveFilters();
  }

  setCategory(category: string): void {
    this.category.set(category || null);
    this.saveFilters();
  }

  clearFilters(): void {
    this.search.set('');
    this.band.set(null);
    this.grade.set(null);
    this.category.set(null);
    this.saveFilters();
  }

  open(row: GuideRow): void {
    if (row.topics.length === 1) {
      this.openTopic(row.topics[0].id);
    } else {
      this.pickerFor.update((cur) => (cur === row.id ? null : row.id));
    }
  }

  openTopic(topicId: string): void {
    this.router.navigate(['/study-guides/topic', topicId]);
  }

  gradeLabel(grade: number | null): string {
    if (grade === null) return '';
    return grade === 0 ? 'K' : `G${grade}`;
  }

  chipLabel(grade: number): string {
    return grade === 0 ? 'K' : String(grade);
  }

  gradeRange(row: GuideRow): string {
    if (!row.grades.length) return '';
    const min = row.grades[0];
    const max = row.grades[row.grades.length - 1];
    const label = (g: number) => (g === 0 ? 'K' : String(g));
    return min === max ? `Grade ${label(min)}` : `Grades ${label(min)}–${label(max)}`;
  }

  /** e.g. "Grades 3–4 · 2 topics"; parts are skipped when unknown. */
  metaLine(row: GuideRow): string {
    const topics = row.topics.length > 1 ? `${row.topics.length} topics` : '';
    return [this.gradeRange(row), topics].filter(Boolean).join(' · ');
  }

  /** Keeps the filters in the address, so Back and shared links return to the same list */
  private saveFilters(): void {
    this.router.navigate([], {
      relativeTo: this.route,
      replaceUrl: true,
      queryParams: {
        q: this.search().trim() || null,
        band: this.band(),
        grade: this.grade(),
        type: this.category(),
      },
    });
  }

  private toRow(
    guide: { id: string; title: string; topicIds: string[]; summary?: string; keywords?: string[] },
    byId: Map<string, EnhancedTopic>,
  ): GuideRow {
    const topics: GuideTopic[] = guide.topicIds
      .filter((id) => !isHiddenTopic(id))
      .map((id) => {
        const t = byId.get(id);
        return {
          id,
          name: t?.name ?? this.prettify(id),
          grade: t?.cbseGrade ?? null,
          level: t?.practiceLevel ?? null,
          category: t?.category ?? null,
          order: t?.order ?? null,
        };
      });
    const grades = [...new Set(topics.map((t) => t.grade).filter((g): g is number => g !== null))].sort((a, b) => a - b);
    const named = topics.map((t) => t.category).filter((c): c is string => !!c);
    const categories = named.length ? [...new Set(named)] : [OTHER];
    const summary = guide.summary ?? '';
    const haystack = [guide.title, summary, ...(guide.keywords ?? []), ...topics.map((t) => t.name), ...categories]
      .join(' \n ')
      .toLowerCase();
    return { id: guide.id, title: guide.title, summary, topics, grades, category: named.length ? mostCommon(named) : OTHER, categories, haystack };
  }

  private prettify(id: string): string {
    return id.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  }
}
