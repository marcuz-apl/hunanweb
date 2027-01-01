import { useState } from 'react';
import { FileText, FolderOpen, Image as ImageIcon, Plus, Trash2 } from 'lucide-react';
import {
  resolveAboutConfig,
  resolveInternalArchiveConfig,
  resolveJoinConfig,
  resolvePartnersConfig,
  resolveSupportConfig,
  type AboutPageConfig,
  type InternalArchivePageConfig,
  type JoinPageConfig,
  type PartnersPageConfig,
  type SupportPageConfig,
} from '../lib/pageConfigs';
import { MediaPickerModal } from './MediaPickerModal';
import { CouncilDocPickerModal } from './CouncilDocPickerModal';
import { CouncilAdminPage } from './CouncilAdminPage';

interface InteractivePageConfigEditorProps {
  slug: string;
  value: Record<string, unknown> | null;
  onChange: (next: Record<string, unknown>) => void;
  joinBannerPath?: string;
  siteEmails?: { contactEmail: string; financeEmail: string };
}

const inputCls =
  'mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm text-[#181715] focus:border-[#C42026] focus:bg-white focus:outline-none';

export function InteractivePageConfigEditor({ slug, value, onChange, joinBannerPath, siteEmails }: InteractivePageConfigEditorProps) {
  const normalized = slug.trim().toLowerCase();
  const [mediaTarget, setMediaTarget] = useState<string | null>(null);
  const [docPicker, setDocPicker] = useState<{
    mode: 'file' | 'folder';
    title: string;
    onPick: (relPath: string) => void;
  } | null>(null);
  const [newPatron, setNewPatron] = useState('');
  const [newDonorYear, setNewDonorYear] = useState(String(new Date().getFullYear()));

  if (normalized === 'about') {
    const cfg: AboutPageConfig = resolveAboutConfig(value);
    const set = (patch: Partial<AboutPageConfig>) => onChange({ ...cfg, ...patch });

    return (
      <div className="space-y-5">
        {/* Intro Headings & Story */}
        <section className="rounded-2xl border border-[#E5E0D8] bg-white p-6 space-y-4">
          <h3 className="font-editorial text-lg font-semibold text-[#181715]">Story &amp; Overview</h3>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#4A4640]">Heading (English)</label>
              <input type="text" value={cfg.headingEn} onChange={(e) => set({ headingEn: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A4640]">Heading (Secondary Language)</label>
              <input type="text" value={cfg.headingZh} onChange={(e) => set({ headingZh: e.target.value })} className={inputCls} />
            </div>
            <div className="flex flex-col">
              <label className="block text-xs font-medium text-[#4A4640]">Story Paragraphs (English, blank line between)</label>
              <textarea
                rows={5}
                value={cfg.paragraphsEn.join('\n\n')}
                onChange={(e) =>
                  set({
                    paragraphsEn: e.target.value
                      .split(/\n{2,}/)
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                className={`${inputCls} flex-1`}
              />
            </div>
            <div className="flex flex-col">
              <label className="block text-xs font-medium text-[#4A4640]">Story Paragraphs (Secondary Language, blank line between paragraphs)</label>
              <textarea
                rows={5}
                value={cfg.paragraphsZh.join('\n\n')}
                onChange={(e) =>
                  set({
                    paragraphsZh: e.target.value
                      .split(/\n{2,}/)
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                className={`${inputCls} flex-1`}
              />
            </div>
          </div>
        </section>

        {/* Core Values (Dynamic Acronym Cards) */}
        <section className="rounded-2xl border border-[#E5E0D8] bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-editorial text-lg font-semibold text-[#181715]">
                {cfg.values.map((v) => v.letter.trim()).filter(Boolean).join('-')
                  ? `${cfg.values.map((v) => v.letter.trim()).filter(Boolean).join('-')} Core Values`
                  : 'Core Values'}
              </h3>
              <p className="text-xs text-[#7B746B]">
                Add or remove letters to match your organization&apos;s acronym or core principles.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-1.5 text-xs font-medium text-[#181715] cursor-pointer">
                <input
                  type="checkbox"
                  checked={cfg.showValues !== false}
                  onChange={(e) => set({ showValues: e.target.checked })}
                  className="h-3.5 w-3.5 accent-[#C42026] cursor-pointer"
                />
                <span>Show on public page</span>
              </label>
              {cfg.showValues !== false && (
                <button
                  type="button"
                  onClick={() =>
                    set({
                      values: [...cfg.values, { letter: '', wordEn: '', wordZh: '', descEn: '', descZh: '' }],
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-1.5 text-xs font-medium text-[#181715] hover:border-[#C42026] hover:text-[#C42026] transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Letter / Value
                </button>
              )}
            </div>
          </div>
          {cfg.showValues === false ? (
            <p className="rounded-xl border border-dashed border-[#DDD7CE] bg-[#FAF8F5]/60 px-4 py-4 text-xs text-[#7B746B]">
              Core Values section is currently hidden on the public <strong>Who We Are</strong> page. Check{' '}
              <strong>Show on public page</strong> above to enable it.
            </p>
          ) : cfg.values.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#DDD7CE] bg-[#FAF8F5]/60 px-4 py-5 text-center text-xs text-[#7B746B]">
              No core value cards configured. Click <strong>Add Letter / Value</strong> above to add one.
            </p>
          ) : (
            <div className="space-y-3">
              {cfg.values.map((v, idx) => (
                <div key={idx} className="grid items-center gap-2.5 rounded-xl border border-[#ECE6DD] bg-[#FAF8F5] p-3.5 sm:grid-cols-12">
                  <input
                    type="text"
                    value={v.letter}
                    onChange={(e) => {
                      const next = [...cfg.values];
                      next[idx] = { ...v, letter: e.target.value.slice(0, 2) };
                      set({ values: next });
                    }}
                    placeholder="A"
                    className="sm:col-span-1 rounded-lg border border-[#DDD7CE] bg-white px-2 py-1.5 text-center font-editorial text-lg font-bold text-[#C42026]"
                  />
                  <input
                    type="text"
                    value={v.wordEn}
                    onChange={(e) => {
                      const next = [...cfg.values];
                      next[idx] = { ...v, wordEn: e.target.value };
                      set({ values: next });
                    }}
                    placeholder="Word (EN)"
                    className="sm:col-span-2 rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={v.wordZh}
                    onChange={(e) => {
                      const next = [...cfg.values];
                      next[idx] = { ...v, wordZh: e.target.value };
                      set({ values: next });
                    }}
                    placeholder="Secondary term"
                    className="sm:col-span-2 rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={v.descEn}
                    onChange={(e) => {
                      const next = [...cfg.values];
                      next[idx] = { ...v, descEn: e.target.value };
                      set({ values: next });
                    }}
                    placeholder="Description (EN)"
                    className="sm:col-span-3 rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={v.descZh}
                    onChange={(e) => {
                      const next = [...cfg.values];
                      next[idx] = { ...v, descZh: e.target.value };
                      set({ values: next });
                    }}
                    placeholder="Secondary description"
                    className="sm:col-span-3 rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1.5 text-xs"
                  />
                  <div className="sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      title="Remove this value row"
                      aria-label={`Remove value row ${idx + 1}`}
                      onClick={() => set({ values: cfg.values.filter((_, i) => i !== idx) })}
                      className="rounded-lg p-1.5 text-[#8A8379] hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Mission & Patrons */}
        <section className="rounded-2xl border border-[#E5E0D8] bg-white p-6 space-y-4">
          <h3 className="font-editorial text-lg font-semibold text-[#181715]">Mission &amp; Founding Patrons</h3>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex flex-col">
              <label className="block text-xs font-medium text-[#4A4640]">Our Mission (English)</label>
              <textarea rows={3} value={cfg.missionEn} onChange={(e) => set({ missionEn: e.target.value })} className={`${inputCls} flex-1`} />
            </div>
            <div className="flex flex-col">
              <label className="block text-xs font-medium text-[#4A4640]">Mission Statement (Secondary Language)</label>
              <textarea rows={3} value={cfg.missionZh} onChange={(e) => set({ missionZh: e.target.value })} className={`${inputCls} flex-1`} />
            </div>
          </div>

          <div className="border-t border-[#EFEBE4] pt-4">
            <label className="block text-xs font-medium text-[#4A4640]">Patrons List</label>
            <div className="mt-2 flex flex-wrap gap-2">
              {cfg.patrons.map((p, idx) => (
                <span
                  key={`${p}-${idx}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E2DCD2] bg-[#FAF8F5] px-3 py-1 text-xs font-medium text-[#181715]"
                >
                  {p}
                  <button
                    type="button"
                    onClick={() => set({ patrons: cfg.patrons.filter((_, i) => i !== idx) })}
                    className="text-[#8A8379] hover:text-red-600 cursor-pointer"
                    aria-label={`Remove ${p}`}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
            <div className="mt-3 flex gap-2 max-w-md">
              <input
                type="text"
                value={newPatron}
                onChange={(e) => setNewPatron(e.target.value)}
                placeholder="Add patron name..."
                className="flex-1 rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-1.5 text-xs focus:bg-white focus:border-[#C42026] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  const name = newPatron.trim();
                  if (!name) return;
                  set({ patrons: [...cfg.patrons, name] });
                  setNewPatron('');
                }}
                className="inline-flex items-center gap-1 rounded-xl bg-[#181715] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#C42026] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </div>
          </div>
        </section>
      </div>
    );
  }

  if (normalized === 'members') {
    const cfg: JoinPageConfig = resolveJoinConfig(value);
    const set = (patch: Partial<JoinPageConfig>) => onChange({ ...cfg, ...patch });

    return (
      <div className="space-y-5">
        <section className="rounded-2xl border border-[#E5E0D8] bg-white p-6 space-y-4">
          <h3 className="font-editorial text-lg font-semibold text-[#181715]">Header Banner &amp; Intro</h3>
          <div className="flex flex-wrap items-center gap-4">
            {(cfg.bannerImage || joinBannerPath) && (
              <img
                src={cfg.bannerImage || joinBannerPath}
                alt="Join Us Banner"
                className="h-16 w-36 rounded-xl object-cover ring-1 ring-black/10"
              />
            )}
            <button
              type="button"
              onClick={() => setMediaTarget('join-banner')}
              className="inline-flex items-center gap-2 rounded-xl border border-[#DDD7CE] px-3.5 py-2 text-xs font-medium hover:border-[#181715] cursor-pointer"
            >
              <ImageIcon className="h-4 w-4" />
              Choose Banner Image
            </button>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#4A4640]">Hero Title (English)</label>
              <input type="text" value={cfg.heroTitleEn} onChange={(e) => set({ heroTitleEn: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A4640]">Hero Title (Secondary Language)</label>
              <input type="text" value={cfg.heroTitleZh} onChange={(e) => set({ heroTitleZh: e.target.value })} className={inputCls} />
            </div>
            <div className="flex flex-col">
              <label className="block text-xs font-medium text-[#4A4640]">Hero Subtitle (English)</label>
              <textarea rows={2} value={cfg.heroSubtitleEn} onChange={(e) => set({ heroSubtitleEn: e.target.value })} className={`${inputCls} flex-1`} />
            </div>
            <div className="flex flex-col">
              <label className="block text-xs font-medium text-[#4A4640]">Hero Subtitle (Secondary Language)</label>
              <textarea rows={2} value={cfg.heroSubtitleZh} onChange={(e) => set({ heroSubtitleZh: e.target.value })} className={`${inputCls} flex-1`} />
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-[#E5E0D8] bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-editorial text-lg font-semibold text-[#181715]">Membership Fee Tiers</h3>
            <button
              type="button"
              onClick={() =>
                set({
                  tiers: [
                    ...cfg.tiers,
                    { labelEn: 'New Tier', labelZh: 'New Tier', price: '$0', unitEn: '/ year', unitZh: '/ year' },
                  ],
                })
              }
              className="inline-flex items-center gap-1 rounded-lg border border-[#DDD7CE] px-3 py-1.5 text-xs font-medium hover:border-[#181715] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Add Option
            </button>
          </div>
          {cfg.tiers.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#DDD7CE] bg-[#FAF8F5]/60 px-4 py-4 text-center text-xs text-[#7B746B]">
              No membership fee tiers configured. Click <strong>Add Option</strong> above to add one.
            </p>
          ) : (
            <div className="space-y-3">
              {cfg.tiers.map((tier, idx) => (
                <div
                  key={idx}
                  className="grid items-center gap-2.5 rounded-xl border border-[#ECE6DD] bg-[#FAF8F5] p-3.5 sm:grid-cols-[repeat(5,minmax(0,1fr))_auto]"
                >
                  <input
                    type="text"
                    value={tier.labelEn}
                    onChange={(e) => {
                      const next = [...cfg.tiers];
                      next[idx] = { ...tier, labelEn: e.target.value };
                      set({ tiers: next });
                    }}
                    placeholder="Tier (EN)"
                    className="rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={tier.labelZh}
                    onChange={(e) => {
                      const next = [...cfg.tiers];
                      next[idx] = { ...tier, labelZh: e.target.value };
                      set({ tiers: next });
                    }}
                    placeholder="Label (Secondary Language)"
                    className="rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={tier.price}
                    onChange={(e) => {
                      const next = [...cfg.tiers];
                      next[idx] = { ...tier, price: e.target.value };
                      set({ tiers: next });
                    }}
                    placeholder="$20"
                    className="rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#C42026]"
                  />
                  <input
                    type="text"
                    value={tier.unitEn}
                    onChange={(e) => {
                      const next = [...cfg.tiers];
                      next[idx] = { ...tier, unitEn: e.target.value };
                      set({ tiers: next });
                    }}
                    placeholder="/ family · year"
                    className="rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={tier.unitZh}
                    onChange={(e) => {
                      const next = [...cfg.tiers];
                      next[idx] = { ...tier, unitZh: e.target.value };
                      set({ tiers: next });
                    }}
                    placeholder="Unit (Secondary Language)"
                    className="rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    title="Delete tier"
                    aria-label={`Delete membership tier ${idx + 1}`}
                    onClick={() => set({ tiers: cfg.tiers.filter((_, i) => i !== idx) })}
                    className="justify-self-end rounded-lg p-1.5 text-[#8A8379] hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-[#E5E0D8] bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-editorial text-lg font-semibold text-[#181715]">Registration Form &amp; Payment Options</h3>
            <button
              type="button"
              onClick={() =>
                set({
                  paymentOptions: [
                    ...cfg.paymentOptions,
                    { value: 'New payment option', en: 'New payment option', zh: '新缴费方式' },
                  ],
                })
              }
              className="inline-flex items-center gap-1 rounded-lg border border-[#DDD7CE] px-3 py-1.5 text-xs font-medium hover:border-[#181715] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Add Option
            </button>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#4A4640]">Form Subtitle (English)</label>
              <input type="text" value={cfg.formSubtitleEn} onChange={(e) => set({ formSubtitleEn: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A4640]">Form Subtitle (Secondary Language)</label>
              <input type="text" value={cfg.formSubtitleZh} onChange={(e) => set({ formSubtitleZh: e.target.value })} className={inputCls} />
            </div>
          </div>
          <div className="space-y-2.5">
            {cfg.paymentOptions.map((opt, idx) => (
              <div key={idx} className="flex flex-wrap items-center gap-2 rounded-xl border border-[#ECE6DD] bg-[#FAF8F5] p-3">
                <input
                  type="text"
                  value={opt.en}
                  onChange={(e) => {
                    const next = [...cfg.paymentOptions];
                    next[idx] = { ...opt, value: e.target.value, en: e.target.value };
                    set({ paymentOptions: next });
                  }}
                  placeholder="English label"
                  className="flex-1 min-w-[200px] rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={opt.zh}
                  onChange={(e) => {
                    const next = [...cfg.paymentOptions];
                    next[idx] = { ...opt, zh: e.target.value };
                    set({ paymentOptions: next });
                  }}
                  placeholder="Secondary label"
                  className="flex-1 min-w-[200px] rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1.5 text-xs"
                />
                {cfg.paymentOptions.length > 1 && (
                  <button
                    type="button"
                    onClick={() => set({ paymentOptions: cfg.paymentOptions.filter((_, i) => i !== idx) })}
                    className="rounded-lg p-1.5 text-[#7B746B] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>

        <MediaPickerModal
          open={mediaTarget === 'join-banner'}
          kind="image"
          onClose={() => setMediaTarget(null)}
          onSelect={(item) => {
            set({ bannerImage: item.file_path });
            setMediaTarget(null);
          }}
        />
      </div>
    );
  }

  if (normalized === 'support') {
    const cfg: SupportPageConfig = resolveSupportConfig(value);
    const set = (patch: Partial<SupportPageConfig>) => onChange({ ...cfg, ...patch });

    return (
      <div className="space-y-5">
        <section className="rounded-2xl border border-[#E5E0D8] bg-white p-6 space-y-4">
          <h3 className="font-editorial text-lg font-semibold text-[#181715]">Donation Info &amp; Corporate Details</h3>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex flex-col">
              <label className="block text-xs font-medium text-[#4A4640]">Intro (English)</label>
              <textarea rows={2} value={cfg.introEn} onChange={(e) => set({ introEn: e.target.value })} className={`${inputCls} flex-1`} />
            </div>
            <div className="flex flex-col">
              <label className="block text-xs font-medium text-[#4A4640]">Intro (Secondary Language)</label>
              <textarea rows={2} value={cfg.introZh} onChange={(e) => set({ introZh: e.target.value })} className={`${inputCls} flex-1`} />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A4640]">Official Legal Name</label>
              <input type="text" value={cfg.legalName} onChange={(e) => set({ legalName: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A4640]">Corporate Access Number</label>
              <input
                type="text"
                value={cfg.corporateAccessNumber}
                onChange={(e) => set({ corporateAccessNumber: e.target.value })}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#ECE6DD] bg-[#FAF8F5] px-3.5 py-2.5">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#181715] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(cfg.overrideEmails)}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    set({
                      overrideEmails: checked,
                      ...(checked
                        ? {
                            etransferEmail: cfg.etransferEmail || siteEmails?.financeEmail || '',
                            inquiryEmail: cfg.inquiryEmail || siteEmails?.contactEmail || '',
                          }
                        : {}),
                    });
                  }}
                  className="h-3.5 w-3.5 accent-[#C42026] cursor-pointer"
                />
                <span>Override emails from Site Settings</span>
              </label>
              <span className="text-[11px] text-[#7B746B]">
                {cfg.overrideEmails
                  ? 'Using custom emails below for Support Us only'
                  : 'Automatically synced from Admin → Site Settings → Official Email Allocation'}
              </span>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A4640]">
                E-transfer Finance Email{' '}
                {!cfg.overrideEmails && <span className="font-normal text-[#8A8379]">(from Site Settings)</span>}
              </label>
              <input
                type="email"
                disabled={!cfg.overrideEmails}
                value={cfg.overrideEmails ? cfg.etransferEmail : siteEmails?.financeEmail || cfg.etransferEmail}
                onChange={(e) => set({ etransferEmail: e.target.value })}
                className={`${inputCls} ${!cfg.overrideEmails ? 'opacity-65 cursor-not-allowed bg-[#EFECE6]' : ''}`}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A4640]">
                General Inquiry Email{' '}
                {!cfg.overrideEmails && <span className="font-normal text-[#8A8379]">(from Site Settings)</span>}
              </label>
              <input
                type="email"
                disabled={!cfg.overrideEmails}
                value={cfg.overrideEmails ? cfg.inquiryEmail : siteEmails?.contactEmail || cfg.inquiryEmail}
                onChange={(e) => set({ inquiryEmail: e.target.value })}
                className={`${inputCls} ${!cfg.overrideEmails ? 'opacity-65 cursor-not-allowed bg-[#EFECE6]' : ''}`}
              />
            </div>
          </div>
        </section>

        {/* Donor Honor Roll Editor */}
        <section className="rounded-2xl border border-[#E5E0D8] bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-editorial text-lg font-semibold text-[#181715]">Donor Honor Roll</h3>
              <p className="text-xs text-[#6B655D]">Add new years (e.g. 2022–2026) and manage individual donor entries.</p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newDonorYear}
                onChange={(e) => setNewDonorYear(e.target.value)}
                placeholder="Year (e.g. 2026)"
                className="w-28 rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-1.5 text-xs font-semibold tabular-nums"
              />
              <button
                type="button"
                onClick={() => {
                  const yr = newDonorYear.trim();
                  if (!yr) return;
                  if (cfg.donorYears.some((g) => g.year === yr)) return;
                  set({ donorYears: [{ year: yr, donors: [{ name: '', note: '', amount: '$' }] }, ...cfg.donorYears] });
                }}
                className="inline-flex items-center gap-1 rounded-xl bg-[#C42026] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#9E181D] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Add Year
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {cfg.donorYears.map((group, gIdx) => (
              <div key={`${group.year}-${gIdx}`} className="rounded-xl border border-[#ECE6DD] bg-[#FAF8F5] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-editorial text-lg font-semibold text-[#181715] tabular-nums">{group.year}</span>
                    <span className="text-xs text-[#7B746B]">({group.donors.length} entries)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const next = [...cfg.donorYears];
                        next[gIdx] = { ...group, donors: [...group.donors, { name: '', note: '', amount: '$' }] };
                        set({ donorYears: next });
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1 text-xs font-medium hover:border-[#181715] cursor-pointer"
                    >
                      <Plus className="h-3 w-3" /> Add Donor
                    </button>
                    <button
                      type="button"
                      onClick={() => set({ donorYears: cfg.donorYears.filter((_, i) => i !== gIdx) })}
                      className="rounded-lg p-1 text-[#7B746B] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      title={`Remove year ${group.year}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {group.donors.map((d, dIdx) => (
                    <div key={dIdx} className="grid gap-2 sm:grid-cols-12 items-center">
                      <input
                        type="text"
                        value={d.name}
                        onChange={(e) => {
                          const next = [...cfg.donorYears];
                          const donors = [...group.donors];
                          donors[dIdx] = { ...d, name: e.target.value };
                          next[gIdx] = { ...group, donors };
                          set({ donorYears: next });
                        }}
                        placeholder="Donor name"
                        className="sm:col-span-4 rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        value={d.note || ''}
                        onChange={(e) => {
                          const next = [...cfg.donorYears];
                          const donors = [...group.donors];
                          donors[dIdx] = { ...d, note: e.target.value };
                          next[gIdx] = { ...group, donors };
                          set({ donorYears: next });
                        }}
                        placeholder="Note (optional, e.g. Benevity)"
                        className="sm:col-span-5 rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        value={d.amount}
                        onChange={(e) => {
                          const next = [...cfg.donorYears];
                          const donors = [...group.donors];
                          donors[dIdx] = { ...d, amount: e.target.value };
                          next[gIdx] = { ...group, donors };
                          set({ donorYears: next });
                        }}
                        placeholder="$100"
                        className="sm:col-span-2 rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#C42026]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const next = [...cfg.donorYears];
                          next[gIdx] = { ...group, donors: group.donors.filter((_, i) => i !== dIdx) };
                          set({ donorYears: next });
                        }}
                        className="sm:col-span-1 justify-self-end rounded-lg p-1 text-[#7B746B] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  if (normalized === 'partners') {
    const cfg: PartnersPageConfig = resolvePartnersConfig(value);
    const set = (patch: Partial<PartnersPageConfig>) => onChange({ ...cfg, ...patch });

    return (
      <div className="space-y-5">
        <section className="rounded-2xl border border-[#E5E0D8] bg-white p-6 space-y-4">
          <h3 className="font-editorial text-lg font-semibold text-[#181715]">Page Intro &amp; Collaboration CTA</h3>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex flex-col">
              <label className="block text-xs font-medium text-[#4A4640]">Intro (English)</label>
              <textarea rows={2} value={cfg.introEn} onChange={(e) => set({ introEn: e.target.value })} className={`${inputCls} flex-1`} />
            </div>
            <div className="flex flex-col">
              <label className="block text-xs font-medium text-[#4A4640]">Intro (Secondary Language)</label>
              <textarea rows={2} value={cfg.introZh} onChange={(e) => set({ introZh: e.target.value })} className={`${inputCls} flex-1`} />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A4640]">CTA Heading (English)</label>
              <input type="text" value={cfg.ctaHeadingEn} onChange={(e) => set({ ctaHeadingEn: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A4640]">CTA Heading (Secondary Language)</label>
              <input type="text" value={cfg.ctaHeadingZh} onChange={(e) => set({ ctaHeadingZh: e.target.value })} className={inputCls} />
            </div>
            <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#ECE6DD] bg-[#FAF8F5] px-3.5 py-2.5">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#181715] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(cfg.overrideCtaEmail)}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    set({
                      overrideCtaEmail: checked,
                      ...(checked ? { ctaEmail: cfg.ctaEmail || siteEmails?.contactEmail || '' } : {}),
                    });
                  }}
                  className="h-3.5 w-3.5 accent-[#C42026] cursor-pointer"
                />
                <span>Override CTA Contact Email from Site Settings</span>
              </label>
              <span className="text-[11px] text-[#7B746B]">
                {cfg.overrideCtaEmail
                  ? 'Using custom email below for Partners only'
                  : 'Automatically synced from Admin → Site Settings → Official Email Allocation'}
              </span>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A4640]">
                CTA Contact Email{' '}
                {!cfg.overrideCtaEmail && <span className="font-normal text-[#8A8379]">(from Site Settings)</span>}
              </label>
              <input
                type="email"
                disabled={!cfg.overrideCtaEmail}
                value={cfg.overrideCtaEmail ? cfg.ctaEmail : siteEmails?.contactEmail || cfg.ctaEmail}
                onChange={(e) => set({ ctaEmail: e.target.value })}
                className={`${inputCls} ${!cfg.overrideCtaEmail ? 'opacity-65 cursor-not-allowed bg-[#EFECE6]' : ''}`}
              />
            </div>
          </div>
        </section>

        {/* Partner Cards Editor */}
        <section className="rounded-2xl border border-[#E5E0D8] bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-editorial text-lg font-semibold text-[#181715]">Partner Cards ({cfg.partners.length})</h3>
            <button
              type="button"
              onClick={() =>
                set({
                  partners: [
                    ...cfg.partners,
                    {
                      nameEn: 'New Partner',
                      nameZh: '新合作伙伴',
                      taglineEn: '',
                      taglineZh: '',
                      logo: '',
                      descriptionEn: '',
                      descriptionZh: '',
                      collaborationEn: '',
                      collaborationZh: '',
                      websiteUrl: '',
                      websiteLabel: '',
                      email: '',
                    },
                  ],
                })
              }
              className="inline-flex items-center gap-1 rounded-xl bg-[#C42026] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#9E181D] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Add Partner
            </button>
          </div>

          <div className="space-y-4">
            {cfg.partners.map((partner, idx) => (
              <div key={idx} className="rounded-xl border border-[#ECE6DD] bg-[#FAF8F5] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    {partner.logo && (
                      <img src={partner.logo} alt={partner.nameEn} className="h-10 w-20 rounded-lg bg-white p-1 object-contain ring-1 ring-black/10" />
                    )}
                    <button
                      type="button"
                      onClick={() => setMediaTarget(`partner-${idx}`)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1.5 text-xs font-medium hover:border-[#181715] cursor-pointer"
                    >
                      <ImageIcon className="h-3.5 w-3.5" />
                      {partner.logo ? 'Change Logo' : 'Pick Logo'}
                    </button>
                    {partner.logo && (
                      <button
                        type="button"
                        onClick={() => {
                          const next = [...cfg.partners];
                          next[idx] = { ...partner, logo: '' };
                          set({ partners: next });
                        }}
                        className="text-xs text-[#7B746B] hover:text-red-600 cursor-pointer"
                      >
                        Remove Logo
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => set({ partners: cfg.partners.filter((_, i) => i !== idx) })}
                    className="rounded-lg p-1.5 text-[#7B746B] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                    title="Remove partner"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  <input
                    type="text"
                    value={partner.nameEn}
                    onChange={(e) => {
                      const next = [...cfg.partners];
                      next[idx] = { ...partner, nameEn: e.target.value };
                      set({ partners: next });
                    }}
                    placeholder="Partner Name (EN)"
                    className="rounded-lg border border-[#DDD7CE] bg-white px-3 py-1.5 text-xs font-medium"
                  />
                  <input
                    type="text"
                    value={partner.nameZh}
                    onChange={(e) => {
                      const next = [...cfg.partners];
                      next[idx] = { ...partner, nameZh: e.target.value };
                      set({ partners: next });
                    }}
                    placeholder="Partner Name (Secondary Language)"
                    className="rounded-lg border border-[#DDD7CE] bg-white px-3 py-1.5 text-xs font-medium"
                  />
                  <input
                    type="text"
                    value={partner.taglineEn}
                    onChange={(e) => {
                      const next = [...cfg.partners];
                      next[idx] = { ...partner, taglineEn: e.target.value };
                      set({ partners: next });
                    }}
                    placeholder="Tagline (EN)"
                    className="rounded-lg border border-[#DDD7CE] bg-white px-3 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={partner.taglineZh}
                    onChange={(e) => {
                      const next = [...cfg.partners];
                      next[idx] = { ...partner, taglineZh: e.target.value };
                      set({ partners: next });
                    }}
                    placeholder="Tagline (Secondary Language)"
                    className="rounded-lg border border-[#DDD7CE] bg-white px-3 py-1.5 text-xs"
                  />
                  <textarea
                    rows={2}
                    value={partner.descriptionEn}
                    onChange={(e) => {
                      const next = [...cfg.partners];
                      next[idx] = { ...partner, descriptionEn: e.target.value };
                      set({ partners: next });
                    }}
                    placeholder="Description (EN)"
                    className="h-full w-full rounded-lg border border-[#DDD7CE] bg-white px-3 py-1.5 text-xs"
                  />
                  <textarea
                    rows={2}
                    value={partner.descriptionZh}
                    onChange={(e) => {
                      const next = [...cfg.partners];
                      next[idx] = { ...partner, descriptionZh: e.target.value };
                      set({ partners: next });
                    }}
                    placeholder="Description (Secondary Language)"
                    className="h-full w-full rounded-lg border border-[#DDD7CE] bg-white px-3 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={partner.collaborationEn || ''}
                    onChange={(e) => {
                      const next = [...cfg.partners];
                      next[idx] = { ...partner, collaborationEn: e.target.value };
                      set({ partners: next });
                    }}
                    placeholder="Collaboration highlight (EN, optional)"
                    className="rounded-lg border border-[#DDD7CE] bg-white px-3 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={partner.collaborationZh || ''}
                    onChange={(e) => {
                      const next = [...cfg.partners];
                      next[idx] = { ...partner, collaborationZh: e.target.value };
                      set({ partners: next });
                    }}
                    placeholder="Collaboration Note (Secondary Language, optional)"
                    className="rounded-lg border border-[#DDD7CE] bg-white px-3 py-1.5 text-xs"
                  />
                  <input
                    type="url"
                    value={partner.websiteUrl || ''}
                    onChange={(e) => {
                      const next = [...cfg.partners];
                      next[idx] = { ...partner, websiteUrl: e.target.value };
                      set({ partners: next });
                    }}
                    placeholder="Website URL (https://...)"
                    className="rounded-lg border border-[#DDD7CE] bg-white px-3 py-1.5 text-xs"
                  />
                  <input
                    type="email"
                    value={partner.email || ''}
                    onChange={(e) => {
                      const next = [...cfg.partners];
                      next[idx] = { ...partner, email: e.target.value };
                      set({ partners: next });
                    }}
                    placeholder="Contact Email (optional)"
                    className="rounded-lg border border-[#DDD7CE] bg-white px-3 py-1.5 text-xs"
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <MediaPickerModal
          open={Boolean(mediaTarget && mediaTarget.startsWith('partner-'))}
          kind="image"
          onClose={() => setMediaTarget(null)}
          onSelect={(item) => {
            if (mediaTarget?.startsWith('partner-')) {
              const idx = Number(mediaTarget.replace('partner-', ''));
              const next = [...cfg.partners];
              if (next[idx]) {
                next[idx] = { ...next[idx], logo: item.file_path };
                set({ partners: next });
              }
            }
            setMediaTarget(null);
          }}
        />
      </div>
    );
  }

  if (normalized === 'councildir') {
    return <CouncilAdminPage embedded />;
  }

  if (normalized === 'internalarchive') {
    const cfg: InternalArchivePageConfig = resolveInternalArchiveConfig(value);
    const set = (patch: Partial<InternalArchivePageConfig>) => onChange({ ...cfg, ...patch });

    return (
      <div className="space-y-5">
        {/* 1. Header & Confidentiality Notice */}
        <section className="rounded-2xl border border-[#E5E0D8] bg-white p-6 space-y-4">
          <h3 className="font-editorial text-lg font-semibold text-[#181715]">Archive Header &amp; Notice</h3>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#4A4640]">Heading (English)</label>
              <input type="text" value={cfg.headingEn} onChange={(e) => set({ headingEn: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A4640]">Heading (Secondary Language)</label>
              <input type="text" value={cfg.headingZh} onChange={(e) => set({ headingZh: e.target.value })} className={inputCls} />
            </div>
            <div className="flex flex-col">
              <label className="block text-xs font-medium text-[#4A4640]">Confidentiality Notice (English)</label>
              <textarea rows={2} value={cfg.subtitleEn} onChange={(e) => set({ subtitleEn: e.target.value })} className={`${inputCls} flex-1`} />
            </div>
            <div className="flex flex-col">
              <label className="block text-xs font-medium text-[#4A4640]">Confidentiality Notice (Secondary Language)</label>
              <textarea rows={2} value={cfg.subtitleZh} onChange={(e) => set({ subtitleZh: e.target.value })} className={`${inputCls} flex-1`} />
            </div>
          </div>
        </section>

        {/* 2. Council Tasks & Roster Card */}
        <section className="rounded-2xl border border-[#E5E0D8] bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-editorial text-lg font-semibold text-[#181715]">Council Tasks &amp; Roster Card</h3>
            <label className="inline-flex items-center gap-2 rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-1.5 text-xs font-medium text-[#181715] cursor-pointer">
              <input
                type="checkbox"
                checked={cfg.showRosterCard !== false}
                onChange={(e) => set({ showRosterCard: e.target.checked })}
                className="h-3.5 w-3.5 accent-[#C42026] cursor-pointer"
              />
              <span>Show on public page</span>
            </label>
          </div>
          {cfg.showRosterCard !== false && (
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#4A4640]">Roster Button Label</label>
                <input
                  type="text"
                  value={cfg.rosterButtonLabel}
                  onChange={(e) => set({ rosterButtonLabel: e.target.value })}
                  placeholder="Team Roster.xlsx"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A4640]">File Path (inside ./media/docs/drive/)</label>
                <div className="mt-1 flex items-center gap-1.5">
                  <input
                    type="text"
                    value={cfg.rosterRelPath}
                    onClick={() =>
                      setDocPicker({
                        mode: 'file',
                        title: 'Select Roster File (./media/docs/drive/)',
                        onPick: (relPath) =>
                          set({
                            rosterRelPath: relPath,
                            rosterButtonLabel: cfg.rosterButtonLabel || relPath.split('/').pop() || '',
                          }),
                      })
                    }
                    onChange={(e) => set({ rosterRelPath: e.target.value })}
                    placeholder="Click to browse ./media/docs/drive/"
                    className="w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 font-mono text-xs text-[#181715] focus:border-[#C42026] focus:bg-white focus:outline-none cursor-pointer"
                  />
                  <button
                    type="button"
                    title="Browse ./media/docs/drive/"
                    onClick={() =>
                      setDocPicker({
                        mode: 'file',
                        title: 'Select Roster File (./media/docs/drive/)',
                        onPick: (relPath) =>
                          set({
                            rosterRelPath: relPath,
                            rosterButtonLabel: cfg.rosterButtonLabel || relPath.split('/').pop() || '',
                          }),
                      })
                    }
                    className="shrink-0 rounded-xl border border-[#DDD7CE] bg-white p-2 text-[#5E5952] hover:border-[#C42026] hover:text-[#C42026] cursor-pointer"
                  >
                    <FolderOpen className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* 3. Registration & Governance Documents */}
        <section className="rounded-2xl border border-[#E5E0D8] bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-editorial text-lg font-semibold text-[#181715]">Registration &amp; Governance Documents</h3>
            <div className="flex flex-wrap items-center gap-2.5">
              <label className="inline-flex items-center gap-2 rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-1.5 text-xs font-medium text-[#181715] cursor-pointer">
                <input
                  type="checkbox"
                  checked={cfg.showRegistrationDocs !== false}
                  onChange={(e) => set({ showRegistrationDocs: e.target.checked })}
                  className="h-3.5 w-3.5 accent-[#C42026] cursor-pointer"
                />
                <span>Show on public page</span>
              </label>
              {cfg.showRegistrationDocs !== false && (
                <button
                  type="button"
                  onClick={() =>
                    set({
                      registrationDocs: [
                        ...cfg.registrationDocs,
                        { title: 'New Document', date: new Date().toISOString().slice(0, 10), relPath: '' },
                      ],
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-[#DDD7CE] px-3 py-1.5 text-xs font-medium hover:border-[#181715] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Document
                </button>
              )}
            </div>
          </div>
          {cfg.showRegistrationDocs !== false && (
            <div className="space-y-3">
              <div className="grid gap-3 md:grid-cols-2">
                <input
                  type="text"
                  value={cfg.registrationDocsHeadingEn}
                  onChange={(e) => set({ registrationDocsHeadingEn: e.target.value })}
                  placeholder="Section Heading (English)"
                  className={inputCls}
                />
                <input
                  type="text"
                  value={cfg.registrationDocsHeadingZh}
                  onChange={(e) => set({ registrationDocsHeadingZh: e.target.value })}
                  placeholder="Section Heading (Secondary Language)"
                  className={inputCls}
                />
              </div>
              {cfg.registrationDocs.map((doc, idx) => (
                <div
                  key={idx}
                  className="grid items-center gap-2 rounded-xl border border-[#ECE6DD] bg-[#FAF8F5] p-3 sm:grid-cols-[2fr_1fr_3fr_auto]"
                >
                  <input
                    type="text"
                    value={doc.title}
                    onChange={(e) => {
                      const next = [...cfg.registrationDocs];
                      next[idx] = { ...doc, title: e.target.value };
                      set({ registrationDocs: next });
                    }}
                    placeholder="Document Title"
                    className="rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={doc.date}
                    onChange={(e) => {
                      const next = [...cfg.registrationDocs];
                      next[idx] = { ...doc, date: e.target.value };
                      set({ registrationDocs: next });
                    }}
                    placeholder="YYYY-MM-DD"
                    className="rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1.5 font-mono text-xs"
                  />
                  <input
                    type="text"
                    value={doc.relPath}
                    onClick={() =>
                      setDocPicker({
                        mode: 'file',
                        title: 'Select Registration Document (./media/docs/drive/)',
                        onPick: (relPath) => {
                          const next = [...cfg.registrationDocs];
                          next[idx] = { ...doc, relPath };
                          set({ registrationDocs: next });
                        },
                      })
                    }
                    onChange={(e) => {
                      const next = [...cfg.registrationDocs];
                      next[idx] = { ...doc, relPath: e.target.value };
                      set({ registrationDocs: next });
                    }}
                    placeholder="Click to browse ./media/docs/drive/"
                    className="rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1.5 font-mono text-xs cursor-pointer"
                  />
                  <button
                    type="button"
                    title="Delete document"
                    onClick={() => set({ registrationDocs: cfg.registrationDocs.filter((_, i) => i !== idx) })}
                    className="justify-self-end rounded-lg p-1.5 text-[#8A8379] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 4. Society Annual Returns */}
        <section className="rounded-2xl border border-[#E5E0D8] bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-editorial text-lg font-semibold text-[#181715]">Society Annual Returns</h3>
            <div className="flex flex-wrap items-center gap-2.5">
              <label className="inline-flex items-center gap-2 rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-1.5 text-xs font-medium text-[#181715] cursor-pointer">
                <input
                  type="checkbox"
                  checked={cfg.showAnnualReturns !== false}
                  onChange={(e) => set({ showAnnualReturns: e.target.checked })}
                  className="h-3.5 w-3.5 accent-[#C42026] cursor-pointer"
                />
                <span>Show on public page</span>
              </label>
              {cfg.showAnnualReturns !== false && (
                <button
                  type="button"
                  onClick={() =>
                    set({
                      annualReturns: [
                        ...cfg.annualReturns,
                        { year: String(new Date().getFullYear()), label: 'Society Annual Return', note: '', relPath: '' },
                      ],
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-[#DDD7CE] px-3 py-1.5 text-xs font-medium hover:border-[#181715] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Return
                </button>
              )}
            </div>
          </div>
          {cfg.showAnnualReturns !== false && (
            <div className="space-y-3">
              <div className="grid gap-3 md:grid-cols-2">
                <input
                  type="text"
                  value={cfg.annualReturnsHeadingEn}
                  onChange={(e) => set({ annualReturnsHeadingEn: e.target.value })}
                  placeholder="Section Heading (English)"
                  className={inputCls}
                />
                <input
                  type="text"
                  value={cfg.annualReturnsHeadingZh}
                  onChange={(e) => set({ annualReturnsHeadingZh: e.target.value })}
                  placeholder="Section Heading (Secondary Language)"
                  className={inputCls}
                />
              </div>
              {cfg.annualReturns.map((item, idx) => (
                <div key={idx} className="rounded-xl border border-[#ECE6DD] bg-[#FAF8F5] p-3 space-y-2">
                  <div className="grid items-center gap-2 sm:grid-cols-2">
                    <div className="grid items-center gap-2 grid-cols-[80px_1fr]">
                      <input
                        type="text"
                        value={item.year}
                        onChange={(e) => {
                          const next = [...cfg.annualReturns];
                          next[idx] = { ...item, year: e.target.value };
                          set({ annualReturns: next });
                        }}
                        placeholder="Year"
                        className="rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1.5 font-mono text-xs"
                      />
                      <input
                        type="text"
                        value={item.label}
                        onChange={(e) => {
                          const next = [...cfg.annualReturns];
                          next[idx] = { ...item, label: e.target.value };
                          set({ annualReturns: next });
                        }}
                        placeholder="Label"
                        className="rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div className="grid items-center gap-2 grid-cols-[1fr_auto]">
                      <input
                        type="text"
                        value={item.note || ''}
                        onChange={(e) => {
                          const next = [...cfg.annualReturns];
                          next[idx] = { ...item, note: e.target.value };
                          set({ annualReturns: next });
                        }}
                        placeholder="Optional note"
                        className="rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        title="Delete annual return"
                        onClick={() => set({ annualReturns: cfg.annualReturns.filter((_, i) => i !== idx) })}
                        className="justify-self-end rounded-lg p-1.5 text-[#8A8379] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  {(() => {
                    const isFolder = item.localFolder !== undefined && !item.relPath;
                    const currentPath = isFolder ? item.localFolder || '' : item.relPath || '';
                    return (
                      <div className="grid items-center gap-2 grid-cols-[80px_1fr]">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={isFolder}
                          title={isFolder ? 'Folder mode — click to switch to File' : 'File mode — click to switch to Folder'}
                          onClick={() => {
                            const next = [...cfg.annualReturns];
                            if (isFolder) {
                              next[idx] = { ...item, relPath: item.localFolder || '', localFolder: undefined };
                            } else {
                              next[idx] = { ...item, localFolder: item.relPath || '', relPath: undefined };
                            }
                            set({ annualReturns: next });
                          }}
                          className={`relative flex h-7 w-[80px] items-center rounded-full border p-0.5 transition-colors cursor-pointer ${
                            isFolder
                              ? 'border-amber-300 bg-amber-50 text-amber-800'
                              : 'border-[#C42026]/30 bg-[#FDF2F2] text-[#C42026]'
                          }`}
                        >
                          <span
                            className={`flex h-5.5 w-5.5 items-center justify-center rounded-full shadow-2xs transition-transform ${
                              isFolder ? 'translate-x-[51px] bg-amber-600 text-white' : 'translate-x-0 bg-[#C42026] text-white'
                            }`}
                          >
                            {isFolder ? <FolderOpen className="h-3 w-3" /> : <FileText className="h-3 w-3" />}
                          </span>
                          <span
                            className={`pointer-events-none absolute text-[10px] font-semibold ${
                              isFolder ? 'left-2 text-amber-800' : 'right-2.5 text-[#C42026]'
                            }`}
                          >
                            {isFolder ? 'Folder' : 'File'}
                          </span>
                        </button>

                        <div className="flex min-w-0 items-center overflow-hidden rounded-lg border border-[#DDD7CE] bg-white focus-within:border-[#C42026]">
                          <span className="shrink-0 select-none border-r border-[#EFEBE4] bg-[#FAF8F5] px-2.5 py-1.5 font-mono text-[11px] text-[#7B746B]">
                            ./media/docs/drive/
                          </span>
                          <input
                            type="text"
                            value={currentPath}
                            onClick={() =>
                              setDocPicker({
                                mode: isFolder ? 'folder' : 'file',
                                title: isFolder
                                  ? 'Select Annual Return Folder (./media/docs/drive/)'
                                  : 'Select Annual Return File (./media/docs/drive/)',
                                onPick: (picked) => {
                                  const next = [...cfg.annualReturns];
                                  next[idx] = isFolder
                                    ? { ...item, localFolder: picked, relPath: undefined }
                                    : { ...item, relPath: picked, localFolder: undefined };
                                  set({ annualReturns: next });
                                },
                              })
                            }
                            onChange={(e) => {
                              const val = e.target.value;
                              const next = [...cfg.annualReturns];
                              next[idx] = isFolder
                                ? { ...item, localFolder: val, relPath: undefined }
                                : { ...item, relPath: val, localFolder: undefined };
                              set({ annualReturns: next });
                            }}
                            placeholder={isFolder ? 'Click to pick a folder...' : 'Click to pick a file...'}
                            className="min-w-0 flex-1 bg-white px-2.5 py-1.5 font-mono text-xs text-[#181715] focus:outline-none cursor-pointer"
                          />
                        </div>
                      </div>
                    );
                  })()}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 5. Government Filing Guides */}
        <section className="rounded-2xl border border-[#E5E0D8] bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-editorial text-lg font-semibold text-[#181715]">Filing Guides &amp; Official Forms</h3>
            <div className="flex flex-wrap items-center gap-2.5">
              <label className="inline-flex items-center gap-2 rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-1.5 text-xs font-medium text-[#181715] cursor-pointer">
                <input
                  type="checkbox"
                  checked={cfg.showFilingGuides !== false}
                  onChange={(e) => set({ showFilingGuides: e.target.checked })}
                  className="h-3.5 w-3.5 accent-[#C42026] cursor-pointer"
                />
                <span>Show on public page</span>
              </label>
              {cfg.showFilingGuides !== false && (
                <button
                  type="button"
                  onClick={() =>
                    set({
                      filingGuides: [
                        ...cfg.filingGuides,
                        { heading: 'New Filing Guide', steps: [{ text: 'Step 1' }], guideLabel: 'Official Guide', guideHref: 'https://' },
                      ],
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-[#DDD7CE] px-3 py-1.5 text-xs font-medium hover:border-[#181715] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Guide
                </button>
              )}
            </div>
          </div>
          {cfg.showFilingGuides !== false && (
            <div className="space-y-3">
              <div className="grid gap-3 md:grid-cols-2">
                <input
                  type="text"
                  value={cfg.filingGuidesTitleEn}
                  onChange={(e) => set({ filingGuidesTitleEn: e.target.value })}
                  placeholder="Section Heading (English)"
                  className={inputCls}
                />
                <input
                  type="text"
                  value={cfg.filingGuidesTitleZh}
                  onChange={(e) => set({ filingGuidesTitleZh: e.target.value })}
                  placeholder="Section Heading (Secondary Language)"
                  className={inputCls}
                />
              </div>
              {cfg.filingGuides.map((guide, idx) => (
                <div key={idx} className="rounded-xl border border-[#ECE6DD] bg-[#FAF8F5] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={guide.heading}
                      onChange={(e) => {
                        const next = [...cfg.filingGuides];
                        next[idx] = { ...guide, heading: e.target.value };
                        set({ filingGuides: next });
                      }}
                      placeholder="Guide Card Heading"
                      className="flex-1 rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1.5 text-xs font-semibold"
                    />
                    <button
                      type="button"
                      title="Delete guide card"
                      onClick={() => set({ filingGuides: cfg.filingGuides.filter((_, i) => i !== idx) })}
                      className="rounded-lg p-1.5 text-[#8A8379] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      value={guide.guideLabel}
                      onChange={(e) => {
                        const next = [...cfg.filingGuides];
                        next[idx] = { ...guide, guideLabel: e.target.value };
                        set({ filingGuides: next });
                      }}
                      placeholder="Footer Link Label"
                      className="rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="url"
                      value={guide.guideHref}
                      onChange={(e) => {
                        const next = [...cfg.filingGuides];
                        next[idx] = { ...guide, guideHref: e.target.value };
                        set({ filingGuides: next });
                      }}
                      placeholder="https://..."
                      className="rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1.5 font-mono text-xs"
                    />
                  </div>
                  <textarea
                    rows={3}
                    value={guide.steps.map((s) => s.text).join('\n')}
                    onChange={(e) => {
                      const lines = e.target.value.split('\n');
                      const next = [...cfg.filingGuides];
                      next[idx] = {
                        ...guide,
                        steps: lines.map((line, si) => ({
                          text: line,
                          ...(guide.steps[si]?.links ? { links: guide.steps[si].links } : {}),
                        })),
                      };
                      set({ filingGuides: next });
                    }}
                    placeholder="One step per line"
                    className="w-full rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
              ))}
            </div>
          )}
        </section>
        <CouncilDocPickerModal
          open={Boolean(docPicker)}
          mode={docPicker?.mode || 'file'}
          title={docPicker?.title}
          onClose={() => setDocPicker(null)}
          onSelect={(relPath) => {
            docPicker?.onPick(relPath);
            setDocPicker(null);
          }}
        />
      </div>
    );
  }

  return null;
}
