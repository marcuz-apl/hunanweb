import { useEffect, useState } from 'react';
import { Image as ImageIcon, KeyRound, Save } from 'lucide-react';
import { api } from '../lib/api';
import { MediaPickerModal } from './MediaPickerModal';

export function SettingsPage() {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');

  useEffect(() => {
    api.getAdminSettings().then((res) => setSettings(res.settings)).catch(() => {});
  }, []);

  const updateField = (key: string, val: string) =>
    setSettings((prev) => ({ ...prev, [key]: val }));

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    try {
      const res = await api.updateAdminSettings(settings);
      setSettings(res.settings);
      setSavedMsg('Settings saved.');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg('');
    setPwErr('');
    try {
      await api.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setPwMsg('Admin password updated successfully.');
    } catch (err) {
      setPwErr(err instanceof Error ? err.message : 'Failed to change password');
    }
  };

  return (
    <div className="space-y-8 max-w-3xl">
      <div>
        <h1 className="font-editorial text-3xl font-semibold text-[#181715]">Site Settings</h1>
        <p className="mt-1 text-sm text-[#6B655D]">Customize branding, homepage copy, and Admin security.</p>
      </div>

      <form onSubmit={saveSettings} className="rounded-2xl border border-[#E5E0D8] bg-white p-6 space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-[#4A4640]">Site Name (English)</label>
            <input
              type="text"
              value={settings.site_name || ''}
              onChange={(e) => updateField('site_name', e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#4A4640]">Site Name (中文)</label>
            <input
              type="text"
              value={settings.site_name_zh || ''}
              onChange={(e) => updateField('site_name_zh', e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#4A4640]">Homepage Hero Headline</label>
          <input
            type="text"
            value={settings.hero_title || ''}
            onChange={(e) => updateField('hero_title', e.target.value)}
            className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-[#4A4640]">Homepage Hero Subtitle (English)</label>
            <textarea
              rows={2}
              value={settings.hero_subtitle || ''}
              onChange={(e) => updateField('hero_subtitle', e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#4A4640]">Homepage Hero Subtitle (中文)</label>
            <textarea
              rows={2}
              value={settings.hero_subtitle_zh || ''}
              onChange={(e) => updateField('hero_subtitle_zh', e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-[#4A4640]">Site Tagline (English)</label>
            <input
              type="text"
              value={settings.site_tagline || ''}
              onChange={(e) => updateField('site_tagline', e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#4A4640]">Site Tagline (中文)</label>
            <input
              type="text"
              value={settings.site_tagline_zh || ''}
              onChange={(e) => updateField('site_tagline_zh', e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-[#4A4640]">Footer Attribution (English)</label>
            <input
              type="text"
              value={settings.footer_text || ''}
              onChange={(e) => updateField('footer_text', e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#4A4640]">Footer Attribution (中文)</label>
            <input
              type="text"
              value={settings.footer_text_zh || ''}
              onChange={(e) => updateField('footer_text_zh', e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#4A4640]">Official Banner / Logo</label>
          <div className="mt-2 flex flex-wrap items-center gap-4">
            {settings.logo_path && (
              <img
                src={settings.logo_path}
                alt="Site Banner"
                className="h-12 w-auto rounded-md object-contain ring-1 ring-black/10"
              />
            )}
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-[#DDD7CE] px-3.5 py-2 text-xs font-medium hover:border-[#181715] cursor-pointer"
            >
              <ImageIcon className="h-4 w-4" />
              Choose Logo from Media Library
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[#EFEBE4] pt-4">
          <span className="text-xs font-medium text-emerald-700">{savedMsg}</span>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-[#C42026] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#9E181D] cursor-pointer"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>

      {/* Password Change */}
      <form onSubmit={handlePasswordChange} className="rounded-2xl border border-[#E5E0D8] bg-white p-6 space-y-4">
        <h2 className="flex items-center gap-2 font-editorial text-xl font-semibold text-[#181715]">
          <KeyRound className="h-5 w-5 text-[#C42026]" />
          Change Admin Password
        </h2>
        {pwErr && <div className="rounded-xl bg-red-50 px-3.5 py-2 text-sm text-red-700">{pwErr}</div>}
        {pwMsg && <div className="rounded-xl bg-emerald-50 px-3.5 py-2 text-sm text-emerald-700">{pwMsg}</div>}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-[#4A4640]">Current Password</label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#4A4640]">New Password (min 6 chars)</label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2 text-sm"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            className="rounded-xl bg-[#181715] px-5 py-2 text-sm font-medium text-white hover:bg-[#C42026] cursor-pointer"
          >
            Update Password
          </button>
        </div>
      </form>

      <MediaPickerModal
        open={pickerOpen}
        kind="image"
        onClose={() => setPickerOpen(false)}
        onSelect={(item) => updateField('logo_path', item.file_path)}
      />
    </div>
  );
}
