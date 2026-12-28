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
  orgchart: {
    label: 'Council',
    description:
      'Rendered with interactive Council Committee term cards driven live from Admin → Council Cards.',
    manageTo: '/admin/council',
    manageLabel: 'Manage Council Cards',
  },
  members: {
    label: 'Join Us',
    description:
      'Rendered with the interactive bilingual Membership Registration form & e-transfer instructions.',
    manageTo: '/admin/registrations',
    manageLabel: 'View Member Registrations',
  },
  partnership: {
    label: 'Partners',
    description:
      'Rendered with the custom interactive Partners & Community Collaboration showcase.',
  },
  support: {
    label: 'Support Us',
    description:
      'Rendered with the custom bilingual Support & E-Transfer guide (finance@hunan.ca).',
  },
  council: {
    label: 'Council Portal',
    description:
      'Rendered with the protected Council Committee Portal, inline document previewer, and Google Drive backup.',
    manageTo: '/admin/council-access',
    manageLabel: 'Manage Council Access & Drive',
  },
};

export function getInteractivePageMeta(slug: string): InteractivePageMeta | null {
  return INTERACTIVE_PAGES[slug.trim().toLowerCase()] || null;
}
