import { useEffect, useState } from 'react';
import { CheckCircle2, HeartHandshake, Mail, Save, Send, ShieldCheck, UserCheck, UserCog, Users } from 'lucide-react';
import { api, type PublicMemberProfile } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { applySiteEmails, type SiteEmails } from '../../lib/emails';
import { resolveJoinConfig } from '../../lib/pageConfigs';

export function JoinUsView({
  config,
  emails,
  joinBannerPath,
}: {
  config?: Record<string, unknown> | null;
  emails?: SiteEmails;
  joinBannerPath?: string;
}) {
  const { isZh: zh, lang } = useI18n();
  const isSec = lang === 'zh';
  const rawCfg = resolveJoinConfig(config);
  const cfg = {
    ...rawCfg,
    formSubtitleEn: applySiteEmails(rawCfg.formSubtitleEn, emails),
    formSubtitleZh: applySiteEmails(rawCfg.formSubtitleZh, emails),
    contactEmail: applySiteEmails(rawCfg.contactEmail, emails),
    paymentOptions: rawCfg.paymentOptions.map((opt) => ({
      value: applySiteEmails(opt.value, emails),
      en: applySiteEmails(opt.en, emails),
      zh: applySiteEmails(opt.zh, emails),
    })),
  };
  const paymentOptions = cfg.paymentOptions;
  const financeEmail = emails?.financeEmail || 'finance@example.org';
  const defaultPayment = paymentOptions[0]?.value || `E-transfer to ${financeEmail}`;

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    wechat_id: '',
    whatsapp_id: '',
    hometown: '',
    address: '',
    payment_method: defaultPayment,
    notes: '',
    website: '', // honeypot
  });

  useEffect(() => {
    setForm((prev) => {
      if (!prev.payment_method || prev.payment_method.startsWith('E-transfer to ')) {
        return { ...prev, payment_method: defaultPayment };
      }
      return prev;
    });
  }, [defaultPayment]);
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<number | null>(null);
  const [error, setError] = useState('');

  // Self-service Update My Info state
  const [mode, setMode] = useState<'register' | 'update'>('register');
  const [verifyForm, setVerifyForm] = useState({
    name: '',
    email: '',
    phone: '',
    wechat_id: '',
    whatsapp_id: '',
    website: '',
  });
  const [verifying, setVerifying] = useState(false);
  const [verifyErr, setVerifyErr] = useState('');
  const [updateToken, setUpdateToken] = useState('');
  const [loadedProfile, setLoadedProfile] = useState<PublicMemberProfile | null>(null);
  const [editProfile, setEditProfile] = useState({
    name: '',
    email: '',
    phone: '',
    wechat_id: '',
    whatsapp_id: '',
    hometown: '',
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileErr, setProfileErr] = useState('');
  const [profileSaved, setProfileSaved] = useState(false);

  const filledVerifyCount = (['name', 'email', 'phone', 'wechat_id', 'whatsapp_id'] as const).filter(
    (k) => verifyForm[k].trim() !== ''
  ).length;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tok = params.get('update_token')?.trim() || '';
    if (!tok) return;
    setMode('update');
    setVerifying(true);
    setVerifyErr('');
    api
      .getSelfUpdateProfile(tok)
      .then((res) => {
        setUpdateToken(tok);
        setLoadedProfile(res.member);
        setEditProfile({
          name: res.member.name || '',
          email: res.member.email || '',
          phone: res.member.phone || '',
          wechat_id: res.member.wechat_id || '',
          whatsapp_id: res.member.whatsapp_id || '',
          hometown: res.member.hometown || '',
        });
      })
      .catch((err) => {
        setVerifyErr(err instanceof Error ? err.message : 'Invalid or expired update link.');
      })
      .finally(() => setVerifying(false));
  }, []);

  const onVerifySelf = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifyErr('');
    setProfileSaved(false);
    setVerifying(true);
    try {
      const res = await api.verifySelfMember(verifyForm);
      setUpdateToken(res.token);
      setLoadedProfile(res.member);
      setEditProfile({
        name: res.member.name || '',
        email: res.member.email || '',
        phone: res.member.phone || '',
        wechat_id: res.member.wechat_id || '',
        whatsapp_id: res.member.whatsapp_id || '',
        hometown: res.member.hometown || '',
      });
    } catch (err) {
      setVerifyErr(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setVerifying(false);
    }
  };

  const onSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!updateToken) return;
    setProfileErr('');
    setProfileSaved(false);
    setSavingProfile(true);
    try {
      const res = await api.saveSelfUpdateProfile({
        token: updateToken,
        ...editProfile,
      });
      setLoadedProfile(res.member);
      setProfileSaved(true);
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSavingProfile(false);
    }
  };

  const resetUpdateFlow = () => {
    setUpdateToken('');
    setLoadedProfile(null);
    setProfileSaved(false);
    setProfileErr('');
    setVerifyErr('');
    if (window.location.search.includes('update_token=')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  };

  const update = (k: keyof typeof form, v: string) => setForm((prev) => ({ ...prev, [k]: v }));

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.submitRegistration(form);
      setSubmittedId(res.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <section className="overflow-hidden rounded-2xl border border-[#E6E1D9] bg-[#181715]">
        <div className="relative h-52 sm:h-64 w-full bg-gradient-to-br from-[#2B2623] via-[#1E1B18] to-[#141312]">
          {(cfg.bannerImage || joinBannerPath) && (
            <img
              src={cfg.bannerImage || joinBannerPath}
              alt={isSec ? cfg.heroTitleZh || cfg.heroTitleEn : cfg.heroTitleEn}
              className="h-full w-full object-cover"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#141312]/90 via-[#141312]/45 to-[#141312]/15" />
          <div className="absolute inset-x-0 bottom-0 p-6 sm:p-9 text-white">
            <h1 className="font-editorial text-3xl font-semibold sm:text-4xl">
              {isSec ? cfg.heroTitleZh || cfg.heroTitleEn : cfg.heroTitleEn}
            </h1>
            <p className="mt-2 text-sm sm:text-base text-[#E6E0D7]">
              {isSec ? cfg.heroSubtitleZh || cfg.heroSubtitleEn : cfg.heroSubtitleEn}
            </p>
          </div>
        </div>

        {/* Membership Tiers Bar */}
        <div className="grid divide-y divide-[#ECE7DF] bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {cfg.tiers.map((tier, idx) => {
            const TierIcon = idx === 0 ? Users : idx === 1 ? UserCheck : HeartHandshake;
            return (
              <div key={`${tier.labelEn}-${idx}`} className="p-5 sm:p-6">
                <div
                  className={`flex items-center gap-2 text-xs font-semibold uppercase tracking-wider ${
                    idx === 0 ? 'text-[#B41E24]' : 'text-[#5E5952]'
                  }`}
                >
                  <TierIcon className={`h-4 w-4 ${idx === 0 ? '' : 'text-[#C42026]'}`} />
                  {isSec ? tier.labelZh || tier.labelEn : tier.labelEn}
                </div>
                <div className="mt-2 font-editorial text-2xl font-semibold text-[#181715] tabular-nums">
                  {tier.price}{' '}
                  <span className="font-sans text-xs font-normal text-[#6B655D]">
                    {isSec ? tier.unitZh || tier.unitEn : tier.unitEn}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Local Registration Form */}
      <section className="rounded-2xl border border-[#E6E1D9] bg-white p-7 sm:p-10">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EFEBE4] pb-6">
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-[#181715]">
              {mode === 'update'
                ? zh
                  ? '更新已登记会员资料'
                  : 'Update Registered Member Info'
                : isSec
                  ? cfg.formTitleZh || cfg.formTitleEn
                  : cfg.formTitleEn}
            </h2>
            <p className="mt-1.5 text-sm text-[#5E5952]">
              {mode === 'update'
                ? zh
                  ? '已登记会员可验证任意两项信息（姓名、邮箱、电话、微信号、WhatsApp）后查看电子会员卡并更新个人资料。'
                  : 'Already registered? Verify any 2 of your 5 details (Name, Email, Phone#, WeChat ID, WhatsApp ID) to view your Digital Membership Card & update your profile.'
                : isSec
                  ? cfg.formSubtitleZh || cfg.formSubtitleEn
                  : cfg.formSubtitleEn}
            </p>
          </div>
          <div className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#DFD9D0] bg-[#FAF8F5] p-1">
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'register'
                  ? 'bg-[#C42026] text-white shadow-xs'
                  : 'text-[#4A4640] hover:text-[#181715]'
              }`}
            >
              {zh ? '新会员登记' : 'New Registration'}
            </button>
            <button
              type="button"
              onClick={() => setMode('update')}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'update'
                  ? 'bg-[#0B4F8A] text-white shadow-xs'
                  : 'bg-[#E6F0FA] text-[#0B4F8A] ring-1 ring-[#0B4F8A]/30 hover:bg-[#0B4F8A] hover:text-white'
              }`}
            >
              <UserCog className="h-3.5 w-3.5" />
              {zh ? '更新我的资料' : 'Update My Info'}
            </button>
          </div>
        </div>

        {mode === 'register' && !submittedId && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-xs">
            <span className="font-medium text-[#1E3A5F]">
              {zh
                ? '已是老会员？请勿重复登记！点击「更新我的资料 / 电子会员卡」验证任意 2 项信息即可保留原有会员编号并更新资料。'
                : 'Already registered before? No need to re-register — click Update My Info to keep your original Membership ID, view your Digital Member Card, and update your details.'}
            </span>
            <button
              type="button"
              onClick={() => setMode('update')}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#0B4F8A] px-4 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-[#083B68] transition-colors cursor-pointer"
            >
              <UserCog className="h-3.5 w-3.5" />
              {zh ? '更新资料 / 电子会员卡 →' : 'Update My Info / Digital Card →'}
            </button>
          </div>
        )}

        {mode === 'update' ? (
          loadedProfile ? (
            <div className="mt-7 space-y-6">
              {/* Digital Membership Card */}
              <div className="overflow-hidden rounded-2xl border border-[#DFD7CC] bg-gradient-to-br from-[#C42026] via-[#B41E24] to-[#7D1216] p-5 sm:p-6 text-white shadow-sm">
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-3">
                    <div className="flex items-center gap-2.5">
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-widest text-white/80">
                          {zh ? '电子会员卡' : 'Digital Member Card'}
                        </div>
                        <div className="font-editorial text-xl font-semibold leading-tight">
                          {loadedProfile.name}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 text-xs">
                      <span className="rounded-full bg-white/15 px-3 py-1 font-mono font-semibold ring-1 ring-white/25">
                        ID: {loadedProfile.membership_id || `#${loadedProfile.id}`}
                      </span>
                      <span className="rounded-full bg-white/15 px-3 py-1 font-medium capitalize ring-1 ring-white/25">
                        {zh ? '状态' : 'Status'}: {loadedProfile.member_status}
                      </span>
                      <span className="rounded-full bg-white/15 px-3 py-1 font-medium capitalize ring-1 ring-white/25">
                        {zh ? '会费' : 'Fee'}:{' '}
                        {loadedProfile.payment_status === 'pending'
                          ? zh
                            ? '待缴'
                            : 'Unpaid'
                          : loadedProfile.payment_status}
                      </span>
                      {loadedProfile.registered_at && (
                        <span className="rounded-full bg-white/15 px-3 py-1 font-mono ring-1 ring-white/25">
                          {zh ? '入会' : 'Since'}: {loadedProfile.registered_at.slice(0, 7)}
                        </span>
                      )}
                    </div>

                    {loadedProfile.hometown && (
                      <div className="text-xs text-white/85">
                        {zh ? '籍贯' : 'Hometown'}: {loadedProfile.hometown}
                      </div>
                    )}
                  </div>

                  {updateToken && (
                    <div className="flex shrink-0 flex-col items-center gap-2 rounded-xl bg-white p-2.5 text-[#181715] shadow">
                      <img
                        src={`/api/public/registrations/card-qr.png?token=${encodeURIComponent(updateToken)}`}
                        alt="Digital Member Card QR"
                        className="h-24 w-24 object-contain"
                      />
                      <a
                        href={`/api/public/registrations/card-qr.png?token=${encodeURIComponent(updateToken)}`}
                        download={`member-${loadedProfile.membership_id || loadedProfile.id}.png`}
                        className="text-[11px] font-semibold text-[#C42026] hover:underline"
                      >
                        {zh ? '保存二维码' : 'Save Card QR'}
                      </a>
                    </div>
                  )}
                </div>
              </div>

              <form onSubmit={onSaveProfile} className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E6E1D9] bg-[#FAF8F5] px-4 py-3">
                <div className="flex flex-wrap items-center gap-2.5 text-xs">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  <span className="font-semibold text-[#181715]">
                    {zh ? '身份已验证' : 'Verified Member'}
                  </span>
                  {loadedProfile.membership_id && (
                    <span className="rounded-full bg-white px-2.5 py-0.5 font-mono font-semibold text-[#5E5952] ring-1 ring-[#E2DCD2]">
                      {loadedProfile.membership_id}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={resetUpdateFlow}
                  className="text-xs font-medium text-[#6B655D] underline hover:text-[#181715] cursor-pointer"
                >
                  {zh ? '切换其他成员' : 'Verify Another Member'}
                </button>
              </div>

              {profileErr && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {profileErr}
                </div>
              )}
              {profileSaved && (
                <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>
                    {zh
                      ? '您的会员资料已更新保存！感谢完善信息。'
                      : 'Your member profile has been updated! Thank you for keeping your details current.'}
                  </span>
                </div>
              )}

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#3A3733]">
                    {zh ? '常用姓名 *' : 'Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={editProfile.name}
                    onChange={(e) => setEditProfile((p) => ({ ...p, name: e.target.value }))}
                    className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:border-[#C42026] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3A3733]">
                    {zh ? '电子邮箱' : 'Email Address'}
                  </label>
                  <input
                    type="email"
                    value={editProfile.email}
                    onChange={(e) => setEditProfile((p) => ({ ...p, email: e.target.value }))}
                    placeholder="name@example.com"
                    className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:border-[#C42026] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3A3733]">
                    {zh ? '联系电话' : 'Phone Number'}
                  </label>
                  <input
                    type="tel"
                    value={editProfile.phone}
                    onChange={(e) => setEditProfile((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="403-000-0000"
                    className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:border-[#C42026] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3A3733]">
                    {zh ? '微信号 (WeChat ID)' : 'WeChat ID'}
                  </label>
                  <input
                    type="text"
                    value={editProfile.wechat_id}
                    onChange={(e) => setEditProfile((p) => ({ ...p, wechat_id: e.target.value }))}
                    placeholder={zh ? '请填写微信号' : 'Enter your WeChat ID'}
                    className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:border-[#C42026] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3A3733]">
                    {zh ? 'WhatsApp 账号' : 'WhatsApp ID'}
                  </label>
                  <input
                    type="text"
                    value={editProfile.whatsapp_id}
                    onChange={(e) => setEditProfile((p) => ({ ...p, whatsapp_id: e.target.value }))}
                    className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:border-[#C42026] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3A3733]">
                    {zh ? '籍贯 / 故乡' : 'Hometown (City, Province, Country)'}
                  </label>
                  <input
                    type="text"
                    value={editProfile.hometown}
                    onChange={(e) => setEditProfile((p) => ({ ...p, hometown: e.target.value }))}
                    className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:border-[#C42026] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#EFEBE4] pt-5">
                <p className="text-xs text-[#6B655D]">
                  {zh
                    ? '请至少保留一种联系方式（邮箱、电话、微信号或 WhatsApp）。'
                    : 'Please keep at least one contact method (Email, Phone#, WeChat, or WhatsApp).'}
                </p>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="inline-flex items-center gap-2 rounded-full bg-[#C42026] px-7 py-3 text-sm font-medium text-white hover:bg-[#9E181D] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <Save className="h-4 w-4" />
                  {savingProfile ? (zh ? '保存中...' : 'Saving...') : zh ? '保存更新' : 'Save Changes'}
                </button>
              </div>
            </form>
            </div>
          ) : (
            <form onSubmit={onVerifySelf} className="mt-7 space-y-5">
              {verifyErr && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {verifyErr}
                </div>
              )}

              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={verifyForm.website}
                onChange={(e) => setVerifyForm((p) => ({ ...p, website: e.target.value }))}
                className="hidden"
                aria-hidden="true"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#ECE7DF] bg-[#FAF8F5] px-4 py-3 text-xs">
                <span className="text-[#4A4640]">
                  {zh
                    ? '请在以下 5 项中填写至少 2 项已有登记信息进行身份核验：'
                    : 'Fill in any 2 (or more) of these 5 fields matching your existing record:'}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-semibold tabular-nums ${
                    filledVerifyCount >= 2
                      ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                      : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                  }`}
                >
                  {filledVerifyCount} / 2 {zh ? '项已填写' : 'entered'}
                </span>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#3A3733]">
                    {zh ? '常用姓名' : 'Name'}
                  </label>
                  <input
                    type="text"
                    value={verifyForm.name}
                    onChange={(e) => setVerifyForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder={zh ? '例如：张三 / Alex Zhang' : 'e.g., Alex Zhang'}
                    className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:border-[#C42026] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3A3733]">
                    {zh ? '电子邮箱' : 'Email Address'}
                  </label>
                  <input
                    type="email"
                    value={verifyForm.email}
                    onChange={(e) => setVerifyForm((p) => ({ ...p, email: e.target.value }))}
                    placeholder="name@example.com"
                    className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:border-[#C42026] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3A3733]">
                    {zh ? '联系电话' : 'Phone Number'}
                  </label>
                  <input
                    type="tel"
                    value={verifyForm.phone}
                    onChange={(e) => setVerifyForm((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="403-000-0000"
                    className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:border-[#C42026] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3A3733]">
                    {zh ? '微信号 (WeChat ID)' : 'WeChat ID'}
                  </label>
                  <input
                    type="text"
                    value={verifyForm.wechat_id}
                    onChange={(e) => setVerifyForm((p) => ({ ...p, wechat_id: e.target.value }))}
                    className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:border-[#C42026] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3A3733]">
                    {zh ? 'WhatsApp 账号' : 'WhatsApp ID'}
                  </label>
                  <input
                    type="text"
                    value={verifyForm.whatsapp_id}
                    onChange={(e) => setVerifyForm((p) => ({ ...p, whatsapp_id: e.target.value }))}
                    className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:border-[#C42026] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#EFEBE4] pt-5">
                <p className="text-xs text-[#6B655D]">
                  {zh
                    ? '若登记记录不足两项信息，请联系同乡会微信管理员获取专属一键更新链接。'
                    : 'If your record has fewer than 2 fields on file, ask an Association admin on WeChat for a 1-click update link.'}
                </p>
                <button
                  type="submit"
                  disabled={verifying || filledVerifyCount < 2}
                  className="inline-flex items-center gap-2 rounded-full bg-[#C42026] px-7 py-3 text-sm font-medium text-white hover:bg-[#9E181D] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <ShieldCheck className="h-4 w-4" />
                  {verifying
                    ? zh
                      ? '核验中...'
                      : 'Verifying...'
                    : zh
                      ? '核验并读取资料'
                      : 'Verify & Load My Info'}
                </button>
              </div>
            </form>
          )
        ) : submittedId ? (
          <div className="py-10 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
            <h3 className="mt-4 font-editorial text-2xl font-semibold text-[#181715]">
              {zh ? '欢迎加入！登记已完成' : 'Welcome! Registration Complete'}
            </h3>
            <p className="mx-auto mt-2 max-w-lg text-sm text-[#5E5952]">
              {zh
                ? `您的登记信息已保存（编号 #${submittedId}）。如选择 E-transfer 缴费，请发送至 ${financeEmail} 并备注您的姓名。`
                : `Your registration has been recorded (Reference #${submittedId}). If paying by E-transfer, please send to ${financeEmail} with your name in the note.`}
            </p>
            <button
              type="button"
              onClick={() => {
                setSubmittedId(null);
                setForm({
                  name: '',
                  email: '',
                  phone: '',
                  wechat_id: '',
                  whatsapp_id: '',
                  hometown: '',
                  address: '',
                  payment_method: defaultPayment,
                  notes: '',
                  website: '',
                });
              }}
              className="mt-6 rounded-full border border-[#DDD7CE] px-5 py-2 text-sm font-medium text-[#181715] hover:border-[#181715] cursor-pointer"
            >
              {zh ? '登记另一位成员' : 'Register Another Member'}
            </button>
          </div>
        ) : null}
        {mode === 'register' && !submittedId && (
          <form onSubmit={onSubmit} className="mt-7 space-y-5">
            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            {/* Honeypot hidden field */}
            <input
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={form.website}
              onChange={(e) => update('website', e.target.value)}
              className="hidden"
              aria-hidden="true"
            />

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#3A3733]">
                  {zh ? '常用姓名 *' : 'Name (Daily Name) *'}
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => update('name', e.target.value)}
                  placeholder={zh ? '例如：张三 / Alex Zhang' : 'e.g., Alex Zhang'}
                  className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:border-[#C42026] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3A3733]">
                  {zh ? '电子邮箱 *' : 'Email Address *'}
                </label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => update('email', e.target.value)}
                  placeholder="name@example.com"
                  className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:border-[#C42026] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3A3733]">
                  {zh ? '联系电话 *' : 'Phone Number *'}
                </label>
                <input
                  type="tel"
                  required
                  value={form.phone}
                  onChange={(e) => update('phone', e.target.value)}
                  placeholder="403-000-0000"
                  className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:border-[#C42026] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3A3733]">
                  {zh ? '微信号 (WeChat ID)' : 'WeChat ID'}
                </label>
                <input
                  type="text"
                  value={form.wechat_id}
                  onChange={(e) => update('wechat_id', e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:border-[#C42026] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3A3733]">
                  {zh ? 'WhatsApp 账号' : 'WhatsApp ID'}
                </label>
                <input
                  type="text"
                  value={form.whatsapp_id}
                  onChange={(e) => update('whatsapp_id', e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:border-[#C42026] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3A3733]">
                  {zh ? '籍贯 / 故乡（城市、省份）' : 'Hometown (City, Province, Country)'}
                </label>
                <input
                  type="text"
                  value={form.hometown}
                  onChange={(e) => update('hometown', e.target.value)}
                  placeholder={zh ? '例如：城市、省份' : 'e.g., City, Province / State'}
                  className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:border-[#C42026] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3A3733]">
                {zh
                  ? '年度会费方式（$20/家庭 或 $10/人，已缴费或捐赠可选择对应项）'
                  : 'Annual Membership Fee ($20/family or $10/person)'}
              </label>
              <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
                {paymentOptions.map((opt) => {
                  const selected = form.payment_method === opt.value;
                  return (
                    <label
                      key={opt.value}
                      className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm cursor-pointer transition-colors ${
                        selected
                          ? 'border-[#C42026] bg-[#FDF6F6] text-[#181715]'
                          : 'border-[#E2DCD2] bg-[#FAF8F5] text-[#4A4640] hover:border-[#C7BEB2]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="payment_method"
                        value={opt.value}
                        checked={selected}
                        onChange={(e) => update('payment_method', e.target.value)}
                        className="accent-[#C42026]"
                      />
                      <span>{isSec ? opt.zh || opt.en : opt.en}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#EFEBE4] pt-5">
              <p className="text-xs text-[#6B655D]">
                {zh
                  ? '您的信息仅用于同乡会内部联络，绝不向第三方公开。'
                  : 'Your details are stored privately for Association contact only.'}
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-full bg-[#C42026] px-7 py-3 text-sm font-medium text-white hover:bg-[#9E181D] disabled:opacity-60 transition-colors cursor-pointer"
              >
                <Send className="h-4 w-4" />
                {submitting ? (zh ? '提交中...' : 'Submitting...') : zh ? '提交登记' : 'Submit Registration'}
              </button>
            </div>
          </form>
        )}
        {cfg.contactEmail && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[#EFEBE4] pt-4 text-xs text-[#6B655D]">
            <span>
              {zh ? '需要帮助或会籍咨询？请联系：' : 'Need help with membership or your Digital Card? Contact:'}
            </span>
            <a
              href={`mailto:${cfg.contactEmail}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#DFD9D0] px-3.5 py-1.5 text-xs font-medium text-[#3A3733] hover:border-[#C42026] hover:text-[#C42026]"
            >
              <Mail className="h-3.5 w-3.5" />
              {cfg.contactEmail}
            </a>
          </div>
        )}
      </section>
    </div>
  );
}
