export interface InteractivePageMeta {
  label: string;
  description: string;
  manageTo?: string;
  manageLabel?: string;
}

export const INTERACTIVE_PAGES: Record<string, InteractivePageMeta> = {
  about: {
    label: 'Who We Are',
    description:
      'Rendered with the custom bilingual Who We Are page (history, mission, and community overview).',
  },
  councildir: {
    label: 'Council Directory',
    description:
      'Rendered with interactive Council Directory / Council term cards — add, edit, reorder, or delete Council Cards directly below.',
  },
  members: {
    label: 'Join Us',
    description:
      'Rendered with the interactive bilingual Membership Registration form & e-transfer instructions.',
    manageTo: '/admin/registrations',
    manageLabel: 'View Member Registrations',
  },
  partners: {
    label: 'Partners',
    description:
      'Rendered with the custom interactive Partners & Community Collaboration showcase.',
  },
  support: {
    label: 'Support Us',
    description:
      'Rendered with the custom bilingual Support & E-Transfer guide (uses the Finance Email configured in Site Settings).',
  },
  internalarchive: {
    label: 'Internal Archive',
    description:
      'Rendered with the restricted Internal Archive (Council Portal), inline document previewer, and Google Drive backup.',
    manageTo: '/admin/council-access',
    manageLabel: 'Manage Council Access & Drive',
  },
};

export function getInteractivePageMeta(slug: string): InteractivePageMeta | null {
  return INTERACTIVE_PAGES[slug.trim().toLowerCase()] || null;
}
