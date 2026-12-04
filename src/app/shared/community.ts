/**
 * The MindSprint-Math WhatsApp community, shown on the home page. Paste the community's invite link
 * here (WhatsApp → the community → Invite members → Copy link, like https://chat.whatsapp.com/…).
 * If it is emptied (or the link is reset in WhatsApp and not updated here), the home page leaves the
 * invitation out.
 */
export const WHATSAPP_COMMUNITY_URL = 'https://chat.whatsapp.com/LvTwdFbq9pQ7GjjG6BimCR';

/** Only WhatsApp's own invite links, so a typo can't send families somewhere else */
export const isWhatsAppInvite = (url: string): boolean => /^https:\/\/(chat\.whatsapp\.com|whatsapp\.com\/channel)\/[A-Za-z0-9_-]+\/?$/.test(url.trim());
