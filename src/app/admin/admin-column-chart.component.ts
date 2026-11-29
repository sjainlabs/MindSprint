import { CommonModule } from '@angular/common';
import { Component, computed, input, signal } from '@angular/core';

export interface ColumnPoint {
  /** Axis label, e.g. "23 Nov" */
  label: string;
  /** Tooltip heading, e.g. "Week of 23 Nov" */
  title: string;
  value: number;
}

/**
 * One series as columns from a single baseline: one hue, 4px rounded tops, a 2px gap between
 * columns, a recessive grid. Hovering or focusing a column shows its value; the same numbers are
 * in a table under "Show as table".
 */
@Component({
  selector: 'app-admin-column-chart',
  standalone: true,
  imports: [CommonModule],
  template: `
    <figure class="chart">
      <figcaption>
        <h3>{{ heading() }}</h3>
        <p class="sub">{{ subtitle() }}</p>
      </figcaption>

      <div class="plot" (mouseleave)="hovered.set(null)">
        <svg [attr.viewBox]="'0 0 ' + width + ' ' + height" role="img" [attr.aria-label]="heading() + ': ' + summary()">
          <!-- Gridlines and their values -->
          <g *ngFor="let tick of ticks()">
            <line class="grid" [attr.x1]="left" [attr.x2]="width" [attr.y1]="y(tick)" [attr.y2]="y(tick)" />
            <text class="tick" [attr.x]="left - 6" [attr.y]="y(tick) + 4" text-anchor="end">{{ tick }}</text>
          </g>
          <line class="baseline" [attr.x1]="left" [attr.x2]="width" [attr.y1]="y(0)" [attr.y2]="y(0)" />

          <g *ngFor="let point of points(); let i = index">
            <path *ngIf="point.value > 0" class="bar" [class.dim]="hovered() !== null && hovered() !== i" [attr.d]="barPath(i, point.value)" />
            <!-- Hit target: the whole slot, taller and wider than the column -->
            <rect class="hit" [attr.x]="left + i * slot()" [attr.y]="top" [attr.width]="slot()" [attr.height]="y(0) - top"
              tabindex="0" [attr.aria-label]="point.title + ': ' + format(point.value)"
              (mouseenter)="hovered.set(i)" (focus)="hovered.set(i)" (blur)="hovered.set(null)" />
            <text *ngIf="showLabel(i)" class="tick" [attr.x]="left + (i + 0.5) * slot()" [attr.y]="height - 4" text-anchor="middle">{{ point.label }}</text>
          </g>
        </svg>

        <div class="tooltip" *ngIf="hoveredPoint() as point" [style.left.%]="tooltipLeft()" role="status">
          <span class="tt-title">{{ point.title }}</span>
          <span class="tt-value">{{ format(point.value) }} {{ unit() }}</span>
        </div>
      </div>

      <details class="table-view">
        <summary>Show as table</summary>
        <table>
          <thead><tr><th scope="col">{{ periodName() }}</th><th scope="col" class="num">{{ unit() }}</th></tr></thead>
          <tbody>
            <tr *ngFor="let point of points()"><td>{{ point.title }}</td><td class="num">{{ format(point.value) }}</td></tr>
          </tbody>
        </table>
      </details>
    </figure>
  `,
  styles: [
    `
      .chart { margin: 0; display: grid; gap: 8px; min-width: 0; }
      h3 { margin: 0; font-size: 1rem; color: #191919; }
      .sub { margin: 2px 0 0; font-size: 0.85rem; color: #666666; }
      .plot { position: relative; }
      svg { width: 100%; height: auto; display: block; overflow: visible; }
      .grid { stroke: #e7e7e7; stroke-width: 1; }
      .baseline { stroke: #c2c2c2; stroke-width: 1; }
      .tick { fill: #666666; font-size: 12px; }
      .bar { fill: #2370cd; transition: opacity 120ms; }
      .bar.dim { opacity: 0.45; }
      .hit { fill: transparent; cursor: default; outline: none; }
      .hit:focus-visible { stroke: #6366f1; stroke-width: 2; }
      .tooltip { position: absolute; top: 0; transform: translateX(-50%); pointer-events: none; display: grid; gap: 2px;
        background: #191919; color: #efefef; border-radius: 8px; padding: 6px 10px; font-size: 0.8rem; white-space: nowrap;
        box-shadow: 0 6px 16px rgba(15, 23, 42, 0.2); }
      .tt-title { color: #c2c2c2; }
      .tt-value { font-weight: 800; }
      .table-view summary { cursor: pointer; font-size: 0.85rem; color: #3730a3; font-weight: 700; }
      table { width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 0.85rem; }
      th, td { text-align: left; padding: 4px 6px; border-bottom: 1px solid #e7e7e7; color: #191919; }
      th { color: #666666; font-weight: 700; }
      .num { text-align: right; font-variant-numeric: tabular-nums; }
    `,
  ],
})
export class AdminColumnChartComponent {
  readonly heading = input.required<string>();
  readonly subtitle = input('');
  readonly unit = input('');
  readonly periodName = input('Period');
  readonly points = input.required<ColumnPoint[]>();
  /** Show every nth axis label so they never collide */
  readonly labelEvery = input(1);

  readonly width = 440;
  readonly height = 190;
  readonly left = 32;
  readonly top = 8;
  private readonly bottom = 22;

  readonly hovered = signal<number | null>(null);
  readonly hoveredPoint = computed(() => {
    const i = this.hovered();
    return i === null ? null : this.points()[i] ?? null;
  });

  /** A round top for the y axis and three gridlines under it */
  private readonly max = computed(() => {
    const peak = Math.max(0, ...this.points().map((p) => p.value));
    if (peak <= 4) return 4;
    const step = 10 ** Math.floor(Math.log10(peak / 4));
    const nice = [1, 2, 2.5, 5, 10].map((m) => m * step).find((s) => s * 4 >= peak) ?? 10 * step;
    return nice * 4;
  });
  readonly ticks = computed(() => [1, 2, 3, 4].map((n) => this.round((this.max() / 4) * n)));
  readonly slot = computed(() => (this.width - this.left) / Math.max(1, this.points().length));
  readonly summary = computed(() => {
    const values = this.points().map((p) => p.value);
    const total = this.round(values.reduce((sum, v) => sum + v, 0));
    return `${values.length} periods, ${total} ${this.unit()} in total`;
  });
  readonly tooltipLeft = computed(() => {
    const i = this.hovered() ?? 0;
    const centre = this.left + (i + 0.5) * this.slot();
    return Math.min(88, Math.max(12, (centre / this.width) * 100));
  });

  y(value: number): number {
    const plot = this.height - this.bottom - this.top;
    return this.top + plot * (1 - value / this.max());
  }

  /** Column at most 24px wide, 2px clear of its neighbours, rounded 4px at the top only */
  barPath(i: number, value: number): string {
    const width = Math.min(24, this.slot() - 2);
    const x = this.left + i * this.slot() + (this.slot() - width) / 2;
    const top = this.y(value);
    const base = this.y(0);
    const r = Math.min(4, width / 2, base - top);
    return `M${x},${base} V${top + r} Q${x},${top} ${x + r},${top} H${x + width - r} Q${x + width},${top} ${x + width},${top + r} V${base} Z`;
  }

  showLabel(i: number): boolean {
    const every = this.labelEvery();
    const last = this.points().length - 1;
    return (last - i) % every === 0;
  }

  format(value: number): string {
    return Number.isInteger(value) ? String(value) : value.toFixed(1);
  }

  private round(value: number): number {
    return Math.round(value * 10) / 10;
  }
}
