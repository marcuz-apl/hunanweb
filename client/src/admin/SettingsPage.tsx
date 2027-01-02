import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Database, Download, Globe, Image as ImageIcon, Images, Languages, Mail, Plus, Save, Shuffle, Trash2 } from 'lucide-react';
import { api, type HeroSlide, type RollingBackupFile } from '../lib/api';
import { MediaPickerModal } from './MediaPickerModal';
import { getClientBrand } from '../lib/brand';
import { useAdminDialog } from './AdminDialog';

export function SettingsPage() {
  const { confirmDialog } = useAdminDialog();
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [backingUp, setBackingUp] = useState(false);
  const [backupMsg, setBackupMsg] = useState('');
  const [backupErr, setBackupErr] = useState('');
  const [pickerTarget, setPickerTarget] = useState<
    'logo_path' | 'favicon_path' | 'join_banner_path' | 'hero-add' | { heroReplaceIdx: number } | null
  >(null);
  const [rollingBackups, setRollingBackups] = useState<RollingBackupFile[]>([]);
  const [backupFrequency, setBackupFrequency] = useState('daily');
  const [freqMsg, setFreqMsg] = useState('');
  const [runningRolling, setRunningRolling] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [translateMsg, setTranslateMsg] = useState('');
  const [translateErr, setTranslateErr] = useState('');

  useEffect(() => {
    api.getAdminSettings().then((res) => setSettings(res.settings)).catch(() => {});
    api
      .getAdminRollingBackups()
      .then((res) => {
        setRollingBackups(res.backups || []);
        if (res.frequency) setBackupFrequency(res.frequency);
      })
      .catch(() => {});
  }, []);

  const updateField = (key: string, val: string) =>
    setSettings((prev) => ({ ...prev, [key]: val }));

  const heroMode: 'random' | 'manual' = settings.hero_slides_mode === 'manual' ? 'manual' : 'random';
  const heroRandomCount = (() => {
    const n = Number(settings.hero_random_count);
    return Number.isFinite(n) ? Math.min(12, Math.max(3, Math.round(n))) : 6;
  })();
  const heroSlides: HeroSlide[] = (() => {
    if (!settings.hero_slides_json) return [];
    try {
      const parsed = JSON.parse(settings.hero_slides_json);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object' && typeof (x as Record<string, unknown>).src === 'string'))
        .map((x) => ({
          src: String(x.src || ''),
          captionEn: String(x.captionEn || ''),
          captionZh: String(x.captionZh || ''),
          position: x.position === 'object-top' || x.position === 'object-bottom' ? x.position : 'object-center',
        }));
    } catch {
      return [];
    }
  })();

  const setHeroSlides = (next: HeroSlide[]) => {
    updateField('hero_slides_json', JSON.stringify(next));
  };

  const autoTranslateSecondary = async () => {
    const targetLang = settings.secondary_lang || 'zh';
    const sourceTexts: Record<string, string> = {};
    if (settings.site_name?.trim()) sourceTexts.site_name_zh = settings.site_name.trim();
    if (settings.hero_subtitle?.trim()) sourceTexts.hero_subtitle_zh = settings.hero_subtitle.trim();
    if (settings.site_tagline?.trim()) sourceTexts.site_tagline_zh = settings.site_tagline.trim();
    if (settings.footer_text?.trim()) sourceTexts.footer_text_zh = settings.footer_text.trim();
    if (settings.site_location?.trim()) sourceTexts.site_location_zh = settings.site_location.trim();
    if (Object.keys(sourceTexts).length === 0) {
      setTranslateErr('Please fill at least one Primary (English) field first.');
      return;
    }
    setTranslating(true);
    setTranslateMsg('');
    setTranslateErr('');
    try {
      const res = await api.translateAdminTexts(targetLang, sourceTexts);
      setSettings((prev) => ({ ...prev, ...res.translations }));
      const count = Object.keys(res.translations).length;
      setTranslateMsg(`Auto-translated ${count} field${count === 1 ? '' : 's'} — review and fine-tune below, then click Save Settings.`);
    } catch (err) {
      setTranslateErr(err instanceof Error ? err.message : 'Auto-translate failed');
    } finally {
      setTranslating(false);
    }
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    try {
      const res = await api.updateAdminSettings(settings);
      setSettings(res.settings);
      setSavedMsg('Settings saved.');
      window.dispatchEvent(new Event('portal:site-updated'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-3xl font-semibold text-[#181715]">Site Settings</h1>
        <p className="mt-1 text-sm text-[#6B655D]">
          Customize site branding, bilingual homepage hero copy, footer attribution, and official email allocation.
        </p>
      </div>

      <form onSubmit={saveSettings} className="space-y-6">
        {/* General Card */}
        <section className="rounded-2xl border border-[#E5E0D8] bg-white p-5 sm:p-7 space-y-5">
          <div className="border-b border-[#EFEBE4] pb-3.5">
            <h2 className="flex items-center gap-2 font-editorial text-xl font-semibold text-[#181715]">
              <Globe className="h-5 w-5 text-[#C42026]" />
              General
            </h2>
            <p className="mt-1 text-xs text-[#6B655D]">
              Organization identity, language &amp; location, homepage copy, and brand assets.
            </p>
          </div>

          {/* 1. Secondary Language (Top Row, Right 50%) */}
          <div className="grid items-end gap-4 md:grid-cols-2">
            <div className="space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#7B746B]">
                Organization Identity &amp; Language
              </div>
              <p className="text-xs text-[#6B655D]">
                Choose your public secondary language first, then click <strong>Auto-Translate</strong> to populate all secondary-language fields below.
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A4640]">Secondary Language (Public Toggler)</label>
              <div className="mt-1 flex items-center gap-2">
                <select
                  value={settings.secondary_lang || 'zh'}
                  onChange={(e) => {
                    updateField('secondary_lang', e.target.value);
                    setTranslateMsg('');
                    setTranslateErr('');
                  }}
                  className="min-w-0 flex-1 rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none cursor-pointer"
                >
                  <option value="zh">Chinese (中文)</option>
                  <option value="fr">French (FR · Français)</option>
                  <option value="es">Spanish (ES · Español)</option>
                  <option value="de">German (DE · Deutsch)</option>
                </select>
                <button
                  type="button"
                  disabled={translating}
                  onClick={autoTranslateSecondary}
                  title="Auto-translate Primary English fields into the selected Secondary Language (draft only — review before saving)"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#C42026]/40 bg-[#FDF2F2] px-3 py-2 text-xs font-semibold text-[#C42026] hover:bg-red-100 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <Languages className="h-3.5 w-3.5" />
                  {translating ? 'Translating...' : 'Auto-Translate'}
                </button>
              </div>
              {translateMsg && <p className="mt-1 text-[11px] font-medium text-emerald-700">{translateMsg}</p>}
              {translateErr && <p className="mt-1 text-[11px] font-medium text-red-700">{translateErr}</p>}
            </div>
          </div>

          {/* 2. Organization Identity (Uniform 4-column & 2-column rows) */}
          <div className="space-y-3.5">
            {/* 4 equal boxes */}
            <div className="grid gap-3.5 md:grid-cols-4">
              <div>
                <label className="block text-xs font-medium text-[#4A4640]">Site Name (English)</label>
                <input
                  type="text"
                  value={settings.site_name || ''}
                  onChange={(e) => updateField('site_name', e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A4640]">Site Name (Secondary)</label>
                <input
                  type="text"
                  value={settings.site_name_zh || ''}
                  onChange={(e) => updateField('site_name_zh', e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A4640]">Short Code</label>
                <input
                  type="text"
                  value={settings.site_short_name || ''}
                  onChange={(e) => updateField('site_short_name', e.target.value)}
                  placeholder="e.g., Portal"
                  className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A4640]">Legal Organization Name</label>
                <input
                  type="text"
                  value={settings.site_legal_name || ''}
                  onChange={(e) => updateField('site_legal_name', e.target.value)}
                  placeholder="Community Association"
                  className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                />
              </div>
            </div>

            {/* 4 equal boxes */}
            <div className="grid gap-3.5 md:grid-cols-4">
              <div>
                <label className="block text-xs font-medium text-[#4A4640]">Primary Domain</label>
                <input
                  type="text"
                  value={settings.site_domain || ''}
                  onChange={(e) => updateField('site_domain', e.target.value)}
                  placeholder="example.org"
                  className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A4640]">Est. Year</label>
                <input
                  type="text"
                  value={settings.site_established_year || ''}
                  onChange={(e) => updateField('site_established_year', e.target.value)}
                  placeholder="2017"
                  className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A4640]">CMS Studio Title</label>
                <input
                  type="text"
                  value={settings.cms_title || ''}
                  onChange={(e) => updateField('cms_title', e.target.value)}
                  placeholder="Community CMS Studio"
                  className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A4640]">Default Author</label>
                <input
                  type="text"
                  value={settings.default_author || ''}
                  onChange={(e) => updateField('default_author', e.target.value)}
                  placeholder="Editorial Team"
                  className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                />
              </div>
            </div>

            {/* 2 equal boxes: Location */}
            <div className="grid gap-3.5 md:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#4A4640]">Location / Map Query (Primary)</label>
                <input
                  type="text"
                  value={settings.site_location || ''}
                  onChange={(e) => updateField('site_location', e.target.value)}
                  placeholder="City, Province/State, Country"
                  className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A4640]">Location Label (Secondary)</label>
                <input
                  type="text"
                  value={settings.site_location_zh || ''}
                  onChange={(e) => updateField('site_location_zh', e.target.value)}
                  placeholder="Secondary language location label"
                  className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                />
              </div>
            </div>

            {/* 2 equal boxes: Site Tagline */}
            <div className="grid gap-3.5 md:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#4A4640]">Site Tagline (English)</label>
                <input
                  type="text"
                  value={settings.site_tagline || ''}
                  onChange={(e) => updateField('site_tagline', e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A4640]">Site Tagline (Secondary)</label>
                <input
                  type="text"
                  value={settings.site_tagline_zh || ''}
                  onChange={(e) => updateField('site_tagline_zh', e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                />
              </div>
            </div>

            {/* 2 equal boxes: Footer Attribution */}
            <div className="grid gap-3.5 md:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#4A4640]">Footer Attribution (English)</label>
                <input
                  type="text"
                  value={settings.footer_text || ''}
                  onChange={(e) => updateField('footer_text', e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A4640]">Footer Attribution (Secondary)</label>
                <input
                  type="text"
                  value={settings.footer_text_zh || ''}
                  onChange={(e) => updateField('footer_text_zh', e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* 3. Homepage Hero (All Hero boxes grouped together) */}
          <div className="border-t border-[#F0EBE4] pt-4 space-y-3.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#7B746B]">
              Homepage Hero
            </div>
            <div className="grid gap-3.5 md:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#4A4640]">Homepage Hero Headline</label>
                <input
                  type="text"
                  value={settings.hero_title || ''}
                  onChange={(e) => updateField('hero_title', e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                />
              </div>
              <div className="hidden md:block" />

              <div className="flex flex-col">
                <label className="block text-xs font-medium text-[#4A4640]">Homepage Hero Subtitle (English)</label>
                <textarea
                  rows={2}
                  value={settings.hero_subtitle || ''}
                  onChange={(e) => updateField('hero_subtitle', e.target.value)}
                  className="mt-1 w-full flex-1 rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                />
              </div>
              <div className="flex flex-col">
                <label className="block text-xs font-medium text-[#4A4640]">Homepage Hero Subtitle (Secondary)</label>
                <textarea
                  rows={2}
                  value={settings.hero_subtitle_zh || ''}
                  onChange={(e) => updateField('hero_subtitle_zh', e.target.value)}
                  className="mt-1 w-full flex-1 rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* 4. Brand Assets */}
          <div className="border-t border-[#F0EBE4] pt-4 space-y-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#7B746B]">
              Brand Assets
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {(
                [
                  {
                    key: 'logo_path',
                    label: 'Official Banner / Logo',
                    desc: 'Header & Admin sidebar',
                    emptyLabel: '(text title)',
                  },
                  {
                    key: 'favicon_path',
                    label: 'Organization Emblem / Icon',
                    desc: 'Footer & browser tab',
                    emptyLabel: '(hidden)',
                  },
                  {
                    key: 'join_banner_path',
                    label: 'Join Us Default Banner',
                    desc: 'Membership page hero',
                    emptyLabel: '(gradient)',
                  },
                ] as const
              ).map((item) => {
                const val = settings[item.key] || '';
                return (
                  <div key={item.key} className="rounded-xl border border-[#ECE6DD] bg-[#FAF8F5]/60 p-4 space-y-2.5">
                    <div>
                      <div className="text-xs font-semibold text-[#181715]">{item.label}</div>
                      <div className="text-[11px] text-[#7B746B]">{item.desc}</div>
                    </div>
                    {val && (
                      <img
                        src={val}
                        alt={item.label}
                        className="h-12 w-auto max-w-full rounded-md object-contain ring-1 ring-black/10 bg-white"
                      />
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPickerTarget(item.key)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDD7CE] bg-white px-3 py-1.5 text-xs font-medium hover:border-[#181715] cursor-pointer"
                      >
                        <ImageIcon className="h-3.5 w-3.5" />
                        Choose / Upload
                      </button>
                      {val && (
                        <button
                          type="button"
                          onClick={() => updateField(item.key, '')}
                          className="inline-flex items-center rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1.5 text-xs font-medium text-[#5E5952] hover:border-[#181715] hover:text-[#181715] cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    <div className="truncate text-[11px] text-[#7B746B]">
                      <code className="rounded bg-white px-1.5 py-0.5 text-[#181715]">{val || item.emptyLabel}</code>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Homepage Hero Slideshow Card */}
        <section className="rounded-2xl border border-[#E5E0D8] bg-white p-6 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EFEBE4] pb-4">
            <div>
              <h2 className="flex items-center gap-2 font-editorial text-xl font-semibold text-[#181715]">
                <Images className="h-5 w-5 text-[#C42026]" />
                Homepage Hero Slideshow
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#6B655D]">
                Choose whether the homepage hero automatically rotates random community photos from the Media Library
                or displays a curated manual list with custom captions and crop focus.
              </p>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <button
              type="button"
              onClick={() => updateField('hero_slides_mode', 'random')}
              className={`rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                heroMode === 'random'
                  ? 'border-[#C42026] bg-[#FDF4F4] ring-1 ring-[#C42026]/20'
                  : 'border-[#E2DCD2] bg-white hover:border-[#181715]'
              }`}
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-[#181715]">
                <Shuffle className="h-4 w-4 text-[#C42026]" />
                Dynamic / Random Pick (Default)
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#6B655D]">
                Automatically picks fresh random photos from your Media Library on every homepage load (excluding
                auto-generated SVG covers and icons).
              </p>
            </button>
            <button
              type="button"
              onClick={() => updateField('hero_slides_mode', 'manual')}
              className={`rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                heroMode === 'manual'
                  ? 'border-[#C42026] bg-[#FDF4F4] ring-1 ring-[#C42026]/20'
                  : 'border-[#E2DCD2] bg-white hover:border-[#181715]'
              }`}
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-[#181715]">
                <Images className="h-4 w-4 text-[#C42026]" />
                Manual Selection
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#6B655D]">
                Pick specific photos from the Media Library, customize bilingual captions, adjust crop focus
                (Center / Top / Bottom), and control slide order.
              </p>
            </button>
          </div>

          {heroMode === 'random' ? (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#ECE6DD] bg-[#FAF8F5] px-4 py-3.5">
              <div>
                <div className="text-xs font-semibold text-[#181715]">Number of Random Photos per Load</div>
                <p className="mt-0.5 text-[11px] text-[#6B655D]">
                  Select between 3 and 12 photos (default 6). Click <strong>Save Settings</strong> below to apply.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={3}
                  max={12}
                  value={heroRandomCount}
                  onChange={(e) => updateField('hero_random_count', e.target.value)}
                  className="w-32 accent-[#C42026] cursor-pointer"
                />
                <span className="inline-flex min-w-[42px] justify-center rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1 font-mono text-xs font-semibold text-[#181715] tabular-nums">
                  {heroRandomCount}
                </span>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#5E5952]">
                  {heroSlides.length} slide{heroSlides.length === 1 ? '' : 's'} selected{' '}
                  {heroSlides.length === 0 && '(empty list falls back to random pick)'}
                </span>
                <button
                  type="button"
                  onClick={() => setPickerTarget('hero-add')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-1.5 text-xs font-semibold text-[#181715] hover:border-[#C42026] hover:text-[#C42026] transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Slide from Media Library
                </button>
              </div>

              {heroSlides.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#DDD7CE] bg-[#FAF8F5]/70 px-4 py-6 text-center text-xs text-[#7B746B]">
                  No manual slides selected yet. Click <strong>Add Slide from Media Library</strong> to add photos.
                </div>
              ) : (
                <div className="space-y-3">
                  {heroSlides.map((slide, idx) => (
                    <div
                      key={`${slide.src}-${idx}`}
                      className="flex flex-col gap-3 rounded-xl border border-[#ECE6DD] bg-[#FAF8F5] p-3.5 sm:flex-row sm:items-center"
                    >
                      <div className="flex shrink-0 items-center gap-2.5">
                        <img
                          src={slide.src}
                          alt={slide.captionEn || `Slide ${idx + 1}`}
                          className={`h-16 w-28 rounded-lg object-cover ring-1 ring-black/10 bg-white ${slide.position}`}
                        />
                        <div className="flex flex-col gap-1">
                          <button
                            type="button"
                            onClick={() => setPickerTarget({ heroReplaceIdx: idx })}
                            className="rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1 text-[11px] font-medium text-[#3A3733] hover:border-[#181715] cursor-pointer"
                          >
                            Replace
                          </button>
                          <select
                            aria-label={`Slide ${idx + 1} crop focus`}
                            value={slide.position}
                            onChange={(e) => {
                              const pos = e.target.value as HeroSlide['position'];
                              const next = [...heroSlides];
                              next[idx] = { ...slide, position: pos };
                              setHeroSlides(next);
                            }}
                            className="rounded-lg border border-[#DDD7CE] bg-white px-2 py-1 text-[11px] text-[#3A3733] cursor-pointer"
                          >
                            <option value="object-center">Crop: Center</option>
                            <option value="object-top">Crop: Top</option>
                            <option value="object-bottom">Crop: Bottom</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2">
                        <input
                          type="text"
                          value={slide.captionEn}
                          onChange={(e) => {
                            const next = [...heroSlides];
                            next[idx] = { ...slide, captionEn: e.target.value };
                            setHeroSlides(next);
                          }}
                          placeholder="Caption (English)"
                          className="rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1.5 text-xs focus:border-[#C42026] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={slide.captionZh}
                          onChange={(e) => {
                            const next = [...heroSlides];
                            next[idx] = { ...slide, captionZh: e.target.value };
                            setHeroSlides(next);
                          }}
                          placeholder="Caption (Secondary Language)"
                          className="rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1.5 text-xs focus:border-[#C42026] focus:outline-none"
                        />
                      </div>

                      <div className="flex shrink-0 items-center justify-end gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          title="Move up"
                          onClick={() => {
                            if (idx === 0) return;
                            const next = [...heroSlides];
                            [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                            setHeroSlides(next);
                          }}
                          className="rounded-lg p-1.5 text-[#5E5952] hover:bg-white hover:text-[#181715] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === heroSlides.length - 1}
                          title="Move down"
                          onClick={() => {
                            if (idx === heroSlides.length - 1) return;
                            const next = [...heroSlides];
                            [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                            setHeroSlides(next);
                          }}
                          className="rounded-lg p-1.5 text-[#5E5952] hover:bg-white hover:text-[#181715] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Remove slide"
                          onClick={() => setHeroSlides(heroSlides.filter((_, i) => i !== idx))}
                          className="rounded-lg p-1.5 text-[#8A8379] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Official Email Allocation Card */}
        <section className="rounded-2xl border border-[#E5E0D8] bg-white p-6 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EFEBE4] pb-4">
            <div>
              <h2 className="flex items-center gap-2 font-editorial text-xl font-semibold text-[#181715]">
                <Mail className="h-5 w-5 text-[#C42026]" />
                Official Email Allocation
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#6B655D]">
                Controls the live emails shown across <strong>Contact Us</strong>, <strong>Join Us</strong>,{' '}
                <strong>Support Us</strong>, <strong>Partners</strong>, and the <strong>About Portal</strong> popup.
                Switch here anytime without rebuilding the app.
              </p>
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#4A4640]">
                General &amp; Contact Email
              </label>
              <input
                type="email"
                value={settings.contact_email || ''}
                onChange={(e) => updateField('contact_email', e.target.value)}
                placeholder="info@example.org"
                className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
              />
              <p className="mt-1 text-[11px] text-[#7B746B]">
                Shown on Contact Us, About Portal, Join Us inquiries, Support Us inquiries, and Partners.
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A4640]">
                Finance &amp; E-Transfer Email
              </label>
              <input
                type="email"
                value={settings.finance_email || ''}
                onChange={(e) => updateField('finance_email', e.target.value)}
                placeholder="finance@example.org"
                className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
              />
              <p className="mt-1 text-[11px] text-[#7B746B]">
                Shown on Join Us membership e-transfer options and Support Us donation instructions.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-[#EFEBE4] pt-5">
            <span className="text-xs font-medium text-emerald-700">{savedMsg}</span>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#C42026] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#9E181D] cursor-pointer"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </section>
      </form>

      {/* One-Click SQLite Database Backup */}
      <section className="rounded-2xl border border-[#E5E0D8] bg-white p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="flex items-center gap-2 font-editorial text-xl font-semibold text-[#181715]">
              <Database className="h-5 w-5 text-[#C42026]" />
              Database Backup
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#6B655D]">
              Download a safe, compacted single-file SQLite snapshot (<code>VACUUM INTO</code>) of your database
              directly from your browser — ideal before major updates or leadership handovers without needing SSH access.
            </p>
            {backupMsg && <p className="mt-2 text-xs font-medium text-emerald-700">{backupMsg}</p>}
            {backupErr && <p className="mt-2 text-xs font-medium text-red-700">{backupErr}</p>}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={runningRolling}
              onClick={async () => {
                setRunningRolling(true);
                setBackupErr('');
                try {
                  const res = await api.runAdminRollingBackup();
                  setRollingBackups(res.backups || []);
                  setBackupMsg(`Saved rolling snapshot ${res.filename} to ./data/backups/.`);
                } catch (err) {
                  setBackupErr(err instanceof Error ? err.message : 'Rolling backup failed');
                } finally {
                  setRunningRolling(false);
                }
              }}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-4 py-2.5 text-xs font-semibold text-[#181715] hover:border-[#181715] disabled:opacity-60 cursor-pointer"
            >
              <Database className="h-4 w-4 text-[#C42026]" />
              {runningRolling ? 'Saving...' : 'Run Snapshot Now'}
            </button>
            <button
              type="button"
              disabled={backingUp}
            onClick={async () => {
              setBackingUp(true);
              setBackupMsg('');
              setBackupErr('');
              try {
                const res = await fetch('/api/admin/backup/db', { credentials: 'include' });
                if (!res.ok) {
                  const errBody = await res.json().catch(() => ({ error: 'Backup download failed' }));
                  throw new Error(errBody.error || `Backup failed (${res.status})`);
                }
                const blob = await res.blob();
                const dateStamp = new Date().toISOString().slice(0, 10);
                const prefix = getClientBrand(settings).filePrefix;
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `${prefix}-backup-${dateStamp}.db`;
                document.body.appendChild(a);
                a.click();
                a.remove();
                URL.revokeObjectURL(url);
                setBackupMsg(`Downloaded ${prefix}-backup-${dateStamp}.db (${(blob.size / 1024 / 1024).toFixed(2)} MB).`);
              } catch (err) {
                setBackupErr(err instanceof Error ? err.message : 'Backup download failed');
              } finally {
                setBackingUp(false);
              }
            }}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-[#181715] bg-[#181715] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#C42026] hover:border-[#C42026] disabled:opacity-60 transition-colors cursor-pointer"
          >
            <Download className="h-4 w-4" />
            {backingUp ? 'Preparing Snapshot...' : 'Download SQLite Backup (.db)'}
          </button>
          </div>
        </div>

        <div className="mt-4 border-t border-[#EFEBE4] pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="font-semibold text-[#3A3733]">
              Automatic Rolling Backups (<code>./data/backups/</code> · last 7 kept)
            </span>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-1.5 text-[#5E5952]">
                <span>Prefix:</span>
                <input
                  type="text"
                  aria-label="Backup file prefix"
                  value={settings.file_prefix || ''}
                  onChange={(e) => updateField('file_prefix', e.target.value)}
                  onBlur={async () => {
                    try {
                      const res = await api.updateAdminSettings({ file_prefix: settings.file_prefix || 'portal' });
                      setSettings(res.settings);
                      setFreqMsg(`Backup prefix saved (${res.settings.file_prefix || 'portal'})`);
                    } catch {
                      // ignore blur error; user can also save via Save Settings
                    }
                  }}
                  placeholder="portal"
                  className="w-24 rounded-lg border border-[#DDD7CE] bg-white px-2 py-1 font-mono text-xs text-[#181715] focus:border-[#C42026] focus:outline-none"
                />
              </label>
              <label className="flex items-center gap-1.5 text-[#5E5952]">
                <span>Frequency:</span>
                <select
                  aria-label="Auto-backup frequency"
                  value={backupFrequency}
                  onChange={async (e) => {
                    const next = e.target.value;
                    setBackupFrequency(next);
                    setBackupErr('');
                    setFreqMsg('');
                    try {
                      const res = await api.setAdminBackupFrequency(next);
                      setBackupFrequency(res.frequency);
                      if (res.backups) setRollingBackups(res.backups);
                      setFreqMsg(
                        res.frequency === 'off'
                          ? 'Auto-backup disabled'
                          : `Auto-backup frequency updated to ${res.frequency}`
                      );
                    } catch (err) {
                      setBackupErr(err instanceof Error ? err.message : 'Failed to update backup frequency');
                    }
                  }}
                  className="rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1 text-xs font-medium text-[#181715] focus:border-[#C42026] focus:outline-none cursor-pointer"
                >
                  <option value="off">Off (Manual Only)</option>
                  <option value="6h">Every 6 Hours</option>
                  <option value="12h">Every 12 Hours</option>
                  <option value="daily">Daily (Recommended)</option>
                  <option value="weekly">Weekly</option>
                </select>
              </label>
              <span className="text-[#7B746B] tabular-nums">{rollingBackups.length} stored</span>
            </div>
          </div>
          <div className="mt-2.5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 flex-1 sm:max-w-lg">
              {rollingBackups.length === 0 ? (
                <p className="text-xs text-[#8A8379]">
                  No rolling snapshots yet — one is created automatically on schedule or when you click Run Snapshot Now.
                </p>
              ) : (
                (() => {
                  const b = rollingBackups[0];
                  return (
                    <div
                      key={b.filename}
                      className="group flex items-center justify-between gap-2 rounded-lg border border-[#ECE7DF] bg-[#FAF8F5] px-3 py-2 text-xs hover:border-[#C42026]/50 hover:bg-white transition-colors"
                    >
                      <div className="min-w-0">
                        <a
                          href={`/api/admin/backup/download/${encodeURIComponent(b.filename)}`}
                          download={b.filename}
                          title="Click to download latest snapshot"
                          className="inline-flex max-w-full items-center gap-1.5 font-mono font-medium text-[#181715] hover:text-[#C42026] hover:underline"
                        >
                          <Download className="h-3.5 w-3.5 shrink-0 text-[#C42026]" />
                          <span className="truncate">{b.filename}</span>
                        </a>
                        <div className="pl-5 text-[11px] text-[#7B746B]">
                          Latest snapshot · {new Date(b.created_at).toLocaleString()}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="font-mono text-[11px] text-[#6B655D] tabular-nums">
                          {(b.size_bytes / 1024 / 1024).toFixed(2)} MB
                        </span>
                        <button
                          type="button"
                          title={`Delete ${b.filename}`}
                          onClick={async () => {
                            const ok = await confirmDialog({
                              title: 'Delete Backup Snapshot',
                              message: `Delete snapshot "${b.filename}"?`,
                              detail: 'This removes this SQLite backup file from ./data/backups/ and cannot be undone.',
                              confirmLabel: 'Delete Snapshot',
                            });
                            if (!ok) return;
                            setBackupErr('');
                            try {
                              const res = await api.deleteAdminRollingBackup(b.filename);
                              setRollingBackups(res.backups || []);
                              setBackupMsg(`Deleted snapshot ${b.filename}.`);
                            } catch (err) {
                              setBackupErr(err instanceof Error ? err.message : 'Failed to delete snapshot');
                            }
                          }}
                          className="rounded-md p-1 text-[#8A8379] hover:bg-red-50 hover:text-red-700 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })()
              )}
            </div>
            {freqMsg && (
              <div className="shrink-0">
                <span className="inline-flex rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200/70">
                  {freqMsg}
                </span>
              </div>
            )}
          </div>
        </div>
      </section>

      <MediaPickerModal
        open={Boolean(pickerTarget)}
        kind="image"
        onClose={() => setPickerTarget(null)}
        onSelect={(item) => {
          if (pickerTarget === 'hero-add') {
            setHeroSlides([
              ...heroSlides,
              {
                src: item.file_path,
                captionEn: item.title || '',
                captionZh: item.title || '',
                position: 'object-center',
              },
            ]);
          } else if (pickerTarget && typeof pickerTarget === 'object' && 'heroReplaceIdx' in pickerTarget) {
            const idx = pickerTarget.heroReplaceIdx;
            const next = [...heroSlides];
            if (next[idx]) {
              next[idx] = { ...next[idx], src: item.file_path };
              setHeroSlides(next);
            }
          } else if (typeof pickerTarget === 'string') {
            updateField(pickerTarget, item.file_path);
          }
          setPickerTarget(null);
        }}
      />
    </div>
  );
}
