import { isWhatsAppInvite } from './community';

describe('WhatsApp community link', () => {
  it('accepts only WhatsApp invite links', () => {
    expect(isWhatsAppInvite('https://chat.whatsapp.com/AbC123xyz')).toBe(true);
    expect(isWhatsAppInvite('https://whatsapp.com/channel/0029Va')).toBe(true);
    expect(isWhatsAppInvite('')).toBe(false);
    expect(isWhatsAppInvite('http://chat.whatsapp.com/AbC123')).toBe(false);
    expect(isWhatsAppInvite('https://chat.whatsapp.com.evil.example/AbC')).toBe(false);
  });
});
