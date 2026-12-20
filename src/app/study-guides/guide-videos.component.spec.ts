import { TestBed } from '@angular/core/testing';
import { GuideVideosComponent } from './guide-videos.component';

describe('GuideVideosComponent', () => {
  const videos = [
    { title: 'Multi-Digit Addition', channel: 'Math Antics', url: 'https://www.youtube.com/watch?v=mAvuom42NyY', note: 'carrying' },
    { title: 'Not a video', channel: 'Nobody', url: 'https://example.com/clip', note: 'skipped' },
  ];

  const render = () => {
    TestBed.configureTestingModule({ imports: [GuideVideosComponent] });
    const fixture = TestBed.createComponent(GuideVideosComponent);
    fixture.componentRef.setInput('videos', videos);
    fixture.detectChanges();
    return fixture;
  };

  it('shows a card for each YouTube video and loads nothing from YouTube until play is tapped', () => {
    const fixture = render();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelectorAll('.play').length).toBe(1);
    expect(element.textContent).toContain('Multi-Digit Addition');
    expect(element.textContent).toContain('Math Antics');
    expect(element.querySelector('iframe')).toBeNull();

    (element.querySelector('.play') as HTMLButtonElement).click();
    fixture.detectChanges();
    const frame = element.querySelector('iframe') as HTMLIFrameElement;
    expect(frame.src).toBe('https://www.youtube-nocookie.com/embed/mAvuom42NyY?rel=0&autoplay=1');
  });

  it('also links to the video on YouTube, opening in a new tab', () => {
    const link = (render().nativeElement as HTMLElement).querySelector('a.open') as HTMLAnchorElement;
    expect(link.href).toBe('https://www.youtube.com/watch?v=mAvuom42NyY');
    expect(link.target).toBe('_blank');
    expect(link.rel).toContain('noopener');
  });
});
