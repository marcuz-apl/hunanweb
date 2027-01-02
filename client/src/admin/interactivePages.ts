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
    label: 'Serving Committee',
    description:
      'Rendered with interactive Serving Committee term cards — add, edit, reorder, or delete Committee Cards directly below.',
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
    label: 'Council Portal',
    description:
      'Rendered with the restricted Council Portal, inline document previewer, and configurable cards below.',
  },
};

export function getInteractivePageMeta(slug: string): InteractivePageMeta | null {
  return INTERACTIVE_PAGES[slug.trim().toLowerCase()] || null;
}
