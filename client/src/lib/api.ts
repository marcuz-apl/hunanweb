export interface Taxonomy {
  id: number;
  name: string;
  slug: string;
  description?: string;
  post_count?: number;
}

export interface PostSummary {
  id: number;
  type: 'post' | 'page';
  slug: string;
  title: string;
  excerpt: string;
  status: 'published' | 'draft' | 'archived';
  featured_image: string;
  cover_image: string;
  author_name: string;
  published_at: string;
  updated_at: string;
  original_url: string;
  is_featured: boolean;
  reading_minutes: number;
  sort_order?: number;
  categories: Taxonomy[];
  tags: Taxonomy[];
}

export interface PostDetail extends PostSummary {
  content_html: string;
  page_config?: Record<string, unknown> | null;
}

export interface CommentItem {
  id: number;
  post_id?: number;
  post_title?: string;
  post_slug?: string;
  author_name: string;
  content_html: string;
  status?: 'approved' | 'pending' | 'spam';
  created_at: string;
}

export interface MediaItem {
  id: number;
  file_path: string;
  filename: string;
  mime_type: string;
  media_kind: 'image' | 'video' | 'document';
  size_bytes: number;
  poster_path: string;
  title: string;
  alt_text: string;
  post_id: number | null;
  uploaded_by?: number | null;
  uploaded_by_username?: string;
  uploaded_at: string;
  post_title?: string | null;
  post_slug?: string | null;
  post_date?: string | null;
}

export interface SiteData {
  version?: string;
  settings: Record<string, string>;
  pages: Array<{ id: number; slug: string; title: string; published_at: string }>;
  categories: Taxonomy[];
  tags: Taxonomy[];
  years: Array<{ year: string; post_count: number }>;
  stats: { posts: number; pages: number; images: number; videos: number };
}

export interface HeroSlide {
  src: string;
  captionEn: string;
  captionZh: string;
  position: 'object-center' | 'object-top' | 'object-bottom';
}

export interface HomeData {
  featured: PostSummary | null;
  recent: PostSummary[];
  events: PostSummary[];
  training: PostSummary[];
  videos: MediaItem[];
  years: Array<{ year: string; post_count: number }>;
  heroSlides?: HeroSlide[];
  heroSlidesMode?: 'random' | 'manual';
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface AuthUser {
  id: number;
  username: string;
  display_name: string;
  role: string;
  mfa_enabled?: boolean;
  mfa_required?: boolean;
}

export interface AdminAccountSecurity {
  id: number;
  username: string;
  display_name: string;
  role: string;
  mfa_enabled: boolean;
  mfa_required: boolean;
  mfa_enabled_at: string;
  recovery_codes_remaining: number;
  active_sessions: number;
  created_at: string;
}

export type LoginResponse =
  | { user: AuthUser; mfaRequired?: false }
  | { mfaRequired: true; challengeToken: string; username: string; display_name: string };

export interface CouncilRoleEntry {
  role: string;
  members: string;
}

export interface CouncilTerm {
  id: number;
  title: string;
  period: string;
  note: string;
  roles: CouncilRoleEntry[];
  is_current: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface MemberRegistration {
  id: number;
  membership_id: string;
  name: string;
  email: string;
  phone: string;
  wechat_id: string;
  whatsapp_id: string;
  hometown: string;
  address: string;
  payment_method: string;
  payment_status: 'pending' | 'paid' | 'volunteer';
  member_status: 'registered' | 'pending' | 'observer';
  tier?: number;
  notes: string;
  registered_at: string;
  updated_at?: string;
}

export interface PublicMemberProfile {
  id: number;
  membership_id: string;
  name: string;
  email: string;
  phone: string;
  wechat_id: string;
  whatsapp_id: string;
  hometown: string;
  member_status: string;
  payment_status: string;
  registered_at: string;
}

export interface RollingBackupFile {
  filename: string;
  size_bytes: number;
  created_at: string;
}

export interface MemberUpdateLinkResult {
  url: string;
  expires_at: string;
  wechat_text: string;
  whatsapp_url: string;
  emailed: boolean;
  email_error?: string;
}

export interface GuestRecord {
  id: number;
  name: string;
  email: string;
  phone: string;
  wechat_id: string;
  whatsapp_id: string;
  events_attended: number;
  last_event_title: string;
  last_seen_at: string;
  created_at: string;
}

export type AnnouncementCategory = string;
export type AnnouncementCategoryColor = 'crimson' | 'indigo' | 'amber' | 'emerald' | 'sky' | 'violet' | 'stone';
export type AnnouncementAudience = 'public' | 'council';

export interface AnnouncementCategoryItem {
  id: number;
  slug: string;
  label_en: string;
  label_zh: string;
  color: AnnouncementCategoryColor;
  has_venue: boolean;
  is_system: boolean;
  sort_order: number;
  created_at: string;
}

export interface Announcement {
  id: number;
  category: AnnouncementCategory;
  category_label_en?: string;
  category_label_zh?: string;
  category_color?: AnnouncementCategoryColor;
  category_has_venue?: boolean;
  audience: AnnouncementAudience;
  title: string;
  title_zh: string;
  body: string;
  body_zh: string;
  event_date: string;
  venue?: string;
  venue_address?: string;
  link_url: string;
  link_label: string;
  link_label_zh: string;
  is_banner: boolean;
  is_active: boolean;
  rsvp_enabled?: boolean;
  rsvp_capacity?: number;
  ticket_price_cents?: number;
  ticket_currency?: string;
  rsvp_count?: number;
  rsvp_guests?: number;
  starts_at: string;
  expires_at: string;
  created_at: string;
  updated_at: string;
}

export interface EventRsvpItem {
  id: number;
  announcement_id: number;
  name: string;
  guests: number;
  email: string;
  wechat_id: string;
  whatsapp_id: string;
  phone: string;
  note: string;
  status: 'attending' | 'cancelled';
  checked_in?: boolean;
  checked_in_at?: string;
  created_at: string;
}

export interface PollOptionItem {
  id: number;
  label: string;
  label_zh: string;
  sort_order: number;
  votes: number | null;
  percent: number | null;
}

export interface PollOtherResponse {
  text: string;
  count: number;
  voters?: Array<{ email: string; name: string }>;
}

export interface PollItem {
  id: number;
  audience: AnnouncementAudience;
  title: string;
  title_zh: string;
  description: string;
  description_zh: string;
  allow_multiple: boolean;
  allow_other: boolean;
  show_results_live: boolean;
  anonymous_council: boolean;
  is_active: boolean;
  is_closed: boolean;
  manually_closed: boolean;
  expires_at: string;
  linked_post_id: number | null;
  linked_post_slug: string;
  created_at: string;
  updated_at: string;
  totalVoters: number;
  totalSelections: number;
  resultsVisible: boolean;
  hasVoted: boolean;
  votedOptionIds: number[];
  votedOtherText?: string | null;
  otherVotes?: number | null;
  otherPercent?: number | null;
  otherResponses?: PollOtherResponse[];
  ballotsSent: number;
  ballotsUsed: number;
  ballotInfo?: { email: string; member_name: string; used: boolean } | null;
  options: PollOptionItem[];
}

export interface CouncilBallotStatus {
  id: number;
  member_id?: number;
  membership_id?: string;
  email: string;
  member_name: string;
  wechat_id?: string;
  whatsapp_id?: string;
  hasVoted: boolean;
  ballotSentAt: string;
}

export interface VisitorTopLocation {
  country: string;
  country_code: string;
  region: string;
  visits: number;
  percent: number;
}

export interface ContactMessage {
  id: number;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'unread' | 'read' | 'resolved';
  created_at: string;
}

export type MailProvider = 'none' | 'resend' | 'gmail';

export interface MailBackupSettings {
  provider: MailProvider;
  mailTo: string;
  mailFrom: string;
  hasResendKey: boolean;
  resendKeySource: 'admin' | 'env' | 'none';
  gmailUser: string;
  hasGmailPassword: boolean;
  gmailPasswordSource: 'admin' | 'env' | 'none';
}

export interface CouncilAccessEmail {
  id: number;
  email: string;
  member_name: string;
  is_active: boolean;
  last_access_at: string;
  created_at: string;
}

export interface CouncilPortalStatus {
  authorized: boolean;
  isAdmin: boolean;
  email: string | null;
  requirePasscode: boolean;
}

export type CouncilDocsSource = 'local' | 'drive' | 'both';

export interface CouncilDriveNode {
  name: string;
  relPath: string;
  kind: 'folder' | 'file';
  url?: string;
  ext?: string;
  size_bytes?: number;
  children?: CouncilDriveNode[];
}

export interface CouncilPreviewSheet {
  name: string;
  rows: string[][];
  totalRows: number;
  truncated: boolean;
}

export type CouncilDocPreview = {
  relPath: string;
  filename: string;
  ext: string;
  size_bytes: number;
  downloadUrl: string;
} & (
  | { kind: 'pdf'; xfaWarning?: boolean }
  | { kind: 'image' }
  | { kind: 'video' }
  | { kind: 'docx'; html: string }
  | { kind: 'sheet'; sheets: CouncilPreviewSheet[] }
  | { kind: 'text'; text: string; truncated: boolean }
  | { kind: 'unsupported'; reason?: string }
);

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(init?.headers || {}),
    },
  });
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const body = (await res.json()) as { error?: string };
      if (body.error) msg = body.error;
    } catch {
      // ignore non-json
    }
    if (res.status === 401 && url.startsWith('/api/admin/')) {
      window.dispatchEvent(new CustomEvent('portal:session-expired'));
      msg = 'Your admin session expired. Please sign in again and retry.';
    }
    throw new Error(msg);
  }
  return (await res.json()) as T;
}

export const api = {
  // Public
  getSite: () => request<SiteData>('/api/public/site'),
  getHome: () => request<HomeData>('/api/public/home'),
  getPosts: (params: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '') qs.set(k, String(v));
    }
    return request<Paginated<PostSummary>>(`/api/public/posts?${qs.toString()}`);
  },
  getPost: (id: number | string) =>
    request<{
      post: PostDetail;
      comments: CommentItem[];
      prev: { id: number; slug: string; title: string; published_at: string; cover_image: string } | null;
      next: { id: number; slug: string; title: string; published_at: string; cover_image: string } | null;
    }>(`/api/public/posts/${id}`),
  getPage: (slug: string) =>
    request<{
      page: PostDetail & { locked?: boolean };
      pages: Array<{ id: number; slug: string; title: string }>;
      councilAccess?: CouncilPortalStatus;
    }>(`/api/public/pages/${encodeURIComponent(slug)}`),
  getCouncilTerms: () => request<{ items: CouncilTerm[] }>('/api/public/council-terms'),
  getPublicAnnouncements: () =>
    request<{ items: Announcement[]; categories?: AnnouncementCategoryItem[]; councilAuthorized: boolean }>(
      '/api/public/events-notices'
    ),
  submitRegistration: (payload: Record<string, string>) =>
    request<{ ok: boolean; id: number; registered_at: string }>('/api/public/registrations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  verifySelfMember: (payload: {
    name?: string;
    email?: string;
    phone?: string;
    wechat_id?: string;
    whatsapp_id?: string;
    website?: string;
  }) =>
    request<{ token: string; expires_at: string; member: PublicMemberProfile }>(
      '/api/public/registrations/verify-self',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  getSelfUpdateProfile: (token: string) =>
    request<{ expires_at: string; member: PublicMemberProfile }>(
      `/api/public/registrations/self-update?token=${encodeURIComponent(token)}`
    ),
  saveSelfUpdateProfile: (payload: {
    token: string;
    name: string;
    email: string;
    phone: string;
    wechat_id: string;
    whatsapp_id: string;
    hometown: string;
  }) =>
    request<{ ok: boolean; member: PublicMemberProfile }>('/api/public/registrations/self-update', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  submitContactMessage: (payload: {
    name: string;
    email: string;
    subject?: string;
    message: string;
    website?: string;
  }) =>
    request<{ ok: boolean; id: number; created_at: string }>('/api/public/contact', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getCouncilPortalStatus: () => request<CouncilPortalStatus>('/api/public/council-portal/status'),
  unlockCouncilPortal: (email: string, passcode?: string) =>
    request<{ authorized: boolean; email: string; member_name: string }>('/api/public/council-portal/unlock', {
      method: 'POST',
      body: JSON.stringify({ email, passcode }),
    }),
  lockCouncilPortal: () =>
    request<{ ok: boolean }>('/api/public/council-portal/lock', { method: 'POST' }),
  getCouncilPortalFiles: () =>
    request<{
      items: CouncilDriveNode[];
      docsSource: CouncilDocsSource;
      driveUrl: string;
      driveAccount: string;
    }>('/api/public/council-portal/files'),
  getCouncilDocPreview: (relPath: string) =>
    request<CouncilDocPreview>(`/api/public/council-portal/preview?path=${encodeURIComponent(relPath)}`),
  getGallery: (params: {
    kind: 'video' | 'image';
    year?: string;
    scope?: 'all' | 'quoted' | 'unquoted';
    page?: number;
    limit?: number;
  }) => {
    const qs = new URLSearchParams({ kind: params.kind });
    if (params.year) qs.set('year', params.year);
    if (params.scope && params.scope !== 'all') qs.set('scope', params.scope);
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    return request<Paginated<MediaItem> & { years?: string[] }>(`/api/public/gallery?${qs.toString()}`);
  },
  search: (q: string) =>
    request<{
      posts: Array<{ id: number; slug: string; title: string; excerpt: string; published_at: string; cover_image: string }>;
      pages: Array<{ id: number; slug: string; title: string; excerpt: string }>;
      videos: Array<{ id: number; title: string; file_path: string; poster_path: string; post_id: number | null; post_title?: string; post_slug?: string }>;
    }>(`/api/public/search?q=${encodeURIComponent(q)}`),

  // Auth & Security
  me: () => request<{ user: AuthUser }>('/api/auth/me'),
  login: (username: string, password: string) =>
    request<LoginResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  verifyMfaLogin: (challengeToken: string, code: string) =>
    request<{ user: AuthUser; usedRecoveryCode?: boolean; remainingRecoveryCodes?: number }>(
      '/api/auth/mfa/verify-login',
      {
        method: 'POST',
        body: JSON.stringify({ challengeToken, code }),
      }
    ),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ ok: boolean }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
  getSecurityOverview: () =>
    request<{ currentUser: AuthUser; canManageOtherAdmins: boolean; accounts: AdminAccountSecurity[] }>(
      '/api/auth/security'
    ),
  setupMfa: () =>
    request<{ secret: string; otpauthUri: string; qrSvg: string }>('/api/auth/mfa/setup', {
      method: 'POST',
    }),
  enableMfa: (code: string) =>
    request<{ ok: boolean; recoveryCodes: string[]; mfa_enabled_at: string }>('/api/auth/mfa/enable', {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),
  disableMfa: (currentPassword: string, code?: string) =>
    request<{ ok: boolean }>('/api/auth/mfa/disable', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, ...(code ? { code } : {}) }),
    }),
  regenerateRecoveryCodes: (currentPassword: string) =>
    request<{ ok: boolean; recoveryCodes: string[] }>('/api/auth/mfa/recovery-codes', {
      method: 'POST',
      body: JSON.stringify({ currentPassword }),
    }),
  revokeOtherSessions: () =>
    request<{ ok: boolean; revoked: number }>('/api/auth/security/revoke-other-sessions', {
      method: 'POST',
    }),
  resetAdminUserPassword: (userId: number, currentPassword: string, newPassword: string) =>
    request<{ ok: boolean; username: string }>(`/api/auth/security/users/${userId}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
  resetAdminUserMfa: (userId: number, currentPassword: string) =>
    request<{ ok: boolean; username: string }>(`/api/auth/security/users/${userId}/reset-mfa`, {
      method: 'POST',
      body: JSON.stringify({ currentPassword }),
    }),
  setAdminUserMfaPolicy: (userId: number, required: boolean) =>
    request<{ ok: boolean; username: string; mfa_required: boolean }>(
      `/api/auth/security/users/${userId}/mfa-policy`,
      {
        method: 'POST',
        body: JSON.stringify({ required }),
      }
    ),
  createAdminUser: (payload: {
    username: string;
    display_name: string;
    password: string;
    role?: 'admin' | 'editor' | 'eventmgr';
    mfa_required?: boolean;
    currentPassword: string;
  }) =>
    request<{ account: AdminAccountSecurity }>('/api/auth/security/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteAdminUser: (userId: number, currentPassword: string) =>
    request<{ ok: boolean; username: string }>(`/api/auth/security/users/${userId}`, {
      method: 'DELETE',
      body: JSON.stringify({ currentPassword }),
    }),

  // Admin
  getAdminStats: () =>
    request<{
      stats: {
        publishedPosts: number;
        draftPosts: number;
        pages: number;
        mediaTotal: number;
        imagesTotal: number;
        videosTotal: number;
        docsTotal: number;
        categoriesTotal: number;
        commentsTotal: number;
        storageBytes: number;
        membersTotal: number;
        membersPaid: number;
        membersPending: number;
        membersExpiring: number;
        visitsTotal: number;
        pageViewsTotal: number;
        uniqueVisitorsTotal: number;
      };
      charts: {
        visitorLocationsByRegion: Array<{ label: string; count: number }>;
        visitorLocationsByCountry: Array<{ label: string; count: number }>;
        visitorTrend: Array<{ date: string; visits: number; pageViews: number }>;
        memberBreakdown: Array<{ label: string; count: number }>;
        postsByYear: Array<{ year: string; count: number }>;
        mediaByKind: Array<{ kind: string; label: string; count: number; bytes: number }>;
      };
      recentPosts: PostSummary[];
    }>('/api/admin/stats'),
  getAdminPosts: (params: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '') qs.set(k, String(v));
    }
    return request<
      Paginated<PostSummary> & {
        statusCounts?: { all: number; published: number; draft: number; archived: number };
        categoryCounts?: Record<string, number>;
      }
    >(`/api/admin/posts?${qs.toString()}`);
  },
  getAdminPost: (id: number | string) => request<{ post: PostDetail }>(`/api/admin/posts/${id}`),
  createAdminPost: (payload: Record<string, unknown>) =>
    request<{ post: PostDetail }>('/api/admin/posts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateAdminPost: (id: number | string, payload: Record<string, unknown>) =>
    request<{ post: PostDetail }>(`/api/admin/posts/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteAdminPost: (id: number | string) =>
    request<{ ok: boolean }>(`/api/admin/posts/${id}`, { method: 'DELETE' }),
  reorderAdminPages: (orderedIds: number[]) =>
    request<{ ok: boolean; orderedIds: number[] }>('/api/admin/posts/reorder', {
      method: 'PUT',
      body: JSON.stringify({ orderedIds }),
    }),

  // Admin Media
  getAdminMedia: (params: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '') qs.set(k, String(v));
    }
    return request<Paginated<MediaItem>>(`/api/admin/media?${qs.toString()}`);
  },
  uploadMedia: (files: FileList | File[]) => {
    const fd = new FormData();
    Array.from(files).forEach((f) => fd.append('files', f));
    return request<{ items: MediaItem[] }>('/api/admin/media/upload', {
      method: 'POST',
      body: fd,
    });
  },
  updateMedia: (id: number, payload: { title?: string; alt_text?: string }) =>
    request<{ item: MediaItem }>(`/api/admin/media/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteMedia: (id: number) => request<{ ok: boolean }>(`/api/admin/media/${id}`, { method: 'DELETE' }),
  syncMedia: () => request<{ ok: boolean; synced: number }>('/api/admin/media/sync', { method: 'POST' }),

  // Admin Taxonomies & Comments
  getAdminCategories: () => request<{ items: Taxonomy[] }>('/api/admin/categories'),
  createCategory: (payload: { name: string; slug?: string; description?: string }) =>
    request<{ item: Taxonomy }>('/api/admin/categories', { method: 'POST', body: JSON.stringify(payload) }),
  updateCategory: (id: number, payload: { name: string; slug?: string; description?: string }) =>
    request<{ item: Taxonomy }>(`/api/admin/categories/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteCategory: (id: number) => request<{ ok: boolean }>(`/api/admin/categories/${id}`, { method: 'DELETE' }),

  getAdminTags: () => request<{ items: Taxonomy[] }>('/api/admin/tags'),
  createTag: (payload: { name: string; slug?: string }) =>
    request<{ item: Taxonomy }>('/api/admin/tags', { method: 'POST', body: JSON.stringify(payload) }),
  updateTag: (id: number, payload: { name: string; slug?: string }) =>
    request<{ item: Taxonomy }>(`/api/admin/tags/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteTag: (id: number) => request<{ ok: boolean }>(`/api/admin/tags/${id}`, { method: 'DELETE' }),

  getAdminComments: () => request<{ items: CommentItem[] }>('/api/admin/comments'),
  updateCommentStatus: (id: number, status: 'approved' | 'pending' | 'spam') =>
    request<{ item: CommentItem }>(`/api/admin/comments/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  deleteComment: (id: number) => request<{ ok: boolean }>(`/api/admin/comments/${id}`, { method: 'DELETE' }),

  // Admin Settings
  getAdminSettings: () => request<{ settings: Record<string, string> }>('/api/admin/settings'),
  updateAdminSettings: (settings: Record<string, string>) =>
    request<{ settings: Record<string, string> }>('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify({ settings }),
    }),
  translateAdminTexts: (targetLang: string, texts: Record<string, string>) =>
    request<{ translations: Record<string, string>; provider: string }>('/api/admin/translate', {
      method: 'POST',
      body: JSON.stringify({ targetLang, texts }),
    }),
  getAdminRollingBackups: () =>
    request<{ frequency: string; backups: RollingBackupFile[] }>('/api/admin/backup/list'),
  setAdminBackupFrequency: (frequency: string) =>
    request<{ frequency: string; backups: RollingBackupFile[] }>('/api/admin/backup/frequency', {
      method: 'PUT',
      body: JSON.stringify({ frequency }),
    }),
  runAdminRollingBackup: () =>
    request<{ created: boolean; filename: string; backups: RollingBackupFile[] }>('/api/admin/backup/run', {
      method: 'POST',
    }),
  deleteAdminRollingBackup: (filename: string) =>
    request<{ ok: boolean; backups: RollingBackupFile[] }>(`/api/admin/backup/${encodeURIComponent(filename)}`, {
      method: 'DELETE',
    }),

  // Admin Council Terms
  getAdminCouncilTerms: () => request<{ items: CouncilTerm[] }>('/api/admin/council-terms'),
  createCouncilTerm: (payload: {
    title: string;
    period: string;
    note?: string;
    is_current?: boolean;
    sort_order?: number;
    roles: CouncilRoleEntry[];
  }) =>
    request<{ item: CouncilTerm }>('/api/admin/council-terms', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateCouncilTerm: (
    id: number,
    payload: Partial<{
      title: string;
      period: string;
      note: string;
      is_current: boolean;
      sort_order: number;
      roles: CouncilRoleEntry[];
    }>
  ) =>
    request<{ item: CouncilTerm }>(`/api/admin/council-terms/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteCouncilTerm: (id: number) =>
    request<{ ok: boolean }>(`/api/admin/council-terms/${id}`, { method: 'DELETE' }),

  // Admin Association Member Registrations
  getAdminRegistrations: (params?: {
    q?: string;
    member_status?: string;
    fee?: string;
    status?: string;
    missing?: string;
    tier?: string;
    reg_year?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params?.q) qs.set('q', params.q);
    if (params?.member_status) qs.set('member_status', params.member_status);
    if (params?.fee) qs.set('fee', params.fee);
    if (params?.status) qs.set('status', params.status);
    if (params?.missing) qs.set('missing', params.missing);
    if (params?.tier) qs.set('tier', params.tier);
    if (params?.reg_year) qs.set('reg_year', params.reg_year);
    return request<{
      items: MemberRegistration[];
      total: number;
      statusCounts?: { all: number; registered: number; pending: number; observer: number };
      incompleteCount?: number;
      regYears?: string[];
    }>(`/api/admin/registrations?${qs.toString()}`);
  },
  createAdminRegistration: (payload: {
    membership_id?: string;
    name: string;
    email?: string;
    phone?: string;
    wechat_id?: string;
    whatsapp_id?: string;
    hometown?: string;
    payment_method?: string;
    payment_status?: 'pending' | 'paid' | 'volunteer';
    member_status?: 'registered' | 'pending' | 'observer';
    notes?: string;
  }) =>
    request<{ item: MemberRegistration }>('/api/admin/registrations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateRegistration: (
    id: number,
    payload: Partial<{
      membership_id: string;
      name: string;
      email: string;
      phone: string;
      wechat_id: string;
      whatsapp_id: string;
      hometown: string;
      payment_method: string;
      payment_status: 'pending' | 'paid' | 'volunteer';
      member_status: 'registered' | 'pending' | 'observer';
      notes: string;
    }>
  ) =>
    request<{ item: MemberRegistration }>(`/api/admin/registrations/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteRegistration: (id: number) =>
    request<{ ok: boolean }>(`/api/admin/registrations/${id}`, { method: 'DELETE' }),
  mergeRegistrations: (
    keepId: number,
    mergeFromId: number,
    overrides?: Partial<{
      name: string;
      email: string;
      phone: string;
      wechat_id: string;
      whatsapp_id: string;
      hometown: string;
      address: string;
      payment_method: string;
      payment_status: 'pending' | 'paid' | 'volunteer';
      member_status: 'registered' | 'pending' | 'observer';
      notes: string;
    }>
  ) =>
    request<{ ok: boolean; item: MemberRegistration; mergedFrom: { id: number; membership_id: string } }>(
      '/api/admin/registrations/merge',
      {
        method: 'POST',
        body: JSON.stringify({ keepId, mergeFromId, overrides }),
      }
    ),
  createRegistrationUpdateLink: (id: number, payload?: { send_email?: boolean }) =>
    request<MemberUpdateLinkResult>(`/api/admin/registrations/${id}/update-link`, {
      method: 'POST',
      body: JSON.stringify(payload || {}),
    }),
  batchSendRegistrationUpdateLinks: (payload: {
    member_status?: string;
    fee?: string;
    tier?: string;
    reg_year?: string;
    q?: string;
    missing?: string;
    custom_note?: string;
  }) =>
    request<{
      totalMatched: number;
      sent: number;
      failed: number;
      skippedNoEmail: number;
      errors: string[];
    }>('/api/admin/registrations/batch-update-links', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getAdminGuests: (q?: string) => {
    const suffix = q ? `?q=${encodeURIComponent(q)}` : '';
    return request<{ items: GuestRecord[]; total: number }>(`/api/admin/guests${suffix}`);
  },
  promoteGuestToMember: (id: number) =>
    request<{ member: MemberRegistration }>(`/api/admin/guests/${id}/promote`, {
      method: 'POST',
    }),
  deleteAdminGuest: (id: number) =>
    request<{ ok: boolean }>(`/api/admin/guests/${id}`, { method: 'DELETE' }),

  // Admin Council Portal Access
  getAdminCouncilAccess: () =>
    request<{
      items: CouncilAccessEmail[];
      requirePasscode: boolean;
      hasPasscode: boolean;
      docsSource: CouncilDocsSource;
      driveUrl: string;
      driveAccount: string;
      localFileCount: number;
    }>('/api/admin/council-access'),
  addCouncilAccessEmail: (payload: { email: string; member_name?: string }) =>
    request<{ item: CouncilAccessEmail }>('/api/admin/council-access', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateCouncilAccessEmail: (id: number, payload: { member_name?: string; is_active?: boolean }) =>
    request<{ item: CouncilAccessEmail }>(`/api/admin/council-access/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteCouncilAccessEmail: (id: number) =>
    request<{ ok: boolean }>(`/api/admin/council-access/${id}`, { method: 'DELETE' }),
  updateCouncilAccessSettings: (payload: { requirePasscode: boolean; passcode?: string }) =>
    request<{ requirePasscode: boolean; hasPasscode: boolean }>('/api/admin/council-access/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  updateCouncilDocsSettings: (payload: {
    docsSource: CouncilDocsSource;
    driveUrl: string;
    driveAccount: string;
  }) =>
    request<{ docsSource: CouncilDocsSource; driveUrl: string; driveAccount: string }>(
      '/api/admin/council-access/docs-settings',
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    ),

  // Admin Contact Messages
  getAdminMessages: (params?: { q?: string; status?: string }) => {
    const qs = new URLSearchParams();
    if (params?.q) qs.set('q', params.q);
    if (params?.status) qs.set('status', params.status);
    return request<{ items: ContactMessage[]; total: number; unreadCount: number }>(
      `/api/admin/messages?${qs.toString()}`
    );
  },
  updateAdminMessageStatus: (id: number, status: 'unread' | 'read' | 'resolved') =>
    request<{ item: ContactMessage }>(`/api/admin/messages/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  deleteAdminMessage: (id: number) =>
    request<{ ok: boolean }>(`/api/admin/messages/${id}`, { method: 'DELETE' }),
  getAdminMailSettings: () =>
    request<{ settings: MailBackupSettings }>('/api/admin/messages/mail-settings'),
  updateAdminMailSettings: (payload: {
    provider?: MailProvider;
    mailTo?: string;
    mailFrom?: string;
    resendApiKey?: string;
    clearResendKey?: boolean;
    gmailUser?: string;
    gmailAppPassword?: string;
    clearGmailPassword?: boolean;
  }) =>
    request<{ settings: MailBackupSettings }>('/api/admin/messages/mail-settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  sendAdminTestMail: () =>
    request<{ ok: boolean; provider: MailProvider; to: string }>('/api/admin/messages/mail-test', {
      method: 'POST',
    }),

  // Admin Events & Notices Categories
  getAdminAnnouncementCategories: () =>
    request<{ items: AnnouncementCategoryItem[] }>('/api/admin/events-notices/categories'),
  createAdminAnnouncementCategory: (payload: {
    label_en: string;
    label_zh?: string;
    color?: AnnouncementCategoryColor;
    has_venue?: boolean;
  }) =>
    request<{ item: AnnouncementCategoryItem }>('/api/admin/events-notices/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteAdminAnnouncementCategory: (id: number) =>
    request<{ ok: boolean }>(`/api/admin/events-notices/categories/${id}`, { method: 'DELETE' }),

  // Admin Events & Notices / Notifier
  getAdminAnnouncements: (params?: { category?: string; audience?: string; q?: string }) => {
    const qs = new URLSearchParams();
    if (params?.category) qs.set('category', params.category);
    if (params?.audience) qs.set('audience', params.audience);
    if (params?.q) qs.set('q', params.q);
    return request<{
      items: Announcement[];
      categories: AnnouncementCategoryItem[];
      total: number;
      counts: { all: number; live: number; banner: number; council: number };
    }>(`/api/admin/events-notices?${qs.toString()}`);
  },
  createAdminAnnouncement: (payload: {
    category: AnnouncementCategory;
    audience: AnnouncementAudience;
    title: string;
    title_zh?: string;
    body?: string;
    body_zh?: string;
    event_date?: string;
    venue?: string;
    venue_address?: string;
    link_url?: string;
    link_label?: string;
    link_label_zh?: string;
    is_banner?: boolean;
    is_active?: boolean;
    rsvp_enabled?: boolean;
    rsvp_capacity?: number;
    starts_at?: string;
    expires_at?: string;
  }) =>
    request<{ item: Announcement }>('/api/admin/events-notices', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateAdminAnnouncement: (
    id: number,
    payload: Partial<{
      category: AnnouncementCategory;
      audience: AnnouncementAudience;
      title: string;
      title_zh: string;
      body: string;
      body_zh: string;
      event_date: string;
      venue: string;
      venue_address: string;
      link_url: string;
      link_label: string;
      link_label_zh: string;
      is_banner: boolean;
      is_active: boolean;
      rsvp_enabled: boolean;
      rsvp_capacity: number;
      starts_at: string;
      expires_at: string;
    }>
  ) =>
    request<{ item: Announcement }>(`/api/admin/events-notices/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteAdminAnnouncement: (id: number) =>
    request<{ ok: boolean }>(`/api/admin/events-notices/${id}`, { method: 'DELETE' }),

  // Public & Admin Event RSVPs
  getPublicEventRsvp: (announcementId: number) =>
    request<{
      event: Announcement;
      expired: boolean;
      attendingCount: number;
      attendingGuests: number;
      spotsRemaining: number | null;
    }>(`/api/public/events-notices/${announcementId}/rsvp`),
  submitPublicEventRsvp: (
    announcementId: number,
    payload: {
      name: string;
      guests: number;
      email?: string;
      wechat_id?: string;
      whatsapp_id?: string;
      phone?: string;
      note?: string;
      website?: string;
    }
  ) =>
    request<{ ok: boolean; id: number; attendingGuests: number; spotsRemaining: number | null }>(
      `/api/public/events-notices/${announcementId}/rsvp`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  submitEventDoorCheckIn: (announcementId: number, payload: { query: string; guests?: number; website?: string }) =>
    request<{
      ok: boolean;
      alreadyCheckedIn: boolean;
      adjusted: boolean;
      previousGuests: number;
      item: { id: number; name: string; guests: number; checked_in: boolean; checked_in_at: string };
    }>(`/api/public/events-notices/${announcementId}/checkin`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getAdminEventRsvps: (announcementId: number) =>
    request<{
      items: EventRsvpItem[];
      summary: {
        totalResponses: number;
        attendingResponses: number;
        attendingGuests: number;
        cancelledCount: number;
        checkedInResponses?: number;
        checkedInGuests?: number;
      };
    }>(`/api/admin/events-notices/${announcementId}/rsvps`),
  updateAdminRsvp: (
    id: number,
    payload: { status?: 'attending' | 'cancelled'; guests?: number; note?: string; checked_in?: boolean }
  ) =>
    request<{ item: EventRsvpItem }>(`/api/admin/rsvps/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteAdminRsvp: (id: number) =>
    request<{ ok: boolean }>(`/api/admin/rsvps/${id}`, { method: 'DELETE' }),

  // Public & Admin Community / Council Polls
  getPublicPolls: () =>
    request<{ items: PollItem[]; councilAuthorized: boolean }>('/api/public/polls'),
  getPublicPoll: (pollId: number, opts?: { ballot?: string; voterToken?: string }) => {
    const qs = new URLSearchParams();
    if (opts?.ballot) qs.set('ballot', opts.ballot);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ poll: PollItem }>(`/api/public/polls/${pollId}${suffix}`, {
      headers: opts?.voterToken ? { 'x-poll-voter': opts.voterToken } : undefined,
    });
  },
  votePublicPoll: (
    pollId: number,
    payload: {
      option_ids: number[];
      other_text?: string;
      ballot?: string;
      voter_token?: string;
      channel?: 'web' | 'email' | 'post';
    }
  ) =>
    request<{ ok: boolean; poll: PollItem }>(`/api/public/polls/${pollId}/vote`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getAdminPolls: (params?: { audience?: string }) => {
    const qs = new URLSearchParams();
    if (params?.audience) qs.set('audience', params.audience);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{
      items: PollItem[];
      mailConfigured: boolean;
      mailProvider: MailProvider;
      councilEmailCount: number;
      memberEmailCount: number;
    }>(`/api/admin/polls${suffix}`);
  },
  createAdminPoll: (payload: {
    audience: AnnouncementAudience;
    title: string;
    title_zh?: string;
    description?: string;
    description_zh?: string;
    allow_multiple?: boolean;
    allow_other?: boolean;
    show_results_live?: boolean;
    anonymous_council?: boolean;
    is_active?: boolean;
    expires_at?: string;
    options: Array<{ label: string; label_zh?: string }>;
  }) =>
    request<{ item: PollItem }>('/api/admin/polls', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateAdminPoll: (
    id: number,
    payload: Partial<{
      audience: AnnouncementAudience;
      title: string;
      title_zh: string;
      description: string;
      description_zh: string;
      allow_multiple: boolean;
      allow_other: boolean;
      show_results_live: boolean;
      anonymous_council: boolean;
      is_active: boolean;
      is_closed: boolean;
      expires_at: string;
      options: Array<{ id?: number; label: string; label_zh?: string }>;
    }>
  ) =>
    request<{ item: PollItem }>(`/api/admin/polls/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteAdminPoll: (id: number) =>
    request<{ ok: boolean }>(`/api/admin/polls/${id}`, { method: 'DELETE' }),
  promoteAdminPollOther: (id: number, payload: { text: string; label_zh?: string }) =>
    request<{ item: PollItem }>(`/api/admin/polls/${id}/promote-other`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createAdminPollPost: (
    id: number,
    payload?: {
      title?: string;
      intro?: string;
      featured_image?: string;
      is_featured?: boolean;
    }
  ) =>
    request<{ post: { id: number; slug: string; title: string; status: string }; alreadyExisted: boolean }>(
      `/api/admin/polls/${id}/create-post`,
      {
        method: 'POST',
        body: JSON.stringify(payload || {}),
      }
    ),
  sendAdminPollBallots: (
    id: number,
    payload: { target: 'council' | 'members' | 'custom'; customEmails?: string[] | string }
  ) =>
    request<{
      ok: boolean;
      sent: number;
      skippedAlreadyVoted: number;
      failed: number;
      totalRecipients: number;
      errors: string[];
    }>(`/api/admin/polls/${id}/send-ballots`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getAdminPollCouncilBallots: (id: number, params?: { group?: 'council' | 'members'; q?: string }) => {
    const qs = new URLSearchParams();
    if (params?.group) qs.set('group', params.group);
    if (params?.q) qs.set('q', params.q);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ items: CouncilBallotStatus[] }>(`/api/admin/polls/${id}/council-ballots${suffix}`);
  },
  createAdminPollBallotLink: (
    id: number,
    payload: { email?: string; member_id?: number; member_name?: string; whatsapp_id?: string }
  ) =>
    request<{ ok: boolean; email: string; ballotUrl: string; shareMessage: string; whatsappUrl: string }>(
      `/api/admin/polls/${id}/ballot-link`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  // Admin Visitor Log
  getAdminVisitors: (params?: { q?: string; page?: number; limit?: number }) => {
    const sp = new URLSearchParams();
    if (params?.q) sp.set('q', params.q);
    if (params?.page) sp.set('page', String(params.page));
    if (params?.limit) sp.set('limit', String(params.limit));
    return request<{
      items: VisitorLogItem[];
      total: number;
      page: number;
      limit: number;
      totalPages: number;
      stats: VisitorLogStats;
      topLocations: VisitorTopLocation[];
    }>(`/api/admin/visitors?${sp.toString()}`);
  },
  deleteZeroStayVisitors: () =>
    request<{ ok: boolean; deleted: number }>('/api/admin/visitors/zero-stay', { method: 'DELETE' }),
  deleteAdminVisitor: (id: number) =>
    request<{ ok: boolean }>(`/api/admin/visitors/${id}`, { method: 'DELETE' }),

  // Admin Audit Log
  getAdminAuditLogs: (params?: { q?: string; actor?: string; page?: number; limit?: number }) => {
    const sp = new URLSearchParams();
    if (params?.q) sp.set('q', params.q);
    if (params?.actor) sp.set('actor', params.actor);
    if (params?.page) sp.set('page', String(params.page));
    if (params?.limit) sp.set('limit', String(params.limit));
    return request<{
      items: AuditLogItem[];
      total: number;
      page: number;
      limit: number;
      totalPages: number;
      actors: string[];
      stats?: {
        totalEvents: number;
        last24h: number;
        uniqueActors: number;
        securityEvents: number;
      };
    }>(`/api/admin/audit-logs?${sp.toString()}`);
  },

  // Phase 3: Payments, Dues, Receipts & Renewals
  getPublicPaymentConfig: () =>
    request<{
      currency: string;
      stripeEnabled: boolean;
      stripePublishableKey: string;
      defaultMembershipFeeCents: number;
    }>('/api/public/payments/config'),
  createPublicCheckout: (payload: {
    kind: 'membership' | 'event' | 'donation';
    amount_cents?: number;
    payer_name?: string;
    payer_email?: string;
    member_id?: number;
    event_id?: number;
    rsvp_id?: number;
    return_path?: string;
  }) =>
    request<{ sessionId: string; url: string }>('/api/public/payments/checkout', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  verifyPublicStripeSession: (sessionId: string) =>
    request<{ ok: boolean; transaction: PaymentTransaction }>(
      `/api/public/payments/verify-session?session_id=${encodeURIComponent(sessionId)}`
    ),
  getAdminPaymentSettings: () => request<{ settings: PaymentSettings }>('/api/admin/payments/settings'),
  updateAdminPaymentSettings: (payload: {
    currency?: string;
    stripeEnabled?: boolean;
    stripePublishableKey?: string;
    stripeSecretKey?: string;
    clearStripeSecretKey?: boolean;
    defaultMembershipFeeCents?: number;
  }) =>
    request<{ settings: PaymentSettings }>('/api/admin/payments/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  getAdminPayments: (params?: { q?: string; kind?: string; status?: string; page?: number; limit?: number }) => {
    const sp = new URLSearchParams();
    if (params?.q) sp.set('q', params.q);
    if (params?.kind) sp.set('kind', params.kind);
    if (params?.status) sp.set('status', params.status);
    if (params?.page) sp.set('page', String(params.page));
    if (params?.limit) sp.set('limit', String(params.limit));
    return request<{
      items: PaymentTransaction[];
      total: number;
      page: number;
      limit: number;
      totalPages: number;
      currency: string;
      stats: {
        totalCollectedCents: number;
        membershipCents: number;
        eventCents: number;
        pendingCount: number;
      };
    }>(`/api/admin/payments?${sp.toString()}`);
  },
  recordAdminPayment: (payload: {
    kind: 'membership' | 'event' | 'donation';
    provider: string;
    status?: 'pending' | 'paid' | 'refunded' | 'failed';
    amount_cents: number;
    currency?: string;
    payer_name: string;
    payer_email?: string;
    member_id?: number | null;
    event_id?: number | null;
    notes?: string;
  }) =>
    request<{ item: PaymentTransaction }>('/api/admin/payments', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateAdminPayment: (id: number, payload: { status?: string; notes?: string }) =>
    request<{ item: PaymentTransaction }>(`/api/admin/payments/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  getExpiringRegistrations: () =>
    request<{ items: ExpiringMember[]; today: string; windowEnd: string }>('/api/admin/registrations/expiring'),
  renewRegistration: (
    id: number,
    payload?: { amount_cents?: number; provider?: string; notes?: string; expires_at?: string; record_payment?: boolean }
  ) =>
    request<{ ok: boolean; item: MemberRegistration; transaction: PaymentTransaction | null }>(
      `/api/admin/registrations/${id}/renew`,
      {
        method: 'POST',
        body: JSON.stringify(payload || {}),
      }
    ),
  sendRenewalReminders: (payload?: { member_ids?: number[]; custom_note?: string }) =>
    request<{ ok: boolean; targeted: number; sent: number; skipped: number; errors: string[] }>(
      '/api/admin/registrations/send-renewal-reminders',
      {
        method: 'POST',
        body: JSON.stringify(payload || {}),
      }
    ),

  // Phase 4: Member Self-Service Portal & Newsletters
  getMemberPortalOverview: (token: string) =>
    request<MemberPortalOverview>(`/api/public/member-portal/overview?token=${encodeURIComponent(token)}`),
  updateMemberPortalPreferences: (token: string, email_opt_out: boolean) =>
    request<{ ok: boolean; email_opt_out: boolean }>('/api/public/member-portal/preferences', {
      method: 'PATCH',
      body: JSON.stringify({ token, email_opt_out }),
    }),
  getAdminNewsletters: () =>
    request<{ items: NewsletterCampaign[]; audienceCounts: Record<string, number>; optedOutCount: number }>(
      '/api/admin/newsletters'
    ),
  sendAdminNewsletter: (payload: { subject: string; body_text: string; audience: string }) =>
    request<{ ok: boolean; campaign: NewsletterCampaign; errors: string[] }>('/api/admin/newsletters/send', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteAdminNewsletter: (id: number) =>
    request<{ ok: boolean }>(`/api/admin/newsletters/${id}`, { method: 'DELETE' }),
};

export interface PaymentTransaction {
  id: number;
  receipt_number: string;
  kind: 'membership' | 'event' | 'donation';
  provider: string;
  status: 'pending' | 'paid' | 'refunded' | 'failed';
  amount_cents: number;
  currency: string;
  payer_name: string;
  payer_email: string;
  member_id: number | null;
  event_id: number | null;
  rsvp_id: number | null;
  stripe_session_id: string;
  notes: string;
  paid_at: string;
  created_at: string;
}

export interface PaymentSettings {
  currency: string;
  stripeEnabled: boolean;
  stripePublishableKey: string;
  hasStripeSecretKey: boolean;
  defaultMembershipFeeCents: number;
}

export interface ExpiringMember {
  id: number;
  membership_id: string;
  name: string;
  email: string;
  phone: string;
  payment_status: string;
  member_status: string;
  tier: number;
  membership_expires_at: string;
  renewal_reminded_at: string;
  registered_at: string;
  renewal_state: 'expired' | 'expiring_soon' | 'unset';
}

export interface MemberPortalOverview {
  member: {
    id: number;
    membership_id: string;
    name: string;
    email: string;
    phone: string;
    wechat_id: string;
    whatsapp_id: string;
    hometown: string;
    address: string;
    payment_status: string;
    member_status: string;
    tier: number;
    membership_expires_at: string;
    email_opt_out: boolean;
    registered_at: string;
  };
  receipts: PaymentTransaction[];
  rsvps: Array<{
    id: number;
    announcement_id: number;
    name: string;
    guests: number;
    status: string;
    checked_in_at: string;
    payment_status: string;
    amount_cents: number;
    receipt_number: string;
    created_at: string;
    event_title: string;
    event_title_zh: string;
    event_date: string;
    venue: string;
    venue_address: string;
  }>;
  cardQrUrl: string;
}

export interface NewsletterCampaign {
  id: number;
  subject: string;
  body_text: string;
  audience: string;
  status: string;
  recipient_count: number;
  sent_count: number;
  skipped_count: number;
  error_count: number;
  created_by: string;
  sent_at: string;
  created_at: string;
}

export interface VisitorLogItem {
  id: number;
  guid: string;
  short_guid: string;
  ip_address: string;
  country: string;
  country_code: string;
  region: string;
  city: string;
  entry_path: string;
  last_path: string;
  page_views: number;
  visited_at: string;
  last_seen_at: string;
  duration_seconds: number;
}

export interface VisitorLogStats {
  totalVisits: number;
  zeroStayCount: number;
  uniqueCountries: number;
  uniqueRegions: number;
  avgDurationSeconds: number;
}

export interface AuditLogItem {
  id: number;
  actor_username: string;
  actor_role: string;
  action: string;
  target_type: string;
  target_label: string;
  ip_address: string;
  created_at: string;
}

export function formatDate(iso: string | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(d);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function postPath(post: { id: number; slug: string }): string {
  return `/post/${post.id}/${encodeURIComponent(post.slug)}`;
}
