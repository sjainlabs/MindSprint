import { Component, OnInit, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RewardsService } from '../services/rewards.service';

/**
 * Stars, streak and treasure chest in one slim row at the top of the kid's dashboard; tapping it opens
 * Rewards. The streak pill itself says "practise today" when the streak is at risk, so there is no
 * separate banner, and the page stays short.
 */
@Component({
  selector: 'app-rewards-bar',
  standalone: true,
  imports: [RouterLink],
  template: `
    @if (rewards.summary(); as s) {
      <a class="bar" routerLink="/rewards/me" [attr.aria-label]="label()">
        <span class="pill stars"><span aria-hidden="true">⭐</span><strong>{{ s.stars.available.toLocaleString() }}</strong></span>
        <span class="pill flame" [class]="flame().cls">
          <span class="icon" aria-hidden="true">🔥</span><strong>{{ s.streak.current }}</strong>
          @if (flame().short) { <span class="note">{{ flame().short }}</span> }
        </span>
        @if (s.chests.unclaimed.length) {
          <span class="pill chest ready"><span class="icon" aria-hidden="true">🎁</span><strong>{{ s.chests.unclaimed.length }}</strong><span class="note">Open!</span></span>
        } @else {
          <span class="pill chest">
            <span class="ring" [style.--p]="s.chests.progressPercent" aria-hidden="true"><span>🎁</span></span>
            <span class="note">{{ s.chests.questionsToNext }} to go</span>
          </span>
        }
      </a>
    }
  `,
  styles: [
    `
      :host { display: block; }
      .bar { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; padding: 6px; border-radius: 16px; background: linear-gradient(120deg, #fef3c7, #ede9fe); text-decoration: none; color: #1e1b4b; }
      .bar:hover { box-shadow: 0 4px 12px rgba(76, 29, 149, 0.15); }
      .bar:focus-visible { outline: 3px solid #6366f1; outline-offset: 2px; }
      .pill { display: inline-flex; align-items: center; gap: 4px; min-height: 34px; padding: 0 9px; border-radius: 999px; background: rgba(255, 255, 255, 0.85); font-size: 0.92rem; white-space: nowrap; }
      .pill strong { font-weight: 900; }
      .note { font-size: 0.78rem; font-weight: 800; color: #475569; }
      .flame.off .icon { filter: grayscale(1); opacity: 0.5; }
      .flame.done .note { color: #c2410c; }
      .flame.risk { background: #fff7ed; outline: 2px solid #f59e0b; }
      .flame.risk .note { color: #b45309; }
      .flame.risk .icon { animation: pulse 1.2s ease-in-out infinite; }
      .chest.ready { background: #fef2f2; outline: 2px solid #f87171; }
      .chest.ready .note { color: #b91c1c; }
      .chest.ready .icon { animation: bounce 1s ease-in-out infinite; }
      .ring { width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center; background: conic-gradient(#8b5cf6 calc(var(--p) * 1%), #e2e8f0 0); }
      .ring span { width: 20px; height: 20px; border-radius: 50%; background: #fff; display: grid; place-items: center; font-size: 0.75rem; }
      @keyframes pulse { 50% { transform: scale(1.18); } }
      @keyframes bounce { 50% { transform: translateY(-3px) rotate(-6deg); } }
      @media (prefers-reduced-motion: reduce) {
        .flame.risk .icon, .chest.ready .icon { animation: none; }
      }
    `,
  ],
})
export class RewardsBarComponent implements OnInit {
  protected readonly rewards = inject(RewardsService);

  /** The streak's state, with a short word only when it helps */
  readonly flame = computed(() => {
    const s = this.rewards.summary()?.streak;
    if (!s || s.current === 0) return { cls: 'off', short: '', text: 'no streak' };
    if (s.activeToday) return { cls: 'done', short: '✓', text: 'done today' };
    return { cls: 'risk', short: 'Today!', text: 'practise today to keep it' };
  });

  readonly label = computed(() => {
    const s = this.rewards.summary();
    if (!s) return '';
    const chest = s.chests.unclaimed.length
      ? `${s.chests.unclaimed.length} treasure chest${s.chests.unclaimed.length === 1 ? '' : 's'} to open`
      : `${s.chests.questionsToNext} questions to the next treasure chest`;
    return `${s.stars.available} stars, ${s.streak.current}-day streak (${this.flame().text}), ${chest}. Open rewards.`;
  });

  ngOnInit(): void {
    void this.rewards.load();
  }
}
