import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { PrivacyPageComponent } from './privacy-page.component';

describe('Privacy policy', () => {
  const render = () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(PrivacyPageComponent);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  it('is marked as a draft and covers what a parent needs to know', () => {
    const text = render().textContent ?? '';
    for (const words of ['Draft for legal review', 'parent ticks a box', 'COPPA', 'Digital Personal Data Protection Act', 'No ads, no tracking, no selling',
      'Google Firebase', 'Supabase', 'Render', 'Anthropic', 'the parent reads every suggestion', 'Delete all data', 'cannot be undone', 'sjlabs.mindsprint@gmail.com']) {
      expect(text, words).toContain(words);
    }
  });

  it('jumps to a section in place, without leaving the page', () => {
    const el = render();
    const target = el.querySelector('#rights') as HTMLElement;
    target.scrollIntoView = vi.fn();
    const link = [...el.querySelectorAll('.toc a')].find((a) => a.textContent === 'Your choices') as HTMLAnchorElement;
    link.click();
    expect(target.scrollIntoView).toHaveBeenCalled();
    expect(link.getAttribute('href')).toBe('#/privacy');
  });
});
