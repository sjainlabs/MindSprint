import { Component } from '@angular/core';

/**
 * The 60-second demo on the home page (a fictional family). Nothing downloads until the visitor presses play
 * (preload="none", poster only), it has captions for watching with the sound off, and it lives in /video/, which
 * the app's offline cache leaves out, so it never takes up space on a phone.
 */
@Component({
  selector: 'app-demo-video',
  standalone: true,
  template: `
    <section class="demo" aria-labelledby="demo-title">
      <h2 id="demo-title">See it in 60 seconds</h2>
      <p class="lead">One family's first two weeks: the skill check, worksheets, fixing mistakes, a smart trick, and what the parent sees.</p>
      <div class="frame">
        <video controls playsinline preload="none" poster="video/demo-poster.jpg" aria-describedby="demo-note">
          <source src="video/demo.mp4" type="video/mp4" />
          <track kind="captions" src="video/demo.en.vtt" srclang="en" label="English" default />
          Your browser can't play this video.
        </video>
      </div>
      <p id="demo-note" class="note">An illustrative demo with a made-up family and made-up data. Captions are on, so it works with the sound off.</p>
    </section>
  `,
  styles: [`
    .demo { display: grid; gap: 10px; }
    h2 { margin: 0; font-size: 1.35rem; color: #1e1b4b; }
    .lead { margin: 0; color: #334155; line-height: 1.5; max-width: 62ch; }
    .frame { border-radius: 18px; overflow: hidden; background: #0f172a; box-shadow: 0 12px 30px rgba(30, 27, 75, .18); aspect-ratio: 16 / 9; }
    video { display: block; width: 100%; height: 100%; }
    .note { margin: 0; font-size: .85rem; color: #64748b; }
  `],
})
export class DemoVideoComponent {}
