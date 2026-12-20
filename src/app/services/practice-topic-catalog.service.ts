import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { fitsCurricula, gradeFor, normaliseCurricula, type Curriculum } from '../shared/curricula';
import {EnhancedTopic, PracticeConfigService} from './practice-config.service';
import {
  PracticeTopicDefinition,
  PRACTICE_TOPIC_CATALOG
} from './practice-topic-catalog';
import { withoutHiddenTopics } from '../constants/hidden-topics';
import { topicLook } from '../shared/utils/topic-icon';

@Injectable({ providedIn: 'root' })
export class PracticeTopicCatalogService {
  private readonly mergedCatalog = signal<EnhancedTopic[]>([]);
  topics = signal<EnhancedTopic[]>([]);
  selectedTopics = signal<EnhancedTopic[]>([]);
  private readonly loaded = signal(false);

  constructor(private readonly practiceConfig: PracticeConfigService) {}

  async loadMergedCatalogAsync(): Promise<void> {
    if (this.loaded()) return;

    return new Promise((resolve) => {
      this.practiceConfig.getTopics().subscribe({
        next: (enhancedTopics) => {
          const merged = enhancedTopics.map(meta => ({
            id: meta.id,
            name: meta.name,
            cbseGrade: meta.cbseGrade,
            usGrade: meta.usGrade,
            practiceLevel: meta.practiceLevel,
            skills: Array.isArray(meta.skills)
              ? meta.skills.map(s => ({
                id: s?.id ?? 'unknown-skill',
                difficultyScore: s?.difficultyScore ?? 0
              }))
              : [],


            subtopics: meta.subtopics,
            studyMaterial: meta.studyMaterial ?? [],
            // ⭐ REQUIRED FIELD
            // The API sends Band; older payloads used band
            band: meta.band ?? (meta as unknown as { Band?: string }).Band,
            challenge: meta.challenge,
            curriculum: meta.curriculum,
            // ⭐ REQUIRED FIELDS from PracticeTopicDefinition
            track: 'math',
            groupKey: meta.groupKey ?? 'default',
            groupLabel: meta.category ?? meta.groupLabel ?? 'General',
            category: meta.category ?? null,
            order: meta.order ?? null,
            example: meta.example ?? null,
            generatorKey: meta.generatorKey ?? meta.id,
            icon: meta.icon ?? topicLook(meta).icon,
            color: meta.color ?? topicLook(meta).color,
            difficulty: meta.difficulty ?? 'beginner',
            description: meta.description ?? '',
          }));

          this.mergedCatalog.set(merged);
          this.loaded.set(true);
          resolve();
        },

        error: () => {
          // this.mergedCatalog.set(PRACTICE_TOPIC_CATALOG);
          this.loaded.set(true);
          resolve();
        }
      });
    });
  }

  /** ⭐ Load static catalog + merge backend EnhancedTopic metadata */
  loadMergedCatalog(): void {
    if (this.loaded()) return; // prevent double-loading

    this.practiceConfig.getTopics().subscribe({
      next: (enhancedTopics) => {
        const merged = enhancedTopics.map(meta => ({
          id: meta.id,
          name: meta.name,
          cbseGrade: meta.cbseGrade,
          usGrade: meta.usGrade,
          practiceLevel: meta.practiceLevel,

          // ⭐ FIXED: skills now match EnhancedTopic
          skills: Array.isArray(meta.skills)
            ? meta.skills.map(s => ({
              id: s?.id ?? 'unknown-skill',
              difficultyScore: s?.difficultyScore ?? 0
            }))
            : [],


          subtopics: meta.subtopics,
          studyMaterial: meta.studyMaterial ?? [],

          // ⭐ REQUIRED FIELD
          // The API sends Band; older payloads used band
          band: meta.band ?? (meta as unknown as { Band?: string }).Band,
          challenge: meta.challenge,
            curriculum: meta.curriculum,

          // ⭐ REQUIRED FIELDS from PracticeTopicDefinition
          track: 'math',
          groupKey: meta.groupKey ?? 'default',
          groupLabel: meta.category ?? meta.groupLabel ?? 'General',
            category: meta.category ?? null,
            order: meta.order ?? null,
            example: meta.example ?? null,
          generatorKey: meta.generatorKey ?? meta.id,
          icon: meta.icon ?? topicLook(meta).icon,
          color: meta.color ?? topicLook(meta).color,
          difficulty: meta.difficulty ?? 'beginner',
          description: meta.description ?? '',
        }));

        this.mergedCatalog.set(merged);
        this.loaded.set(true);
      },

      error: () => {
        console.error('Failed to load enhanced topics');
        // this.mergedCatalog.set(PRACTICE_TOPIC_CATALOG);
        this.loaded.set(true);
      }
    });
  }

  /** ⭐ UI uses this instead of static catalog */
  getCatalog(): EnhancedTopic[] {
    return withoutHiddenTopics(this.mergedCatalog());
  }

  private readonly http = inject(HttpClient);
  private readonly curriculaByStudent = new Map<string, Promise<Curriculum[]>>();

  /** The school maths a child follows (India, US or both); empty means every topic */
  curriculaFor(studentId: string): Promise<Curriculum[]> {
    if (!studentId) return Promise.resolve([]);
    let pending = this.curriculaByStudent.get(studentId);
    if (!pending) {
      pending = firstValueFrom(
        this.http.get<{ curricula?: unknown }>(`${environment.apiUrl}/students/${encodeURIComponent(studentId)}/curricula`),
      )
        .then((response) => normaliseCurricula(response.curricula))
        // Offline or an older server: show every topic rather than none
        .catch(() => {
          this.curriculaByStudent.delete(studentId);
          return [];
        });
      this.curriculaByStudent.set(studentId, pending);
    }
    return pending;
  }

  /** After a parent changes a child's choice */
  forgetCurricula(studentId: string): void {
    this.curriculaByStudent.delete(studentId);
  }

  /**
   * Topics a child can pick: shared maths plus their countries' own topics. Use getCatalog() for
   * looking a topic up by id, so a name never goes missing.
   */
  async catalogFor(studentId: string): Promise<EnhancedTopic[]> {
    await this.loadMergedCatalogAsync();
    const curricula = await this.curriculaFor(studentId);
    // A US-only child sees each topic in the grade the plan puts it in (its Common Core grade, where set)
    return this.getCatalog()
      .filter((topic) => fitsCurricula(topic, curricula))
      .map((topic) => (gradeFor(topic, curricula) === topic.cbseGrade ? topic : { ...topic, cbseGrade: gradeFor(topic, curricula) }));
  }

  /** ⭐ Find topic by modular skill ID */
  findBySkill(skillId: string): EnhancedTopic | undefined {
    const normalized = skillId.toLowerCase();

    return this.mergedCatalog().find(topic =>
      topic.skills.some(s => s.id.toLowerCase() === normalized)
    );
  }

  /** ⭐ Find topic by topicId */
  findByTopic(topicId: string): EnhancedTopic | undefined {
    return this.mergedCatalog().find(t => t.id === topicId);
  }

  /** ⭐ Get all topics (static + dynamic merged) */
  getAllTopics(): EnhancedTopic[] {
    return this.mergedCatalog();
  }
}
