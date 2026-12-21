/**
 * Keeps the box being typed in visible above the on-screen keyboard. On iPads and iPhones the keyboard
 * covers the page rather than shrinking it, so an answer box low on the screen (or the question above
 * it) can disappear behind the keyboard, more so in the installed app, which has no browser bar to
 * scroll. When the keyboard opens or changes size, the focused box is scrolled to the middle of what is
 * still visible. Android Chrome shrinks the page itself (interactive-widget in index.html).
 */
const EDITABLE = 'input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]), textarea, [contenteditable="true"]';
/** Space kept between the box and the keyboard, in CSS pixels */
const MARGIN = 24;

/** The focused box sits outside the part of the page the keyboard leaves visible */
export const hiddenByKeyboard = (box: { top: number; bottom: number }, visible: { top: number; height: number }): boolean =>
  box.bottom > visible.top + visible.height - MARGIN || box.top < visible.top + MARGIN;

export const keepFocusedInputVisible = (win: Window = window): (() => void) => {
  const viewport = win.visualViewport;
  if (!viewport) return () => undefined;
  const check = () => {
    const el = win.document.activeElement as HTMLElement | null;
    if (!el || !el.matches(EDITABLE)) return;
    const rect = el.getBoundingClientRect();
    if (hiddenByKeyboard(rect, { top: viewport.offsetTop, height: viewport.height })) {
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  };
  const onResize = () => win.requestAnimationFrame(check);
  // The keyboard takes a moment to slide up after the box is tapped
  const onFocus = () => win.setTimeout(check, 350);
  viewport.addEventListener('resize', onResize);
  win.document.addEventListener('focusin', onFocus);
  return () => {
    viewport.removeEventListener('resize', onResize);
    win.document.removeEventListener('focusin', onFocus);
  };
};
