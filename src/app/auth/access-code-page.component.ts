import { Component, OnInit, inject } from '@angular/core';
import { skillCheckFirst } from '../shared/utils/school-grade';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { SESSION_EXPIRED_QUERY } from '../services/student-access.interceptor';
import { AuthService } from '../services/auth.service';
import { PlacementService } from '../services/placement.service';
import { ANALYST_CODE_LENGTH } from '../analyst/analyst-code';

/** Students log in with 6 characters; an 8-character code is one a parent shared with an analyst. */
const STUDENT_CODE_LENGTH = 6;
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-access-code-page',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './access-code-page.component.html',
  styleUrls: ['./access-code-page.component.css'],
})
export class AccessCodePageComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly placement = inject(PlacementService);

  code = '';
  errorMessage = '';
  /** Sent back here because the login needs renewing (?expired=1) */
  private readonly params = inject(ActivatedRoute).snapshot.queryParamMap;
  readonly sessionExpired = this.params.has(SESSION_EXPIRED_QUERY);
  isValid = false;

  /**
   * A parent can send their child a sign-in link with the code in it (?code=K7P2QX): the code is filled
   * in and the child goes straight in. A link with a wrong code just leaves it in the box to fix.
   */
  ngOnInit(): void {
    const fromLink = (this.params.get('code') ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, ANALYST_CODE_LENGTH);
    if (!fromLink) return;
    this.code = fromLink;
    this.isValid = this.code.length === STUDENT_CODE_LENGTH || this.isAnalystCode;
    if (this.isValid) void this.submitCode();
  }

  /**
   * Reads the box itself: with ngModel the (input) handler ran before the model updated, so it
   * cleaned up and checked the previous text and Continue stayed disabled after the 6th character.
   */
  onCodeChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    // Student codes are 6 letters and numbers (K7P2QX); analyst codes are 8 (WDTS7QEK).
    this.code = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, ANALYST_CODE_LENGTH);
    if (input.value !== this.code) input.value = this.code;
    this.isValid = this.code.length === STUDENT_CODE_LENGTH || this.isAnalystCode;
    this.errorMessage = '';
  }

  get isAnalystCode(): boolean {
    return this.code.length === ANALYST_CODE_LENGTH;
  }

  async submitCode(): Promise<void> {
    if (!this.isValid) return;
    if (this.isAnalystCode) {
      // The analyst page checks the code as soon as it opens with ?code=.
      this.router.navigate(['/auth/analyst'], { queryParams: { code: this.code } });
      return;
    }

    try {
      const student = await this.auth.loginStudentWithCode(this.code);
      // First time in: find their level before the home page (they can skip it there)
      const placement = await this.placement.get(student.id).catch(() => null);
      // LKG has nothing below it to place into, so those children start practising
      this.router.navigate([placement?.status === 'not-started' && skillCheckFirst(student.grade) ? '/placement' : '/student/dashboard']);
    } catch (err: any) {
      this.errorMessage = err?.message ?? 'Invalid access code.';
    }
  }
}
