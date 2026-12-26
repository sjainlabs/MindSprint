/**
 * The parent's agreement to keep a child's data, asked when a child is added. The server saves who agreed, when,
 * and this version. Change the wording in the Add child form only together with this version (and the server's
 * CONSENT_VERSION), so every record points to the exact words the parent saw.
 */
export const CONSENT_VERSION = '2026-12-25';

export interface ConsentAnswer {
  agreed: true;
  version: string;
}

export const consentAnswer = (): ConsentAnswer => ({ agreed: true, version: CONSENT_VERSION });
