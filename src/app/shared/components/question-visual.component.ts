import { Component, Input, computed, signal } from '@angular/core';

/** The pictures the backend can attach to a question (`metadata.visual`) */
export type QuestionVisual =
  | { kind: 'clock'; hour: number; minute: number; caption?: string; alt: string }
  | { kind: 'barGraph'; title: string; unit: string; bars: Array<{ label: string; value: number }>; step: number; alt: string }
  | { kind: 'numberLine'; from: number; to: number; parts: number; point?: { mark: number; label: string }; alt: string }
  | { kind: 'angle'; degrees: number; label?: string; alt: string }
  | { kind: 'triangle'; labels: [string, string, string]; alt: string }
  | { kind: 'straightLine'; degrees: number; labels: [string, string]; alt: string }
  | { kind: 'rectangle'; length: string; width: string; alt: string }
  | { kind: 'pictograph'; title: string; icon: string; per: number; rows: Array<{ label: string; count: number }>; alt: string }
  | { kind: 'money'; items: Array<{ value: number; count: number }>; unit: 'main' | 'cents'; currency?: 'india' | 'us'; alt: string }
  /**
   * A flat shape; `sides` labels each side clockwise from the top side (or the top corner); `corners` dots them;
   * `symmetry` draws its lines of symmetry dashed; a circle can show a labelled `radius` or `diameter`
   */
  | { kind: 'shape'; name: ShapeName; corners?: boolean; sides?: string[]; symmetry?: boolean; radius?: string; diameter?: string; caption?: string; alt: string }
  /** A solid with its hidden edges dashed */
  | { kind: 'solid'; name: 'cube' | 'cuboid' | 'cylinder' | 'cone' | 'sphere' | 'triangular-prism' | 'square-pyramid'; caption?: string; alt: string }
  /** rows × columns unit squares, for area by counting */
  | { kind: 'grid'; rows: number; columns: number; caption?: string; alt: string };

export type ShapeName = 'triangle' | 'right-triangle' | 'square' | 'rectangle' | 'rhombus' | 'pentagon' | 'hexagon' | 'octagon' | 'circle' | 'semicircle';

const KINDS = new Set(['clock', 'barGraph', 'numberLine', 'angle', 'triangle', 'straightLine', 'rectangle', 'pictograph', 'money', 'shape', 'solid', 'grid']);
const REGULAR: Partial<Record<ShapeName, number>> = { triangle: 3, square: 4, pentagon: 5, hexagon: 6, octagon: 8 };
type Point = { x: number; y: number };

/** The visuals on a question, from its metadata (one or several), or [] */
export const visualsOf = (value: unknown): QuestionVisual[] => {
  const list = Array.isArray(value) ? value : value ? [value] : [];
  return list.filter((v): v is QuestionVisual => !!v && typeof v === 'object' && KINDS.has((v as { kind?: string }).kind ?? ''));
};

/**
 * Draws a question's picture: a clock face, a bar graph or a number line, as SVG that scales to the
 * screen and prints cleanly. Each has its description for screen readers; values on bar graphs are
 * read from the scale, not printed on the bars, because reading the scale is the skill.
 */
@Component({
  selector: 'app-question-visual',
  standalone: true,
  template: `
    <div class="visuals" [class.pair]="items().length > 1">
      @for (v of items(); track $index) {
        <figure class="visual">
          @switch (v.kind) {
            @case ('clock') {
              @if (v.caption) { <figcaption>{{ v.caption }}</figcaption> }
              <svg viewBox="0 0 200 200" role="img" [attr.aria-label]="v.alt" class="clock">
                <circle cx="100" cy="100" r="92" class="face" />
                @for (t of ticks; track t) {
                  <line [attr.x1]="100 + 84 * sin(t * 6)" [attr.y1]="100 - 84 * cos(t * 6)" [attr.x2]="100 + (t % 5 === 0 ? 74 : 79) * sin(t * 6)" [attr.y2]="100 - (t % 5 === 0 ? 74 : 79) * cos(t * 6)" [class.major]="t % 5 === 0" class="tick" />
                }
                @for (n of numbers; track n) {
                  <text [attr.x]="100 + 61 * sin(n * 30)" [attr.y]="100 - 61 * cos(n * 30)" class="num">{{ n }}</text>
                }
                <!-- Hour hand moves on through the hour; minute hand points at the minute, stopping short of the numbers -->
                <line x1="100" y1="100" [attr.x2]="100 + 34 * sin(((v.hour % 12) + v.minute / 60) * 30)" [attr.y2]="100 - 34 * cos(((v.hour % 12) + v.minute / 60) * 30)" class="hand hour" />
                <line x1="100" y1="100" [attr.x2]="100 + 52 * sin(v.minute * 6)" [attr.y2]="100 - 52 * cos(v.minute * 6)" class="hand minute" />
                <circle cx="100" cy="100" r="5" class="pin" />
              </svg>
            }
            @case ('barGraph') {
              <figcaption>{{ v.title }}</figcaption>
              <svg [attr.viewBox]="'0 0 ' + graphWidth(v) + ' 230'" role="img" [attr.aria-label]="v.alt" class="graph">
                <!-- Scale: a gridline at every step -->
                @for (g of gridlines(v); track g) {
                  <line x1="44" [attr.x2]="graphWidth(v) - 8" [attr.y1]="barY(v, g)" [attr.y2]="barY(v, g)" class="grid" />
                  <text x="38" [attr.y]="barY(v, g) + 4" class="axis-num">{{ g }}</text>
                }
                @for (b of v.bars; track b.label; let i = $index) {
                  <rect [attr.x]="56 + i * 64" [attr.y]="barY(v, b.value)" width="40" [attr.height]="190 - barY(v, b.value)" rx="4" class="bar" [class.alt-bar]="i % 2 === 1" />
                  <text [attr.x]="76 + i * 64" y="210" class="bar-label">{{ b.label }}</text>
                }
                <line x1="44" y1="190" [attr.x2]="graphWidth(v) - 8" y2="190" class="axis" />
                <text x="8" y="14" class="unit">{{ v.unit }}</text>
              </svg>
            }
            @case ('numberLine') {
              <svg [attr.viewBox]="'0 0 320 ' + (v.point ? 86 : 64)" role="img" [attr.aria-label]="v.alt" class="line">
                <g [attr.transform]="'translate(0,' + (v.point ? 22 : 0) + ')'">
                  <line x1="16" y1="30" x2="304" y2="30" class="axis" />
                  @for (m of marks(v); track m) {
                    <line [attr.x1]="markX(v, m)" [attr.x2]="markX(v, m)" [attr.y1]="m % v.parts === 0 ? 18 : 23" [attr.y2]="m % v.parts === 0 ? 42 : 37" class="tick" [class.major]="m % v.parts === 0" />
                    @if (m % v.parts === 0) { <text [attr.x]="markX(v, m)" y="58" class="whole">{{ v.from + m / v.parts }}</text> }
                  }
                  @if (v.point; as p) {
                    <circle [attr.cx]="markX(v, p.mark)" cy="30" r="6" class="point" />
                    <text [attr.x]="markX(v, p.mark)" y="10" class="point-label">{{ p.label }}</text>
                  }
                </g>
              </svg>
            }
            @case ('angle') {
              <!-- The corner moves right for a wide angle, so both arms stay in the picture -->
              <svg viewBox="0 0 260 140" role="img" [attr.aria-label]="v.alt" class="shape">
                <line [attr.x1]="angleX(v.degrees)" y1="125" [attr.x2]="angleX(v.degrees) + 115" y2="125" class="arm" />
                <line [attr.x1]="angleX(v.degrees)" y1="125" [attr.x2]="angleX(v.degrees) + 110 * cos(v.degrees)" [attr.y2]="125 - 110 * sin(v.degrees)" class="arm" />
                @if (v.degrees === 90) {
                  <path [attr.d]="'M ' + (angleX(v.degrees) + 18) + ' 125 L ' + (angleX(v.degrees) + 18) + ' 107 L ' + angleX(v.degrees) + ' 107'" class="right-mark" />
                } @else {
                  <path [attr.d]="arc(angleX(v.degrees), 125, 28, 0, v.degrees)" class="arc" />
                }
                @if (v.label) { <text [attr.x]="angleX(v.degrees) + 50 * cos(v.degrees / 2)" [attr.y]="125 - 50 * sin(v.degrees / 2)" class="angle-label">{{ v.label }}</text> }
                <circle [attr.cx]="angleX(v.degrees)" cy="125" r="3.5" class="dot" />
              </svg>
            }
            @case ('triangle') {
              <!-- Not to scale: the angles are read from the labels -->
              <svg viewBox="0 0 300 200" role="img" [attr.aria-label]="v.alt" class="shape">
                <polygon points="30,175 270,175 110,30" class="tri" />
                <text x="62" y="162" class="angle-label">{{ v.labels[0] }}</text>
                <text x="232" y="162" class="angle-label">{{ v.labels[1] }}</text>
                <text x="114" y="70" class="angle-label">{{ v.labels[2] }}</text>
              </svg>
            }
            @case ('straightLine') {
              <svg viewBox="0 0 300 150" role="img" [attr.aria-label]="v.alt" class="shape">
                <line x1="10" y1="125" x2="290" y2="125" class="arm" />
                <line x1="150" y1="125" [attr.x2]="150 + 115 * cos(v.degrees)" [attr.y2]="125 - 115 * sin(v.degrees)" class="arm" />
                <path [attr.d]="arc(150, 125, 26, 0, v.degrees)" class="arc" />
                <path [attr.d]="arc(150, 125, 34, v.degrees, 180)" class="arc arc-2" />
                <text [attr.x]="150 + 58 * cos(v.degrees / 2)" [attr.y]="125 - 58 * sin(v.degrees / 2)" class="angle-label">{{ v.labels[0] }}</text>
                <text [attr.x]="150 + 62 * cos((v.degrees + 180) / 2)" [attr.y]="125 - 62 * sin((v.degrees + 180) / 2)" class="angle-label">{{ v.labels[1] }}</text>
                <circle cx="150" cy="125" r="3.5" class="dot" />
              </svg>
            }
            @case ('rectangle') {
              <svg viewBox="0 0 300 170" role="img" [attr.aria-label]="v.alt" class="shape">
                <rect x="40" y="25" width="210" height="105" class="rect" />
                <text x="145" y="155" class="side-label">{{ v.length }}</text>
                <text x="262" y="82" class="side-label start">{{ v.width }}</text>
              </svg>
            }
            @case ('shape') {
              <svg viewBox="-34 -24 308 248" role="img" [attr.aria-label]="v.alt" class="shape">
                @if (v.name === 'circle') {
                  <circle cx="120" cy="100" r="85" class="tri" />
                } @else if (v.name === 'semicircle') {
                  <path d="M 30 150 A 90 90 0 0 1 210 150 Z" class="tri" />
                } @else {
                  <polygon [attr.points]="pointsAttr(shapePoints(v.name))" class="tri" />
                  @if (v.name === 'right-triangle') {
                    <path d="M 40 152 L 58 152 L 58 170" class="right-mark" />
                  }
                }
                @if (v.symmetry) {
                  @for (l of symmetryLines(v.name); track $index) { <line [attr.x1]="l.x1" [attr.y1]="l.y1" [attr.x2]="l.x2" [attr.y2]="l.y2" class="sym-line" /> }
                }
                @if (v.name === 'circle' && (v.radius || v.diameter)) {
                  <line [attr.x1]="v.diameter ? 35 : 120" y1="100" x2="205" y2="100" class="measure-line" />
                  <circle cx="120" cy="100" r="4.5" class="centre" />
                  <text [attr.x]="v.diameter ? 120 : 162" y="84" class="side-label">{{ v.diameter ?? v.radius }}</text>
                }
                @if (v.corners) {
                  @for (p of cornerPoints(v.name); track $index) { <circle [attr.cx]="p.x" [attr.cy]="p.y" r="6" class="corner" /> }
                }
                @for (l of sideLabels(v); track $index) { <text [attr.x]="l.x" [attr.y]="l.y" class="side-label">{{ l.text }}</text> }
              </svg>
              @if (v.caption) { <figcaption>{{ v.caption }}</figcaption> }
            }
            @case ('solid') {
              <svg viewBox="0 0 240 200" role="img" [attr.aria-label]="v.alt" class="shape">
                @switch (v.name) {
                  @case ('cube') {
                    <polygon points="40,70 90,20 200,20 150,70" class="face top" />
                    <polygon points="150,70 200,20 200,130 150,180" class="face side" />
                    <rect x="40" y="70" width="110" height="110" class="face" />
                    <path d="M 90 20 L 90 130 L 200 130 M 90 130 L 40 180" class="back-edge" />
                  }
                  @case ('cuboid') {
                    <polygon points="20,85 65,45 215,45 170,85" class="face top" />
                    <polygon points="170,85 215,45 215,135 170,175" class="face side" />
                    <rect x="20" y="85" width="150" height="90" class="face" />
                    <path d="M 65 45 L 65 135 L 215 135 M 65 135 L 20 175" class="back-edge" />
                  }
                  @case ('cylinder') {
                    <path d="M 50 45 L 50 160 A 70 18 0 0 0 190 160 L 190 45" class="face" />
                    <path d="M 50 160 A 70 18 0 0 1 190 160" class="back-edge" />
                    <ellipse cx="120" cy="45" rx="70" ry="18" class="face top" />
                  }
                  @case ('cone') {
                    <path d="M 120 20 L 45 165 A 75 20 0 0 0 195 165 Z" class="face" />
                    <path d="M 45 165 A 75 20 0 0 1 195 165" class="back-edge" />
                  }
                  @case ('triangular-prism') {
                    <polygon points="100,70 160,30 220,130 160,170" class="face side" />
                    <polygon points="40,170 100,70 160,170" class="face" />
                    <path d="M 40 170 L 100 130 L 160 30 M 100 130 L 220 130" class="back-edge" />
                  }
                  @case ('square-pyramid') {
                    <polygon points="150,160 200,120 120,25" class="face side" />
                    <polygon points="40,160 150,160 120,25" class="face" />
                    <path d="M 40 160 L 90 120 L 200 120 M 90 120 L 120 25" class="back-edge" />
                  }
                  @case ('sphere') {
                    <circle cx="120" cy="100" r="80" class="face" />
                    <path d="M 40 100 A 80 22 0 0 0 200 100" class="edge" />
                    <path d="M 40 100 A 80 22 0 0 1 200 100" class="back-edge" />
                  }
                }
              </svg>
              @if (v.caption) { <figcaption>{{ v.caption }}</figcaption> }
            }
            @case ('grid') {
              <svg [attr.viewBox]="'0 0 ' + (v.columns * cell(v) + 8) + ' ' + (v.rows * cell(v) + 8)" role="img" [attr.aria-label]="v.alt" class="shape grid">
                @for (r of range(v.rows); track r) {
                  @for (c of range(v.columns); track c) {
                    <rect [attr.x]="4 + c * cell(v)" [attr.y]="4 + r * cell(v)" [attr.width]="cell(v)" [attr.height]="cell(v)" class="cell" [class.alt-cell]="(r + c) % 2 === 1" />
                  }
                }
                <rect x="4" y="4" [attr.width]="v.columns * cell(v)" [attr.height]="v.rows * cell(v)" class="grid-edge" />
              </svg>
              @if (v.caption) { <figcaption>{{ v.caption }}</figcaption> }
            }
            @case ('pictograph') {
              <figcaption>{{ v.title }}</figcaption>
              <div class="picto" role="img" [attr.aria-label]="v.alt">
                @for (r of v.rows; track r.label) {
                  <div class="picto-row"><span class="picto-label">{{ r.label }}</span><span class="picto-icons" aria-hidden="true">{{ repeat(v.icon, r.count) }}</span></div>
                }
                <p class="picto-key">Each {{ v.icon }} stands for {{ v.per }}</p>
              </div>
            }
            @case ('money') {
              <div class="money" role="img" [attr.aria-label]="v.alt">
                @for (m of moneyPieces(v); track $index) {
                  <span [class]="'piece ' + m.shape + ' ' + m.tone" [style.--size.px]="m.size" aria-hidden="true">{{ m.text }}</span>
                }
              </div>
            }
          }
        </figure>
      }
    </div>
  `,
  styles: [
    `
      .visuals { display: flex; flex-wrap: wrap; gap: 12px; justify-content: center; margin: 10px 0 14px; }
      .visual { margin: 0; display: grid; justify-items: center; gap: 4px; flex: 1 1 220px; max-width: 360px; }
      /* Two clocks side by side, even on a phone, so start and end can be compared */
      .pair { flex-wrap: nowrap; }
      .pair .visual { flex: 1 1 0; min-width: 0; max-width: 200px; }
      figcaption { font-weight: 800; color: #1e1b4b; font-size: 0.95rem; }
      svg { width: 100%; height: auto; display: block; }
      .clock { max-width: 220px; }
      .face { fill: #fff; stroke: #1e1b4b; stroke-width: 5; }
      .tick { stroke: #94a3b8; stroke-width: 1.5; }
      .tick.major { stroke: #1e1b4b; stroke-width: 3; }
      .num { font: 700 17px Arial, sans-serif; fill: #1e1b4b; text-anchor: middle; dominant-baseline: central; }
      .hand { stroke-linecap: round; }
      .hand.hour { stroke: #1e1b4b; stroke-width: 7; }
      .hand.minute { stroke: #4f46e5; stroke-width: 4.5; }
      .pin { fill: #f59e0b; }
      .grid { stroke: #e2e8f0; stroke-width: 1; }
      .axis { stroke: #1e1b4b; stroke-width: 2; }
      .axis-num, .unit { font: 600 11px Arial, sans-serif; fill: #475569; text-anchor: end; }
      .unit { text-anchor: start; }
      .bar { fill: #6366f1; }
      .bar.alt-bar { fill: #f59e0b; }
      .bar-label { font: 700 11px Arial, sans-serif; fill: #1e1b4b; text-anchor: middle; }
      .whole { font: 700 13px Arial, sans-serif; fill: #1e1b4b; text-anchor: middle; }
      .point { fill: #e11d48; }
      .point-label { font: 800 14px Arial, sans-serif; fill: #e11d48; text-anchor: middle; }
      .shape { max-width: 300px; }
      .arm { stroke: #1e1b4b; stroke-width: 3; stroke-linecap: round; }
      .arc { fill: none; stroke: #4f46e5; stroke-width: 2.5; }
      .arc-2 { stroke: #f59e0b; }
      .right-mark { fill: none; stroke: #4f46e5; stroke-width: 2.5; }
      .dot { fill: #1e1b4b; }
      .tri, .rect { fill: #eef2ff; stroke: #1e1b4b; stroke-width: 3; stroke-linejoin: round; }
      .angle-label, .side-label { font: 800 15px Arial, sans-serif; fill: #1e1b4b; text-anchor: middle; dominant-baseline: central; }
      .side-label.start { text-anchor: start; }
      .corner { fill: #e11d48; }
      .sym-line { stroke: #e11d48; stroke-width: 2.5; stroke-dasharray: 8 6; }
      .measure-line { stroke: #4f46e5; stroke-width: 3; }
      .centre { fill: #1e1b4b; }
      .face { fill: #eef2ff; stroke: #1e1b4b; stroke-width: 3; stroke-linejoin: round; }
      .face.top { fill: #e0e7ff; }
      .face.side { fill: #c7d2fe; }
      .edge { fill: none; stroke: #1e1b4b; stroke-width: 2.5; }
      .back-edge { fill: none; stroke: #64748b; stroke-width: 2; stroke-dasharray: 6 5; }
      .grid { max-width: 280px; }
      .cell { fill: #eef2ff; stroke: #6366f1; stroke-width: 1.5; }
      .cell.alt-cell { fill: #e0e7ff; }
      .grid-edge { fill: none; stroke: #1e1b4b; stroke-width: 3; }
      .picto { width: 100%; border: 2px solid #e2e8f0; border-radius: 12px; padding: 8px 10px; display: grid; gap: 4px; background: #fff; }
      .picto-row { display: grid; grid-template-columns: minmax(72px, auto) 1fr; gap: 10px; align-items: center; padding: 3px 0; border-bottom: 1px solid #f1f5f9; }
      .picto-label { font-weight: 700; color: #1e1b4b; font-size: 0.9rem; }
      .picto-icons { font-size: 1.25rem; letter-spacing: 2px; }
      .picto-key { margin: 4px 0 0; font-size: 0.85rem; font-weight: 700; color: #475569; }
      .money { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; align-items: center; padding: 6px; }
      .piece { display: inline-grid; place-items: center; font: 800 14px Arial, sans-serif; color: #1e1b4b; }
      .note { width: 92px; height: 46px; border-radius: 6px; border: 2px solid rgba(30, 27, 75, 0.35); box-shadow: inset 0 0 0 4px rgba(255, 255, 255, 0.45); }
      .coin { width: var(--size); height: var(--size); border-radius: 50%; border: 3px solid rgba(30, 27, 75, 0.3); box-shadow: inset 0 0 0 3px rgba(255, 255, 255, 0.5); font-size: 12px; }
      .note.inr-10 { background: #d6a77a; } .note.inr-20 { background: #d9e58c; } .note.inr-50 { background: #9fd8e3; } .note.inr-100 { background: #c9b7e8; }
      .note.usd { background: #b9d8b0; }
      .coin.silver { background: #e2e8f0; } .coin.gold { background: #f2d16b; } .coin.copper { background: #e0a070; }
      @media print { .bar { fill: #9ca3af; } .bar.alt-bar { fill: #d1d5db; } .hand.minute { stroke: #000; } .point, .point-label { fill: #000; } }
    `,
  ],
})
export class QuestionVisualComponent {
  private readonly value = signal<unknown>(null);
  @Input({ required: true }) set visual(value: unknown) {
    this.value.set(value);
  }
  readonly items = computed(() => visualsOf(this.value()));

  readonly ticks = Array.from({ length: 60 }, (_unused, i) => i);
  readonly numbers = Array.from({ length: 12 }, (_unused, i) => i + 1);
  sin = (deg: number) => Math.sin((deg * Math.PI) / 180);
  cos = (deg: number) => Math.cos((deg * Math.PI) / 180);

  // Bar graphs: 64 px per bar, scale to the next step above the tallest bar
  graphWidth = (v: Extract<QuestionVisual, { kind: 'barGraph' }>) => 64 + v.bars.length * 64;
  private top = (v: Extract<QuestionVisual, { kind: 'barGraph' }>) => Math.max(v.step, Math.ceil(Math.max(...v.bars.map((b) => b.value)) / v.step) * v.step);
  barY = (v: Extract<QuestionVisual, { kind: 'barGraph' }>, value: number) => 190 - (value / this.top(v)) * 165;
  gridlines = (v: Extract<QuestionVisual, { kind: 'barGraph' }>) => {
    const steps = this.top(v) / v.step;
    // At most about 10 labelled lines, so small steps don't crowd the scale
    const every = Math.ceil(steps / 10) * v.step;
    return Array.from({ length: Math.floor(this.top(v) / every) + 1 }, (_unused, i) => i * every);
  };

  /** An SVG arc around (cx, cy) from one angle to another, in degrees anticlockwise from the right */
  arc = (cx: number, cy: number, r: number, from: number, to: number) => {
    const [x1, y1] = [cx + r * this.cos(from), cy - r * this.sin(from)];
    const [x2, y2] = [cx + r * this.cos(to), cy - r * this.sin(to)];
    return `M ${x1} ${y1} A ${r} ${r} 0 ${to - from > 180 ? 1 : 0} 0 ${x2} ${y2}`;
  };
  repeat = (icon: string, count: number) => Array(count).fill(icon).join(' ');
  range = (count: number) => Array.from({ length: Math.max(0, Math.min(20, count)) }, (_unused, i) => i);
  /** Unit squares as big as fit, at most 40 px */
  cell = (v: Extract<QuestionVisual, { kind: 'grid' }>) => Math.min(40, 272 / Math.max(1, v.columns), 200 / Math.max(1, v.rows));

  /**
   * A flat shape's corners, clockwise from the top side's left end (or from the top corner), so
   * `sides[0]` is the top side and the rest follow clockwise. Centred on (120, 100).
   */
  shapePoints = (name: ShapeName): Point[] => {
    if (name === 'rectangle') return [{ x: 10, y: 45 }, { x: 230, y: 45 }, { x: 230, y: 155 }, { x: 10, y: 155 }];
    if (name === 'rhombus') return [{ x: 40, y: 48 }, { x: 160, y: 48 }, { x: 220, y: 152 }, { x: 100, y: 152 }];
    if (name === 'right-triangle') return [{ x: 40, y: 20 }, { x: 210, y: 170 }, { x: 40, y: 170 }];
    const n = REGULAR[name] ?? 4;
    const start = -90 - (n % 2 === 0 ? 180 / n : 0);
    return Array.from({ length: n }, (_unused, k) => ({ x: 120 + 88 * this.cos(start + (360 * k) / n), y: 100 + 88 * this.sin(start + (360 * k) / n) }));
  };
  cornerPoints = (name: ShapeName): Point[] =>
    name === 'circle' ? [] : name === 'semicircle' ? [{ x: 30, y: 150 }, { x: 210, y: 150 }] : this.shapePoints(name);
  pointsAttr = (points: Point[]) => points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  /** Lines of symmetry across the drawing area: a regular shape has as many as it has sides */
  symmetryLines = (name: ShapeName): Array<{ x1: number; y1: number; x2: number; y2: number }> => {
    const across = (x: number, y: number, deg: number, r = 112) => ({ x1: x - r * this.cos(deg), y1: y - r * this.sin(deg), x2: x + r * this.cos(deg), y2: y + r * this.sin(deg) });
    if (name === 'rectangle') return [across(120, 100, 0, 128), across(120, 100, 90, 72)];
    if (name === 'rhombus') return [{ x1: 40, y1: 48, x2: 220, y2: 152 }, { x1: 160, y1: 48, x2: 100, y2: 152 }];
    if (name === 'circle') return [0, 45, 90, 135].map((deg) => across(120, 100, deg, 100));
    const n = REGULAR[name];
    if (!n) return [];
    const start = -90 - (n % 2 === 0 ? 180 / n : 0);
    return Array.from({ length: n }, (_unused, k) => across(120, 100, start + (180 * k) / n));
  };
  /** Each label just outside the middle of its side */
  sideLabels = (v: Extract<QuestionVisual, { kind: 'shape' }>) => {
    if (!v.sides?.length || v.name === 'circle' || v.name === 'semicircle') return [];
    const points = this.shapePoints(v.name);
    const centre = { x: points.reduce((t, p) => t + p.x, 0) / points.length, y: points.reduce((t, p) => t + p.y, 0) / points.length };
    return points.flatMap((p, i) => {
      const text = v.sides![i];
      if (!text) return [];
      const q = points[(i + 1) % points.length];
      const mid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
      const away = Math.hypot(mid.x - centre.x, mid.y - centre.y) || 1;
      return [{ text, x: mid.x + ((mid.x - centre.x) / away) * 24, y: mid.y + ((mid.y - centre.y) / away) * 18 }];
    });
  };

  /**
   * Each note and coin to draw, as it looks: in India ₹1 and ₹5 are coins and ₹10 up are notes, each its
   * colour; US dollars are green bills and cents are coins sized like the real ones.
   */
  moneyPieces = (v: Extract<QuestionVisual, { kind: 'money' }>) => {
    const pieces: Array<{ shape: 'note' | 'coin'; tone: string; size: number; text: string }> = [];
    for (const item of v.items) {
      for (let i = 0; i < item.count; i += 1) {
        if (v.unit === 'cents') {
          const size = { 1: 40, 5: 44, 10: 36, 25: 50 }[item.value] ?? 42;
          pieces.push({ shape: 'coin', tone: item.value === 1 ? 'copper' : 'silver', size, text: `${item.value}¢` });
        } else if (v.currency === 'us') {
          pieces.push({ shape: 'note', tone: 'usd', size: 0, text: `$${item.value}` });
        } else if (item.value < 10) {
          pieces.push({ shape: 'coin', tone: item.value === 5 ? 'gold' : 'silver', size: item.value === 5 ? 48 : 42, text: `₹${item.value}` });
        } else {
          pieces.push({ shape: 'note', tone: `inr-${Math.min(item.value, 100)}`, size: 0, text: `₹${item.value}` });
        }
      }
    }
    return pieces;
  };
  /** Where an angle's corner goes: further right the wider the angle, so its arm never leaves the picture */
  angleX = (degrees: number) => 20 + Math.max(0, -110 * this.cos(degrees));

  // Number lines: every mark from `from` to `to`
  marks = (v: Extract<QuestionVisual, { kind: 'numberLine' }>) => Array.from({ length: (v.to - v.from) * v.parts + 1 }, (_unused, i) => i);
  markX = (v: Extract<QuestionVisual, { kind: 'numberLine' }>, mark: number) => 16 + (mark / ((v.to - v.from) * v.parts)) * 288;
}
