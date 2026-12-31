export interface SiteEmails {
  contactEmail: string;
  financeEmail: string;
}

export const DEFAULT_CONTACT_EMAIL = 'info@example.org';
export const DEFAULT_FINANCE_EMAIL = 'finance@example.org';

export function getSiteEmails(settings?: Record<string, string> | null): SiteEmails {
  return {
    contactEmail: (settings?.contact_email || '').trim() || DEFAULT_CONTACT_EMAIL,
    financeEmail: (settings?.finance_email || '').trim() || DEFAULT_FINANCE_EMAIL,
  };
}

export function applySiteEmails(text: string, emails?: SiteEmails): string {
  if (!text || !emails) return text;
  return text
    .replace(/info@(?:hunan\.ca|example\.org)/gi, emails.contactEmail)
    .replace(/finance@(?:hunan\.ca|example\.org)/gi, emails.financeEmail);
}
