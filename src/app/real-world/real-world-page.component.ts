import { Component, computed, signal } from '@angular/core';
import { emi, money, parseNumbers, quadratic, ruleOf72, savingsByYear, stats } from './real-world-math';

type Tab = 'loan' | 'savings' | 'graph' | 'data';
type Currency = 'INR' | 'USD';

// Chart colours: the reference palette's first two categorical slots, checked for colour-blind
// separation. Orange is under 3:1 on white, so every chart also labels its values in text.
const BLUE = '#257de0';
const ORANGE = '#f47230';

/** India by time zone gets rupees; everyone else dollars (and either can switch) */
const defaultCurrency = (): Currency => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone === 'Asia/Kolkata' ? 'INR' : 'USD';
  } catch {
    return 'USD';
  }
};

interface Question { prompt: string; answer: number; tolerance: number; unit: string; how: string }

/**
 * Maths in real life: a loan (EMI), savings growing with compound interest, a graph explorer for
 * quadratics, and statistics on the child's own numbers. Everything is worked out in the browser.
 */
@Component({
  selector: 'app-real-world-page',
  standalone: true,
  template: `
    <main class="page">
      <header class="hero">
        <h1>🌍 Maths in real life</h1>
        <p>Move the sliders and watch the maths change: loans, savings, graphs and your own data.</p>
      </header>

      <nav class="tabs" role="tablist" aria-label="Explorers">
        @for (t of tabs; track t.id) {
          <button type="button" role="tab" [attr.aria-selected]="tab() === t.id" [class.on]="tab() === t.id" (click)="selectTab(t.id)">{{ t.label }}</button>
        }
      </nav>
      <div class="currency" role="group" aria-label="Currency">
        <button type="button" [class.on]="currency() === 'INR'" [attr.aria-pressed]="currency() === 'INR'" (click)="setCurrency('INR')">₹ Rupees</button>
        <button type="button" [class.on]="currency() === 'USD'" [attr.aria-pressed]="currency() === 'USD'" (click)="setCurrency('USD')">$ Dollars</button>
      </div>

      <!-- Loan (EMI) -->
      @if (tab() === 'loan') {
        <section class="card">
          <h2>🏠 How much does a loan really cost?</h2>
          <label class="slider">Loan amount <strong>{{ m(loan()) }}</strong>
            <input type="range" [min]="loanMin()" [max]="loanMax()" [step]="loanStep()" [value]="loan()" (input)="loanRaw.set(+$any($event.target).value)" /></label>
          <label class="slider">Interest rate <strong>{{ rate() }}% a year</strong>
            <input type="range" min="1" max="15" step="0.5" [value]="rate()" (input)="rate.set(+$any($event.target).value)" /></label>
          <label class="slider">Years <strong>{{ years() }}</strong>
            <input type="range" min="1" max="30" step="1" [value]="years()" (input)="years.set(+$any($event.target).value)" /></label>

          <div class="heroes">
            <div><span class="big">{{ m(monthly()) }}</span><span class="cap">every month (EMI)</span></div>
            <div><span class="big">{{ m(totalPaid()) }}</span><span class="cap">paid back in all</span></div>
          </div>

          <figure class="split" [attr.aria-label]="'Of ' + m(totalPaid()) + ', ' + m(loan()) + ' is the loan and ' + m(interest()) + ' is interest'">
            <div class="bar" aria-hidden="true">
              <span class="seg" [style.width.%]="principalShare()" [style.background]="blue"></span>
              <span class="seg" [style.width.%]="100 - principalShare()" [style.background]="orange"></span>
            </div>
            <figcaption class="legend">
              <span><i [style.background]="blue"></i>Loan {{ m(loan()) }} ({{ round(principalShare()) }}%)</span>
              <span><i [style.background]="orange"></i>Interest {{ m(interest()) }} ({{ 100 - round(principalShare()) }}%)</span>
            </figcaption>
          </figure>
          <p class="insight">💡 EMI = P × r × (1 + r)ⁿ ÷ ((1 + r)ⁿ − 1), with r the monthly rate and n the number of months. Longer loans have smaller EMIs but cost far more interest: try 10 years, then 30.</p>
        </section>
      }

      <!-- Savings -->
      @if (tab() === 'savings') {
        <section class="card">
          <h2>🌱 Watch savings grow</h2>
          <label class="slider">Save every month <strong>{{ m(saving()) }}</strong>
            <input type="range" [min]="saveMin()" [max]="saveMax()" [step]="saveStep()" [value]="saving()" (input)="savingRaw.set(+$any($event.target).value)" /></label>
          <label class="slider">Interest rate <strong>{{ growth() }}% a year</strong>
            <input type="range" min="1" max="15" step="0.5" [value]="growth()" (input)="growth.set(+$any($event.target).value)" /></label>
          <label class="slider">Years <strong>{{ saveYears() }}</strong>
            <input type="range" min="2" max="30" step="1" [value]="saveYears()" (input)="saveYears.set(+$any($event.target).value)" /></label>

          <div class="heroes">
            <div><span class="big">{{ m(finalValue()) }}</span><span class="cap">after {{ saveYears() }} years</span></div>
            <div><span class="big">{{ m(finalValue() - finalPaid()) }}</span><span class="cap">of that is interest</span></div>
          </div>

          <div class="chart-wrap">
            <svg class="chart" [attr.viewBox]="'0 0 ' + W + ' ' + H" role="img" [attr.aria-label]="'Savings over ' + saveYears() + ' years: you put in ' + m(finalPaid()) + ', it grows to ' + m(finalValue())"
              (pointermove)="hoverSavings($event)" (pointerleave)="hoverYear.set(null)">
              @for (g of savingsTicks(); track g.value) {
                <line [attr.x1]="PAD_L" [attr.x2]="W - PAD_R" [attr.y1]="g.y" [attr.y2]="g.y" class="grid" />
                <text [attr.x]="PAD_L - 6" [attr.y]="g.y + 4" class="axis" text-anchor="end">{{ short(g.value) }}</text>
              }
              <polyline [attr.points]="savingsLine('paidIn')" fill="none" [attr.stroke]="orange" stroke-width="2" stroke-linejoin="round" />
              <polyline [attr.points]="savingsLine('value')" fill="none" [attr.stroke]="blue" stroke-width="2" stroke-linejoin="round" />
              <text [attr.x]="W - PAD_R + 4" [attr.y]="endY('value')" class="label">Grows to</text>
              <text [attr.x]="W - PAD_R + 4" [attr.y]="endY('paidIn') + 12" class="label">Put in</text>
              @for (t of yearTicks(); track t) {
                <text [attr.x]="xOfYear(t)" [attr.y]="H - 6" class="axis" text-anchor="middle">{{ t }}y</text>
              }
              @if (hoverRow(); as row) {
                <line [attr.x1]="xOfYear(row.year)" [attr.x2]="xOfYear(row.year)" [attr.y1]="PAD_T" [attr.y2]="H - PAD_B" class="cross" />
                <circle [attr.cx]="xOfYear(row.year)" [attr.cy]="yOf(row.value)" r="5" [attr.fill]="blue" stroke="#fff" stroke-width="2" />
                <circle [attr.cx]="xOfYear(row.year)" [attr.cy]="yOf(row.paidIn)" r="5" [attr.fill]="orange" stroke="#fff" stroke-width="2" />
              }
            </svg>
            @if (hoverRow(); as row) {
              <div class="tip" role="status">Year {{ row.year }}: put in <strong>{{ m(row.paidIn) }}</strong>, grown to <strong>{{ m(row.value) }}</strong></div>
            }
          </div>
          <div class="legend">
            <span><i [style.background]="blue"></i>What it grows to</span>
            <span><i [style.background]="orange"></i>What you put in</span>
            <button type="button" class="link" (click)="showTable.set(!showTable())">{{ showTable() ? 'Hide the table' : 'Show as a table' }}</button>
          </div>
          @if (showTable()) {
            <table class="table">
              <thead><tr><th scope="col">Year</th><th scope="col">Put in</th><th scope="col">Grown to</th></tr></thead>
              <tbody>@for (r of savingsRows(); track r.year) { <tr><td>{{ r.year }}</td><td>{{ m(r.paidIn) }}</td><td>{{ m(r.value) }}</td></tr> }</tbody>
            </table>
          }
          <p class="insight">💡 Rule of 72: at {{ growth() }}% a year, money doubles in about 72 ÷ {{ growth() }} ≈ {{ doubling() }} years. The longer you save, the more the interest earns interest.</p>
        </section>
      }

      <!-- Graph explorer -->
      @if (tab() === 'graph') {
        <section class="card">
          <h2>📈 Graph explorer: y = {{ a() }}x² {{ sign(b()) }} {{ abs(b()) }}x {{ sign(c()) }} {{ abs(c()) }}</h2>
          <label class="slider">a <strong>{{ a() }}</strong><input type="range" min="-3" max="3" step="0.5" [value]="a()" (input)="a.set(+$any($event.target).value)" /></label>
          <label class="slider">b <strong>{{ b() }}</strong><input type="range" min="-8" max="8" step="1" [value]="b()" (input)="b.set(+$any($event.target).value)" /></label>
          <label class="slider">c <strong>{{ c() }}</strong><input type="range" min="-8" max="8" step="1" [value]="c()" (input)="c.set(+$any($event.target).value)" /></label>
          <svg class="chart plot" [attr.viewBox]="'0 0 ' + PW + ' ' + PW" role="img" [attr.aria-label]="graphSummary()">
            @for (k of gridSteps; track k) {
              <line [attr.x1]="px(k)" [attr.x2]="px(k)" [attr.y1]="0" [attr.y2]="PW" class="grid" />
              <line [attr.x1]="0" [attr.x2]="PW" [attr.y1]="py(k)" [attr.y2]="py(k)" class="grid" />
            }
            <line [attr.x1]="0" [attr.x2]="PW" [attr.y1]="py(0)" [attr.y2]="py(0)" class="axis-line" />
            <line [attr.x1]="px(0)" [attr.x2]="px(0)" [attr.y1]="0" [attr.y2]="PW" class="axis-line" />
            <polyline [attr.points]="curve()" fill="none" [attr.stroke]="blue" stroke-width="2.5" />
            @if (q().vertex; as v) {
              @if (inView(v.x, v.y)) { <circle [attr.cx]="px(v.x)" [attr.cy]="py(v.y)" r="6" [attr.fill]="orange" stroke="#fff" stroke-width="2" /> }
            }
            @for (r of q().roots; track $index) {
              @if (inView(r, 0)) { <circle [attr.cx]="px(r)" [attr.cy]="py(0)" r="6" fill="#fff" [attr.stroke]="blue" stroke-width="2.5" /> }
            }
          </svg>
          <ul class="facts">
            <li>{{ a() > 0 ? '🙂 It opens upwards (a > 0): the turning point is the lowest point.' : a() < 0 ? '🙃 It opens downwards (a < 0): the turning point is the highest point.' : '📏 With a = 0 it is a straight line.' }}</li>
            @if (q().vertex; as v) { <li>🟠 Turning point at x = −b ÷ 2a = {{ fmt(v.x) }}, y = {{ fmt(v.y) }}</li> }
            <li>⚪ {{ q().roots.length === 0 ? 'It never crosses the x-axis (b² − 4ac < 0).' : q().roots.length === 1 ? 'It touches the x-axis once, at x = ' + fmt(q().roots[0]) + '.' : 'It crosses the x-axis at x = ' + fmt(q().roots[0]) + ' and x = ' + fmt(q().roots[1]) + '.' }}</li>
          </ul>
        </section>
      }

      <!-- Your own data -->
      @if (tab() === 'data') {
        <section class="card">
          <h2>📊 Your own data</h2>
          <label class="data-label" for="data-input">Type some numbers: heights, marks, runs in your last matches…</label>
          <textarea id="data-input" rows="2" [value]="dataText()" (input)="dataText.set($any($event.target).value)"></textarea>
          @if (summary(); as s) {
            <div class="stat-grid">
              <div><span class="big">{{ fmt(s.mean) }}</span><span class="cap">mean (average)</span></div>
              <div><span class="big">{{ fmt(s.median) }}</span><span class="cap">median (middle)</span></div>
              <div><span class="big">{{ s.mode.length ? s.mode.join(', ') : '—' }}</span><span class="cap">mode (most often)</span></div>
              <div><span class="big">{{ fmt(s.range) }}</span><span class="cap">range ({{ s.min }} to {{ s.max }})</span></div>
            </div>
            <div class="chart-wrap">
              <svg class="chart" [attr.viewBox]="'0 0 ' + W + ' ' + H" role="img" [attr.aria-label]="'Bar chart of your ' + s.count + ' numbers'">
                <line [attr.x1]="PAD_L" [attr.x2]="W - PAD_R" [attr.y1]="H - PAD_B" [attr.y2]="H - PAD_B" class="axis-line" />
                <line [attr.x1]="PAD_L" [attr.x2]="W - PAD_R" [attr.y1]="barY(s.mean)" [attr.y2]="barY(s.mean)" class="mean-line" />
                <text [attr.x]="W - PAD_R + 4" [attr.y]="barY(s.mean) + 4" class="label">mean</text>
                @for (v of values(); track $index) {
                  <rect [attr.x]="barX($index)" [attr.y]="barY(v)" [attr.width]="barW()" [attr.height]="H - PAD_B - barY(v)" rx="4" [attr.fill]="blue"
                    (pointerenter)="hoverBar.set($index)" (pointerleave)="hoverBar.set(null)" class="bar-rect" />
                }
              </svg>
              @if (hoverBar() !== null) { <div class="tip" role="status">Value {{ hoverBar()! + 1 }}: <strong>{{ values()[hoverBar()!] }}</strong></div> }
            </div>
          } @else {
            <p class="cap">Type at least one number.</p>
          }
        </section>
      }

      <!-- Quick questions for the explorer on show -->
      @if (question(); as qn) {
        <section class="card quiz">
          <h2>✏️ Try it</h2>
          <p>{{ qn.prompt }}</p>
          <div class="row">
            <input type="text" inputmode="decimal" class="answer" [value]="given()" (input)="given.set($any($event.target).value)" aria-label="Your answer" />
            <button type="button" class="go" (click)="check()">Check</button>
            <button type="button" class="link" (click)="newQuestion()">Another</button>
          </div>
          @if (verdict(); as v) {
            <p class="verdict" [class.ok]="v === 'right'">{{ v === 'right' ? '✅ Right!' : '❌ Not quite. ' + qn.how }}</p>
          }
        </section>
      }
    </main>
  `,
  styles: [`
    .page { max-width: 820px; margin: 0 auto; padding: 16px; display: grid; gap: 12px; }
    .hero { padding: 18px; border-radius: 20px; background: linear-gradient(120deg, #0f766e, #2563eb); color: #fff; display: grid; gap: 6px; }
    .hero h1 { margin: 0; font-size: clamp(1.4rem, 4vw, 1.8rem); }
    .hero p { margin: 0; opacity: .95; }
    .tabs, .currency { display: flex; flex-wrap: wrap; gap: 6px; }
    .tabs button, .currency button { min-height: 40px; padding: 0 14px; border-radius: 999px; border: 1px solid #cbd5e1; background: #fff; color: #1e293b; font: inherit; font-weight: 700; cursor: pointer; }
    .tabs button.on { background: #1e293b; color: #fff; border-color: #1e293b; }
    .currency button { min-height: 34px; font-size: .85rem; }
    .currency button.on { background: #e0f2fe; border-color: #7dd3fc; }
    button:focus-visible, input:focus-visible, textarea:focus-visible { outline: 3px solid #93c5fd; outline-offset: 2px; }
    .card { padding: 16px; border-radius: 16px; background: #fff; border: 1px solid #e2e8f0; display: grid; gap: 12px; }
    .card h2 { margin: 0; font-size: 1.1rem; color: #191919; }
    .slider { display: grid; gap: 4px; font-weight: 600; color: #333; }
    .slider strong { color: #191919; }
    .slider input { width: 100%; accent-color: #257de0; }
    .heroes, .stat-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 10px; }
    .heroes > div, .stat-grid > div { display: grid; padding: 10px 12px; border-radius: 12px; background: #f8fafc; }
    .big { font-size: 1.5rem; font-weight: 900; color: #191919; font-variant-numeric: tabular-nums; }
    .cap { color: #666; font-size: .88rem; font-weight: 600; }
    .split { margin: 0; display: grid; gap: 6px; }
    .bar { display: flex; gap: 2px; height: 22px; }
    .seg { display: block; height: 100%; border-radius: 4px; min-width: 2px; transition: width .2s; }
    .legend { display: flex; flex-wrap: wrap; gap: 6px 16px; align-items: center; color: #333; font-size: .9rem; font-weight: 600; }
    .legend i { display: inline-block; width: 12px; height: 12px; border-radius: 3px; margin-right: 6px; vertical-align: -1px; }
    .insight { margin: 0; padding: 10px 12px; border-radius: 12px; background: #f0f9ff; color: #333; font-size: .92rem; line-height: 1.5; }
    .chart-wrap { position: relative; }
    .chart { width: 100%; height: auto; display: block; touch-action: none; }
    .plot { max-width: 420px; justify-self: center; }
    .grid { stroke: #ececec; stroke-width: 1; }
    .axis { fill: #666; font-size: 13px; }
    .axis-line { stroke: #9ca3af; stroke-width: 1.5; }
    .label { fill: #191919; font-size: 13px; font-weight: 700; }
    .cross { stroke: #9ca3af; stroke-width: 1; stroke-dasharray: 3 3; }
    .mean-line { stroke: #191919; stroke-width: 1.5; stroke-dasharray: 5 4; }
    .bar-rect { cursor: pointer; }
    .tip { position: absolute; top: 4px; left: 50%; transform: translateX(-50%); padding: 6px 10px; border-radius: 8px; background: #191919; color: #fff; font-size: .85rem; white-space: nowrap; pointer-events: none; }
    .link { border: 0; background: none; color: #1d4ed8; font: inherit; font-weight: 700; cursor: pointer; text-decoration: underline; }
    .table { width: 100%; border-collapse: collapse; font-size: .9rem; }
    .table th, .table td { padding: 4px 8px; border-bottom: 1px solid #eee; text-align: right; font-variant-numeric: tabular-nums; }
    .table th:first-child, .table td:first-child { text-align: left; }
    .facts { margin: 0; padding-left: 1.1em; display: grid; gap: 4px; color: #333; }
    .data-label { font-weight: 600; color: #333; }
    textarea { width: 100%; box-sizing: border-box; padding: 10px; border-radius: 10px; border: 1px solid #cbd5e1; font: inherit; font-size: 1rem; }
    .quiz p { margin: 0; color: #333; }
    .row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .answer { flex: 1; min-width: 140px; min-height: 44px; padding: 0 12px; border-radius: 10px; border: 1px solid #cbd5e1; font: inherit; font-size: 1.05rem; }
    .go { min-height: 44px; padding: 0 18px; border: 0; border-radius: 10px; background: #1e293b; color: #fff; font: inherit; font-weight: 800; cursor: pointer; }
    .verdict { font-weight: 700; color: #b91c1c; }
    .verdict.ok { color: #166534; }
    @media (prefers-reduced-motion: reduce) { .seg { transition: none; } }
  `],
})
export class RealWorldPageComponent {
  readonly tabs: Array<{ id: Tab; label: string }> = [
    { id: 'loan', label: '🏠 Loan' }, { id: 'savings', label: '🌱 Savings' }, { id: 'graph', label: '📈 Graphs' }, { id: 'data', label: '📊 Your data' },
  ];
  readonly blue = BLUE;
  readonly orange = ORANGE;
  readonly tab = signal<Tab>('loan');
  readonly currency = signal<Currency>(defaultCurrency());
  readonly m = (amount: number) => money(amount, this.currency());

  // Loan: amounts suited to each currency
  readonly loanMin = computed(() => (this.currency() === 'INR' ? 100_000 : 5_000));
  readonly loanMax = computed(() => (this.currency() === 'INR' ? 10_000_000 : 500_000));
  readonly loanStep = computed(() => (this.currency() === 'INR' ? 50_000 : 5_000));
  readonly loanRaw = signal<number | null>(null);
  readonly loan = computed(() => Math.min(this.loanMax(), Math.max(this.loanMin(), this.loanRaw() ?? (this.currency() === 'INR' ? 2_000_000 : 200_000))));
  readonly rate = signal(8.5);
  readonly years = signal(20);
  readonly monthly = computed(() => emi(this.loan(), this.rate(), this.years() * 12));
  readonly totalPaid = computed(() => this.monthly() * this.years() * 12);
  readonly interest = computed(() => this.totalPaid() - this.loan());
  readonly principalShare = computed(() => (this.totalPaid() ? (this.loan() / this.totalPaid()) * 100 : 100));

  // Savings
  readonly saveMin = computed(() => (this.currency() === 'INR' ? 500 : 10));
  readonly saveMax = computed(() => (this.currency() === 'INR' ? 50_000 : 1_000));
  readonly saveStep = computed(() => (this.currency() === 'INR' ? 500 : 10));
  readonly savingRaw = signal<number | null>(null);
  readonly saving = computed(() => Math.min(this.saveMax(), Math.max(this.saveMin(), this.savingRaw() ?? (this.currency() === 'INR' ? 2_000 : 100))));
  readonly growth = signal(8);
  readonly saveYears = signal(15);
  readonly savingsRows = computed(() => savingsByYear(this.saving(), this.growth(), this.saveYears()));
  readonly finalValue = computed(() => this.savingsRows().at(-1)?.value ?? 0);
  readonly finalPaid = computed(() => this.savingsRows().at(-1)?.paidIn ?? 0);
  readonly doubling = computed(() => Math.round(ruleOf72(this.growth()) * 10) / 10);
  readonly showTable = signal(false);
  readonly hoverYear = signal<number | null>(null);
  readonly hoverRow = computed(() => this.savingsRows().find((r) => r.year === this.hoverYear()) ?? null);

  // Graph
  readonly a = signal(1);
  readonly b = signal(-4);
  readonly c = signal(3);
  readonly q = computed(() => quadratic(this.a(), this.b(), this.c()));

  // Data
  readonly dataText = signal('12, 15, 9, 20, 15, 11, 18');
  readonly values = computed(() => parseNumbers(this.dataText()));
  readonly summary = computed(() => stats(this.values()));
  readonly hoverBar = signal<number | null>(null);

  // Chart geometry (SVG units)
  readonly W = 400;
  readonly H = 240;
  readonly PAD_L = 54;
  readonly PAD_R = 66;
  readonly PAD_T = 14;
  readonly PAD_B = 26;
  readonly PW = 360;
  readonly SPAN = 10;
  readonly gridSteps = Array.from({ length: 21 }, (_u, i) => i - 10);

  constructor() {
    this.newQuestion();
  }

  private savingsMax = computed(() => Math.max(1, ...this.savingsRows().map((r) => r.value)));
  xOfYear(year: number): number {
    return this.PAD_L + ((year - 1) / Math.max(1, this.saveYears() - 1)) * (this.W - this.PAD_L - this.PAD_R);
  }
  yOf(value: number): number {
    return this.H - this.PAD_B - (value / this.savingsMax()) * (this.H - this.PAD_B - this.PAD_T);
  }
  savingsLine(key: 'paidIn' | 'value'): string {
    return this.savingsRows().map((r) => `${this.xOfYear(r.year)},${this.yOf(r[key])}`).join(' ');
  }
  endY(key: 'paidIn' | 'value'): number {
    const last = this.savingsRows().at(-1);
    return last ? this.yOf(last[key]) + 4 : 0;
  }
  readonly savingsTicks = computed(() => [0, 0.25, 0.5, 0.75, 1].map((f) => ({ value: this.savingsMax() * f, y: this.yOf(this.savingsMax() * f) })));
  readonly yearTicks = computed(() => {
    const n = this.saveYears();
    const step = n <= 10 ? 1 : n <= 20 ? 5 : 10;
    return [1, ...Array.from({ length: Math.floor(n / step) }, (_u, i) => (i + 1) * step).filter((y) => y > 1)];
  });
  hoverSavings(event: PointerEvent): void {
    const svg = event.currentTarget as SVGSVGElement;
    const box = svg.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * this.W;
    const fraction = (x - this.PAD_L) / (this.W - this.PAD_L - this.PAD_R);
    const year = Math.round(1 + fraction * (this.saveYears() - 1));
    this.hoverYear.set(Math.min(this.saveYears(), Math.max(1, year)));
  }
  short(value: number): string {
    const inr = this.currency() === 'INR';
    if (inr && value >= 1e7) return `₹${+(value / 1e7).toFixed(1)} Cr`;
    if (inr && value >= 1e5) return `₹${+(value / 1e5).toFixed(1)} L`;
    if (!inr && value >= 1e6) return `$${+(value / 1e6).toFixed(1)}M`;
    if (value >= 1e3) return `${inr ? '₹' : '$'}${+(value / 1e3).toFixed(0)}k`;
    return `${inr ? '₹' : '$'}${Math.round(value)}`;
  }

  // Graph explorer: x and y from −10 to 10
  px(x: number): number { return ((x + this.SPAN) / (2 * this.SPAN)) * this.PW; }
  py(y: number): number { return this.PW - ((y + this.SPAN) / (2 * this.SPAN)) * this.PW; }
  inView(x: number, y: number): boolean { return Math.abs(x) <= this.SPAN && Math.abs(y) <= this.SPAN; }
  readonly curve = computed(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 200; i++) {
      const x = -this.SPAN + (i / 200) * 2 * this.SPAN;
      const y = this.a() * x * x + this.b() * x + this.c();
      if (Math.abs(y) <= this.SPAN * 3) pts.push(`${this.px(x)},${this.py(Math.max(-this.SPAN * 1.2, Math.min(this.SPAN * 1.2, y)))}`);
    }
    return pts.join(' ');
  });
  readonly graphSummary = computed(() => {
    const v = this.q().vertex;
    return `Graph of y = ${this.a()}x² + ${this.b()}x + ${this.c()}` + (v ? `, turning point (${this.fmt(v.x)}, ${this.fmt(v.y)})` : '');
  });
  sign(n: number): string { return n < 0 ? '−' : '+'; }
  abs(n: number): number { return Math.abs(n); }
  fmt(n: number): string { return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, ''); }

  // Data bars
  private dataMax = computed(() => Math.max(1, ...this.values().map((v) => Math.max(0, v))));
  barW(): number { return Math.max(4, (this.W - this.PAD_L - this.PAD_R) / Math.max(1, this.values().length) - 2); }
  barX(i: number): number { return this.PAD_L + i * (this.barW() + 2); }
  barY(v: number): number { return this.H - this.PAD_B - (Math.max(0, v) / this.dataMax()) * (this.H - this.PAD_B - this.PAD_T); }

  // Quick questions, with answers from the same formulas
  readonly question = signal<Question | null>(null);
  readonly given = signal('');
  readonly verdict = signal<'right' | 'wrong' | null>(null);

  round(n: number): number {
    return Math.round(n);
  }

  selectTab(tab: Tab): void {
    this.tab.set(tab);
    this.newQuestion();
  }

  /** Amounts reset to the new currency's sensible defaults */
  setCurrency(currency: Currency): void {
    this.currency.set(currency);
    this.loanRaw.set(null);
    this.savingRaw.set(null);
    this.newQuestion();
  }

  newQuestion(): void {
    const pick = <T>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];
    const tab = this.tab();
    const inr = this.currency() === 'INR';
    let q: Question;
    if (tab === 'loan' || tab === 'savings') {
      if (Math.random() < 0.5) {
        const p = inr ? pick([500_000, 1_000_000, 2_000_000]) : pick([10_000, 50_000, 100_000]);
        const r = pick([6, 8, 9, 12]);
        const y = pick([5, 10, 15]);
        const answer = Math.round(emi(p, r, y * 12));
        q = { prompt: `A loan of ${this.m(p)} at ${r}% a year for ${y} years. What is the monthly EMI, to the nearest ${inr ? 'rupee' : 'dollar'}?`, answer, tolerance: 1, unit: '', how: `It is about ${this.m(answer)}: use the EMI formula with r = ${r}/12/100 and n = ${y * 12}.` };
      } else {
        const r = pick([4, 6, 8, 9, 12]);
        q = { prompt: `By the rule of 72, about how many years does money take to double at ${r}% a year?`, answer: 72 / r, tolerance: 0.05, unit: '', how: `72 ÷ ${r} = ${+(72 / r).toFixed(1)} years.` };
      }
    } else if (tab === 'graph') {
      const h = pick([-3, -2, -1, 1, 2, 3, 4]);
      const k = pick([-5, -2, 1, 3]);
      const b = -2 * h;
      const c = h * h + k;
      q = { prompt: `y = x² ${b < 0 ? '−' : '+'} ${Math.abs(b)}x ${c < 0 ? '−' : '+'} ${Math.abs(c)}. What is the x-value of its turning point?`, answer: h, tolerance: 0, unit: '', how: `x = −b ÷ 2a = ${-b} ÷ 2 = ${h}.` };
    } else {
      const xs = Array.from({ length: 5 }, () => 2 + Math.floor(Math.random() * 18));
      const s = stats(xs)!;
      q = pick([
        { prompt: `What is the median of ${xs.join(', ')}?`, answer: s.median, tolerance: 0, unit: '', how: `In order: ${[...xs].sort((p, r) => p - r).join(', ')}; the middle one is ${s.median}.` },
        { prompt: `What is the range of ${xs.join(', ')}?`, answer: s.range, tolerance: 0, unit: '', how: `Largest − smallest = ${s.max} − ${s.min} = ${s.range}.` },
        { prompt: `What is the mean of ${xs.join(', ')}? (Round to 1 decimal place.)`, answer: s.mean, tolerance: 0.051, unit: '', how: `Add them (${xs.reduce((p, r) => p + r, 0)}) and divide by 5: ${+s.mean.toFixed(2)}.` },
      ]);
    }
    this.question.set(q);
    this.given.set('');
    this.verdict.set(null);
  }

  check(): void {
    const q = this.question();
    const value = Number(this.given().replace(/[₹$,\s]/g, ''));
    if (!q || !this.given().trim() || !Number.isFinite(value)) return;
    this.verdict.set(Math.abs(value - q.answer) <= q.tolerance ? 'right' : 'wrong');
  }
}
