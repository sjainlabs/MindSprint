import { CommonModule, Location } from '@angular/common';
import { Component, HostListener, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './services/auth.service';
import { LanguageService } from './services/language.service';
import { RewardsCelebrationsComponent } from './rewards/rewards-celebrations.component';
import { ServerWakeService } from './services/server-wake.service';
import { InstallService } from './services/install.service';
import { AppleInstallStepsComponent } from './shared/components/apple-install-steps.component';

@Component({
  selector: 'app-root',
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive, RewardsCelebrationsComponent, AppleInstallStepsComponent],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  protected readonly title = signal('mindsprint-app');
  protected readonly currentUrl = signal('/');
  protected readonly language = inject(LanguageService);
  protected readonly wake = inject(ServerWakeService);
  /** "Get the app" in the header, while the app isn't installed and this device can install it */
  protected readonly install = inject(InstallService);
  /** The header Menu (How it works, About, Contact, and for parents Report and Rate us) */
  protected readonly helpOpen = signal(false);

  protected toggleHelp(event: Event): void {
    // Not the document listener below, which would close it again straight away
    event.stopPropagation();
    this.helpOpen.update((open) => !open);
  }

  @HostListener('document:click')
  @HostListener('document:keydown.escape')
  protected closeHelp(): void {
    this.helpOpen.set(false);
  }

  /** "Log out" in the Menu: the child in their part of the app, otherwise the signed-in adult */
  protected logoutLabel(): string {
    const child = this.auth.signedInChild();
    if (child && this.homeLink() === '/student/dashboard') return child.name ? `Log out ${child.name}` : 'Log out';
    return this.auth.isParentLoggedIn() ? 'Log out' : '';
  }

  protected async logOut(): Promise<void> {
    if (this.auth.signedInChild() && this.homeLink() === '/student/dashboard') this.auth.logoutStudent();
    else await this.auth.logout();
    this.helpOpen.set(false);
    await this.router.navigate(['/']);
  }

  /**
   * Where the logo goes: your own home. A child in their part of the app (or signed in alone) goes to
   * their dashboard, a signed-in adult to theirs (parent, teacher or shared reports), a visitor to the
   * public home page.
   */
  protected homeLink(): string {
    const child = this.auth.signedInChild();
    const adult = this.auth.isParentLoggedIn();
    const kidArea = /^\/(student|placement|daily|practice|worksheet|tests|math-brain|math-games|abacus|facts|cards|rewards)(\/|$|\?)/.test(this.currentUrl());
    if (child && (kidArea || !adult)) return '/student/dashboard';
    if (adult) return this.auth.adultHome();
    return '/';
  }
  /** Says what a tap does, in the language the reader can read now */
  protected languageTip(): string {
    return this.language.current === 'hi' ? 'Switch to English' : 'हिन्दी में देखें · View in Hindi (Google Translate)';
  }

  constructor(
    private auth: AuthService,
    private router: Router,
    private location: Location,
  ) {
    this.currentUrl.set(this.router.url || '/');
    this.language.init();

    this.router.events.subscribe((event) => {
      if (event instanceof NavigationEnd) {
        this.currentUrl.set(event.urlAfterRedirects || '/');
      }
    });

    console.log('[App] App component initialized');
    let hadUser = false;
    this.auth.onAuthStateChanged((user) => {
      console.log('[App] onAuthStateChanged callback -', user ? 'signed in' : 'no user');
      if (!user) {
        // Signed out here or in another tab (Firebase tells every tab): leave the adult pages
        if (hadUser && /^\/(parent|teacher|shared|admin|feedback)(\/|$|\?)/.test(this.router.url)) {
          void this.router.navigate(['/auth/parent-login']);
        }
        hadUser = false;
        return;
      }
      hadUser = true;

      const current = this.router.url;
      console.log('[App] Current URL:', current);

      // Only redirect if user is explicitly on parent-login routes.
      // Do not force redirect from home page so student flows can use '/'.
      if (current === '/login/parent' || current === '/parent-login' || current === '/auth/parent-login') {
        console.log('[App] User on parent login page, redirecting to parent/dashboard');
        this.router.navigate(['/parent/dashboard']);
      }
    });
  }

  /** A child logged out in another tab: this tab can no longer load their work, so go home */
  @HostListener('window:storage', ['$event'])
  protected onStorage(event: StorageEvent): void {
    if (event.key !== 'studentSession' || event.newValue) return;
    const path = this.router.url.split('?')[0];
    const childPage = /^\/(student|placement|practice|worksheet|tests|daily|rewards|math-brain|math-games|facts|cards|abacus|diagnostic|onboarding)(\/|$)/.test(path);
    // A parent viewing a child (?studentId=…) keeps their own sign-in, so stays
    if (childPage && !this.auth.isParentLoggedIn()) void this.router.navigate(['/']);
  }

  /**
   * "Report a problem" in the header: for a signed-in parent, and not while a child is answering
   * questions (no distractions, and children do not send us free text)
   */
  protected showReport(): boolean {
    return this.auth.isParentLoggedIn() && !this.englishOnly() && !this.currentUrl().startsWith('/feedback');
  }

  /** Where the report was opened from, so the page can say it and offer the way back */
  protected reportFrom(): string {
    return this.currentUrl().slice(0, 200);
  }

  protected showNav(): boolean {
    // The analyst shell has its own header and Exit; Back/Home would lead out of the read-only view.
    return !/^\/analyst(\/|$|\?)/.test(this.currentUrl());
  }

  /** The home page has no Back or Home, just the How it works, About and Contact buttons */
  protected onHome(): boolean {
    return this.currentUrl() === '/' || this.currentUrl().startsWith('/?');
  }

  /**
   * Pages where a child answers questions: kept in English when the app is shown in Hindi, because
   * answers are checked in English and translated maths can change what a question asks.
   */
  protected englishOnly(): boolean {
    const path = this.currentUrl().split('?')[0];
    return /^\/(placement|diagnostic|practice\/worksheet|worksheet|daily\/play|math-brain|math-games|abacus|facts|cards)(\/|$)/.test(path)
      || /^\/tests\/(.+\/take|surprise|topic\/)/.test(path);
  }

  protected goBack(): void {
    this.location.back();
  }

}
