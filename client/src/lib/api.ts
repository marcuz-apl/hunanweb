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
  categories: Taxonomy[];
  tags: Taxonomy[];
}

export interface PostDetail extends PostSummary {
  content_html: string;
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
  uploaded_at: string;
  post_title?: string | null;
  post_slug?: string | null;
  post_date?: string | null;
}

export interface SiteData {
  settings: Record<string, string>;
  pages: Array<{ id: number; slug: string; title: string; published_at: string }>;
  categories: Taxonomy[];
  tags: Taxonomy[];
  years: Array<{ year: string; post_count: number }>;
  stats: { posts: number; pages: number; images: number; videos: number };
}

export interface HomeData {
  featured: PostSummary | null;
  recent: PostSummary[];
  events: PostSummary[];
  training: PostSummary[];
  videos: MediaItem[];
  years: Array<{ year: string; post_count: number }>;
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
}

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
    request<{ page: PostDetail; pages: Array<{ id: number; slug: string; title: string }> }>(
      `/api/public/pages/${encodeURIComponent(slug)}`
    ),
  getGallery: (params: { kind: 'video' | 'image'; year?: string; page?: number; limit?: number }) => {
    const qs = new URLSearchParams({ kind: params.kind });
    if (params.year) qs.set('year', params.year);
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    return request<Paginated<MediaItem>>(`/api/public/gallery?${qs.toString()}`);
  },
  search: (q: string) =>
    request<{
      posts: Array<{ id: number; slug: string; title: string; excerpt: string; published_at: string; cover_image: string }>;
      pages: Array<{ id: number; slug: string; title: string; excerpt: string }>;
      videos: Array<{ id: number; title: string; file_path: string; poster_path: string; post_id: number | null; post_title?: string; post_slug?: string }>;
    }>(`/api/public/search?q=${encodeURIComponent(q)}`),

  // Auth
  me: () => request<{ user: AuthUser }>('/api/auth/me'),
  login: (username: string, password: string) =>
    request<{ user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ ok: boolean }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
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
        categoriesTotal: number;
        commentsTotal: number;
        storageBytes: number;
      };
      recentPosts: PostSummary[];
    }>('/api/admin/stats'),
  getAdminPosts: (params: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '') qs.set(k, String(v));
    }
    return request<Paginated<PostSummary>>(`/api/admin/posts?${qs.toString()}`);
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
};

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
