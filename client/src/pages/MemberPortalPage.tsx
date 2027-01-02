import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Calendar,
  CheckCircle2,
  CreditCard,
  Download,
  ExternalLink,
  IdCard,
  LogOut,
  Mail,
  Pencil,
  Save,
  ShieldCheck,
} from 'lucide-react';
import { api, type MemberPortalOverview, type SiteData } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { getClientBrand } from '../lib/brand';

interface MemberPortalPageProps {
  site: SiteData | null;
}

export function MemberPortalPage({ site }: MemberPortalPageProps) {
  const { isZh } = useI18n();
  const brand = getClientBrand(site?.settings);
  const [searchParams, setSearchParams] = useSearchParams();
  const urlToken = searchParams.get('token') || '';

  const [token, setToken] = useState(urlToken);
  const [overview, setOverview] = useState<MemberPortalOverview | null>(null);
  const [tab, setTab] = useState<'card' | 'profile' | 'receipts' | 'rsvps' | 'newsletters'>('card');
  const [cardTheme, setCardTheme] = useState<'rockies' | 'crimson' | 'maple'>(() => {
    try {
      const saved = localStorage.getItem('member_card_theme');
      if (saved === 'crimson' || saved === 'maple' || saved === 'rockies') return saved;
    } catch {
      // ignore storage access errors
    }
    return 'maple';
  });
  const [loading, setLoading] = useState(Boolean(urlToken));
  const [error, setError] = useState('');
  const [prefSaving, setPrefSaving] = useState(false);
  const [downloadingCard, setDownloadingCard] = useState(false);

  const loadImage = (src: string): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Failed to load ${src}`));
      img.src = src;
    });

  const handleDownloadCardPng = async () => {
    if (!overview) return;
    setDownloadingCard(true);
    try {
      const W = 1028;
      const H = 648;
      const R = 36;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Clip to rounded credit-card rectangle
      ctx.beginPath();
      ctx.roundRect(0, 0, W, H, R);
      ctx.clip();

      const drawCover = (img: HTMLImageElement, alignX = 0.5) => {
        const scale = Math.max(W / img.naturalWidth, H / img.naturalHeight);
        const dw = img.naturalWidth * scale;
        const dh = img.naturalHeight * scale;
        const dx = (W - dw) * alignX;
        const dy = (H - dh) * 0.5;
        ctx.drawImage(img, dx, dy, dw, dh);
      };

      if (cardTheme === 'crimson') {
        const g = ctx.createLinearGradient(0, 0, W, H);
        g.addColorStop(0, '#C42026');
        g.addColorStop(0.5, '#A91B20');
        g.addColorStop(1, '#7D1216');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      } else {
        ctx.fillStyle = cardTheme === 'maple' ? '#4A2218' : '#6B3A40';
        ctx.fillRect(0, 0, W, H);
        const bgSrc = cardTheme === 'maple' ? '/maple_leaf_card_bg.jpg' : '/rocky_mountains_card_bg.jpg?v=2';
        try {
          const bgImg = await loadImage(bgSrc);
          ctx.save();
          ctx.filter = 'brightness(1.05)';
          drawCover(bgImg, cardTheme === 'maple' ? 1 : 0.5);
          ctx.restore();
        } catch {
          // fallback to solid fill if image fails
        }
        const scrim = ctx.createLinearGradient(0, 0, W, 0);
        if (cardTheme === 'maple') {
          scrim.addColorStop(0, 'rgba(59, 23, 16, 0.70)');
          scrim.addColorStop(0.5, 'rgba(59, 23, 16, 0.32)');
          scrim.addColorStop(1, 'rgba(59, 23, 16, 0)');
        } else {
          scrim.addColorStop(0, 'rgba(94, 35, 43, 0.55)');
          scrim.addColorStop(0.5, 'rgba(94, 35, 43, 0.22)');
          scrim.addColorStop(1, 'rgba(94, 35, 43, 0)');
        }
        ctx.fillStyle = scrim;
        ctx.fillRect(0, 0, W, H);
      }

      // Header text
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
      ctx.shadowBlur = 6;
      ctx.shadowOffsetY = 2;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.font = '600 22px system-ui, -apple-system, sans-serif';
      ctx.fillText('DIGITAL MEMBER CARD', 54, 80);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '600 40px Georgia, "Times New Roman", serif';
      const titleText = isZh ? brand.siteNameZh : brand.siteName;
      ctx.fillText(titleText, 54, 134, 710);
      ctx.restore();

      // Tier pill badge
      const tierLabel = `Tier ${overview.member.tier}`;
      ctx.font = '600 24px system-ui, -apple-system, sans-serif';
      const pillW = Math.max(116, ctx.measureText(tierLabel).width + 44);
      const pillH = 44;
      const pillX = W - 54 - pillW;
      const pillY = 54;
      ctx.fillStyle = 'rgba(142, 36, 41, 0.85)';
      ctx.beginPath();
      ctx.roundRect(pillX, pillY, pillW, pillH, 22);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tierLabel, pillX + pillW / 2, pillY + pillH / 2 + 1);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';

      // QR code container + QR PNG
      const qrBoxSize = 236;
      const qrX = 54;
      const qrY = H - 54 - qrBoxSize;
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.25)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(qrX, qrY, qrBoxSize, qrBoxSize, 22);
      ctx.fill();
      ctx.restore();

      try {
        const qrImg = await loadImage(overview.cardQrUrl);
        ctx.drawImage(qrImg, qrX + 12, qrY + 12, qrBoxSize - 24, qrBoxSize - 24);
      } catch {
        // leave white box if QR fails
      }

      // Member details next to QR
      const infoX = qrX + qrBoxSize + 36;
      let infoY = qrY + 78;
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 6;
      ctx.shadowOffsetY = 2;
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '600 36px system-ui, -apple-system, sans-serif';
      ctx.fillText(overview.member.name, infoX, infoY, W - infoX - 54);

      infoY += 42;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.font = '500 25px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(`ID: ${overview.member.membership_id || 'Pending'}`, infoX, infoY);

      infoY += 36;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.font = '500 24px system-ui, -apple-system, sans-serif';
      const statusCap = overview.member.payment_status
        ? overview.member.payment_status.charAt(0).toUpperCase() + overview.member.payment_status.slice(1)
        : '';
      ctx.fillText(`Status: ${statusCap}`, infoX, infoY);

      if (overview.member.membership_expires_at) {
        infoY += 34;
        ctx.fillText(`Expires: ${overview.member.membership_expires_at}`, infoX, infoY);
      }
      ctx.restore();

      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const safeShort = (brand.shortName || 'WCHA').replace(/[^a-zA-Z0-9_-]+/g, '');
      const safeId = (overview.member.membership_id || overview.member.name || 'member')
        .replace(/[^a-zA-Z0-9_-]+/g, '-');
      a.href = url;
      a.download = `Member-Card-${safeShort}#${safeId}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setDownloadingCard(false);
    }
  };

  const selectCardTheme = (next: 'rockies' | 'crimson' | 'maple') => {
    setCardTheme(next);
    try {
      localStorage.setItem('member_card_theme', next);
    } catch {
      // ignore storage access errors
    }
  };

  // Inline Edit Profile form
  const [profileForm, setProfileForm] = useState({
    name: '',
    email: '',
    phone: '',
    wechat_id: '',
    whatsapp_id: '',
    hometown: '',
    address: '',
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [profileErr, setProfileErr] = useState('');

  // 2-of-5 verification form
  const [verifyForm, setVerifyForm] = useState({
    name: '',
    email: '',
    phone: '',
    wechat_id: '',
    whatsapp_id: '',
  });
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    if (!token) return;
    let active = true;
    setLoading(true);
    setError('');
    api
      .getMemberPortalOverview(token)
      .then((res) => {
        if (active) {
          setOverview(res);
          setProfileForm({
            name: res.member.name || '',
            email: res.member.email || '',
            phone: res.member.phone || '',
            wechat_id: res.member.wechat_id || '',
            whatsapp_id: res.member.whatsapp_id || '',
            hometown: res.member.hometown || '',
            address: res.member.address || '',
          });
        }
      })
      .catch((err) => {
        if (active) {
          setOverview(null);
          setToken('');
          setSearchParams({}, { replace: true });
          setError(err instanceof Error ? err.message : 'Unable to load member dashboard.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setVerifying(true);
    try {
      const res = await api.verifySelfMember(verifyForm);
      setToken(res.token);
      setSearchParams({ token: res.token }, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed. Please enter at least 2 matching fields.');
    } finally {
      setVerifying(false);
    }
  };

  const handleToggleOptOut = async () => {
    if (!overview || !token) return;
    setPrefSaving(true);
    try {
      const next = !overview.member.email_opt_out;
      const res = await api.updateMemberPortalPreferences(token, next);
      setOverview({
        ...overview,
        member: { ...overview.member, email_opt_out: res.email_opt_out },
      });
    } finally {
      setPrefSaving(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!overview || !token) return;
    setProfileSaving(true);
    setProfileSaved(false);
    setProfileErr('');
    try {
      const res = await api.saveSelfUpdateProfile({
        token,
        ...profileForm,
      });
      setOverview({
        ...overview,
        member: {
          ...overview.member,
          name: res.member.name || profileForm.name,
          email: res.member.email || '',
          phone: res.member.phone || '',
          wechat_id: res.member.wechat_id || '',
          whatsapp_id: res.member.whatsapp_id || '',
          hometown: res.member.hometown || '',
          address: profileForm.address,
        },
      });
      setProfileSaved(true);
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleSignOut = () => {
    setToken('');
    setOverview(null);
    setSearchParams({}, { replace: true });
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 lg:py-8">
      {!overview ? (
        <div className="mx-auto max-w-xl rounded-2xl border border-[#E5E0D8] bg-white p-6 sm:p-8 shadow-xs space-y-5">
          <div className="text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C42026]/10 px-3 py-1 text-xs font-semibold text-[#C42026]">
              <ShieldCheck className="h-3.5 w-3.5" />
              {isZh ? '会员自助中心' : 'Member Self-Service Portal'}
            </span>
            <h1 className="mt-3 font-editorial text-3xl font-semibold text-[#181715]">
              {isZh ? '查看我的会员卡、收据与活动' : 'Access Your Member Dashboard'}
            </h1>
            <p className="mt-2 text-sm text-[#5E5952]">
              {isZh
                ? '请输入以下任意两项与登记信息匹配的资料以验证身份：'
                : 'Enter any 2 matching fields from your membership registration to view your Digital Member Card, receipts, and event RSVPs.'}
            </p>
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
              {error}
            </div>
          )}

          {loading ? (
            <div className="py-8 text-center text-sm text-[#6B655D]">Loading your dashboard...</div>
          ) : (
            <form onSubmit={handleVerify} className="space-y-3.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={verifyForm.name}
                  onChange={(e) => setVerifyForm({ ...verifyForm, name: e.target.value })}
                  placeholder={isZh ? '姓名 (Name)' : 'Full Name'}
                  className="rounded-xl border border-[#DDD7CE] px-3.5 py-2.5 text-sm outline-none focus:border-[#C42026]"
                />
                <input
                  type="email"
                  value={verifyForm.email}
                  onChange={(e) => setVerifyForm({ ...verifyForm, email: e.target.value })}
                  placeholder={isZh ? '电子邮箱 (Email)' : 'Email Address'}
                  className="rounded-xl border border-[#DDD7CE] px-3.5 py-2.5 text-sm outline-none focus:border-[#C42026]"
                />
                <input
                  type="text"
                  value={verifyForm.phone}
                  onChange={(e) => setVerifyForm({ ...verifyForm, phone: e.target.value })}
                  placeholder={isZh ? '手机号码 (Phone)' : 'Phone Number'}
                  className="rounded-xl border border-[#DDD7CE] px-3.5 py-2.5 text-sm outline-none focus:border-[#C42026]"
                />
                <input
                  type="text"
                  value={verifyForm.wechat_id}
                  onChange={(e) => setVerifyForm({ ...verifyForm, wechat_id: e.target.value })}
                  placeholder={isZh ? '微信号 (WeChat ID)' : 'WeChat ID'}
                  className="rounded-xl border border-[#DDD7CE] px-3.5 py-2.5 text-sm outline-none focus:border-[#C42026]"
                />
              </div>
              <input
                type="text"
                value={verifyForm.whatsapp_id}
                onChange={(e) => setVerifyForm({ ...verifyForm, whatsapp_id: e.target.value })}
                placeholder={isZh ? 'WhatsApp 号码 (WhatsApp ID)' : 'WhatsApp ID'}
                className="w-full rounded-xl border border-[#DDD7CE] px-3.5 py-2.5 text-sm outline-none focus:border-[#C42026]"
              />
              <button
                type="submit"
                disabled={verifying}
                className="w-full rounded-xl bg-[#C42026] py-3 text-sm font-semibold text-white hover:bg-[#9E181D] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {verifying
                  ? isZh
                    ? '验证中...'
                    : 'Verifying...'
                  : isZh
                    ? '验证并进入会员中心'
                    : 'Verify & Open Member Dashboard'}
              </button>
            </form>
          )}

          <div className="border-t border-[#EFEBE4] pt-4 text-center text-xs text-[#7B746B]">
            {isZh ? '还不是会员？' : 'Not a member yet?'}{' '}
            <Link to="/page/members" className="font-semibold text-[#C42026] hover:underline">
              {isZh ? '立即在线加入 →' : 'Register on Join Us →'}
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Member Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5E0D8] bg-white px-5 py-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#C42026]/10 px-2.5 py-0.5 text-xs font-semibold text-[#C42026]">
                  {overview.member.membership_id ? `#${overview.member.membership_id}` : 'Member'}
                </span>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                  Tier {overview.member.tier}
                </span>
                {overview.member.membership_expires_at && (
                  <span className="rounded-full bg-[#F5F2EC] px-2.5 py-0.5 text-xs font-medium text-[#5E5952]">
                    {isZh ? `有效期至 ${overview.member.membership_expires_at}` : `Valid through ${overview.member.membership_expires_at}`}
                  </span>
                )}
              </div>
              <h1 className="mt-1.5 font-editorial text-2xl font-semibold text-[#181715]">
                {overview.member.name}
              </h1>
              <p className="text-xs text-[#6B655D]">
                {overview.member.email || overview.member.phone} · {isZh ? brand.siteNameZh : brand.siteName}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD7CE] bg-white px-3.5 py-2 text-xs font-medium text-[#5E5952] hover:border-[#181715] cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                {isZh ? '退出' : 'Sign Out'}
              </button>
            </div>
          </div>

          {/* Sub-tabs */}
          <div className="flex flex-wrap gap-1.5 sm:gap-2">
            {(
              [
                { id: 'card', label: isZh ? '电子会员卡' : 'Digital Card', icon: IdCard },
                { id: 'profile', label: isZh ? '修改资料' : 'Edit Profile', icon: Pencil },
                { id: 'receipts', label: `${isZh ? '缴费收据' : 'Receipts'} (${overview.receipts.length})`, icon: CreditCard },
                { id: 'rsvps', label: `${isZh ? '活动报名' : 'Event RSVPs'} (${overview.rsvps.length})`, icon: Calendar },
                { id: 'newsletters', label: isZh ? '邮件通讯' : 'Newsletters', icon: Mail },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 sm:px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#C42026] text-white'
                      : 'border border-[#E5E0D8] bg-white text-[#4A453E] hover:border-[#181715]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* TAB 1: Digital Card & Card Theme Selector */}
          {tab === 'card' && (
            <div className="grid gap-6 md:grid-cols-2 items-stretch">
              <div className="flex w-full max-w-[460px] flex-col gap-3">
              <div
                className={`relative aspect-[85.6/53.98] w-full overflow-hidden rounded-2xl p-5 sm:p-6 text-white shadow-lg flex flex-col justify-between ring-1 ring-black/10 ${
                  cardTheme === 'crimson'
                    ? 'bg-gradient-to-br from-[#C42026] via-[#A91B20] to-[#7D1216]'
                    : cardTheme === 'maple'
                      ? 'bg-[#4A2218]'
                      : 'bg-[#6B3A40]'
                }`}
              >
                {cardTheme === 'rockies' && (
                  <>
                    <img
                      src="/rocky_mountains_card_bg.jpg?v=2"
                      alt=""
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center brightness-105"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#5E232B]/55 via-[#5E232B]/22 to-transparent"
                    />
                  </>
                )}

                {cardTheme === 'maple' && (
                  <>
                    <img
                      src="/maple_leaf_card_bg.jpg"
                      alt=""
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right brightness-105"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#3B1710]/70 via-[#3B1710]/32 to-transparent"
                    />
                  </>
                )}

                <div className="relative z-10 flex items-start justify-between gap-3 drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]">
                  <div>
                    <div className="text-[11px] font-medium uppercase tracking-widest text-white/90">
                      Digital Member Card
                    </div>
                    <div className="mt-1 font-editorial text-xl font-semibold text-white">
                      {isZh ? brand.siteNameZh : brand.siteName}
                    </div>
                  </div>
                  <span className="rounded-full bg-[#8E2429]/85 px-2.5 py-0.5 text-xs font-semibold text-white ring-1 ring-white/25 backdrop-blur-xs">
                    Tier {overview.member.tier}
                  </span>
                </div>
                <div className="relative z-10 flex items-center gap-4">
                  <img
                    src={overview.cardQrUrl}
                    alt="Member Card QR"
                    className="h-28 w-28 shrink-0 rounded-xl bg-white p-1.5 shadow-md ring-1 ring-black/15"
                  />
                  <div className="space-y-1 text-sm drop-shadow-[0_1px_2px_rgba(0,0,0,0.55)]">
                    <div className="font-semibold text-base text-white">{overview.member.name}</div>
                    <div className="font-mono text-xs text-white/95">
                      ID: {overview.member.membership_id || 'Pending'}
                    </div>
                    <div className="text-xs text-white/90 capitalize">
                      Status: {overview.member.payment_status}
                    </div>
                    {overview.member.membership_expires_at && (
                      <div className="text-xs text-white/90">
                        Expires: {overview.member.membership_expires_at}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Member Courtesy & Quick Tips */}
              <div className="flex flex-1 flex-col justify-center rounded-xl border border-[#E5E0D8] bg-[#FAF8F5] px-4 py-3 text-xs text-[#5E5952] space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-semibold text-[#181715]">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#C42026] shrink-0" />
                    {isZh ? '电子会员卡使用提示' : 'How to Use Your Digital Card'}
                  </div>
                  <button
                    type="button"
                    disabled={downloadingCard}
                    onClick={handleDownloadCardPng}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#0B4F8A] px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-[#083B68] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {downloadingCard
                      ? isZh
                        ? '生成中...'
                        : 'Saving...'
                      : isZh
                        ? '保存为 PNG'
                        : 'Save PNG'}
                  </button>
                </div>
                <ul className="space-y-1 pl-4 list-disc text-[11px] text-[#6B655D]">
                  <li className="truncate">
                    {isZh
                      ? '活动现场出示二维码，快速签到享会员礼遇。'
                      : 'Show QR at events for fast check-in & perks.'}
                  </li>
                  <li className="truncate">
                    {isZh
                      ? '点击「保存为 PNG」存至电脑或手机，随时离线使用。'
                      : 'Click Save PNG to store on PC or phone offline.'}
                  </li>
                </ul>
              </div>
              </div>

              <div className="flex flex-col justify-between rounded-2xl border border-[#E5E0D8] bg-white p-6 space-y-4">
                <div>
                  <div className="font-editorial text-lg font-semibold text-[#181715]">
                    {isZh ? '会员卡背景风格' : 'Card Background Style'}
                  </div>
                  <p className="mt-1 text-xs text-[#6B655D]">
                    {isZh
                      ? '选择您喜爱的电子会员卡主题背景，系统会自动记住您的选择。'
                      : 'Choose your preferred Digital Member Card backdrop. Your choice is saved on this device.'}
                  </p>
                </div>

                <div className="grid gap-2.5">
                  {(
                    [
                      {
                        id: 'maple',
                        label: isZh ? '加拿大秋日枫叶' : 'Canadian Maple Leaf',
                        sub: isZh ? '阳光透射的秋日红枫摄影' : 'Sunlit autumn sugar maple leaves',
                        previewImg: '/maple_leaf_card_bg.jpg',
                      },
                      {
                        id: 'rockies',
                        label: isZh ? '落基山脉 · 梦莲湖' : 'Rocky Mountains',
                        sub: isZh ? '班夫国家公园经典山湖风光' : 'Banff Moraine Lake & Ten Peaks',
                        previewImg: '/rocky_mountains_card_bg.jpg?v=2',
                      },
                      {
                        id: 'crimson',
                        label: isZh ? '经典湘情绯红' : 'Heritage Crimson',
                        sub: isZh ? '协会标志性经典红底渐变' : 'Classic association crimson gradient',
                        previewImg: null,
                      },
                    ] as const
                  ).map((opt) => {
                    const selected = cardTheme === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => selectCardTheme(opt.id)}
                        className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                          selected
                            ? 'border-[#C42026] bg-[#FDF4F4] ring-1 ring-[#C42026]/20'
                            : 'border-[#E5E0D8] bg-[#FAF8F5] hover:border-[#181715]'
                        }`}
                      >
                        {opt.previewImg ? (
                          <img
                            src={opt.previewImg}
                            alt={opt.label}
                            className="h-11 w-16 shrink-0 rounded-lg object-cover ring-1 ring-black/10"
                          />
                        ) : (
                          <span className="h-11 w-16 shrink-0 rounded-lg bg-gradient-to-br from-[#C42026] via-[#A91B20] to-[#7D1216] ring-1 ring-black/10" />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-[#181715]">{opt.label}</div>
                          <div className="truncate text-[11px] text-[#6B655D]">{opt.sub}</div>
                        </div>
                        {selected && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#C42026]" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Edit Profile */}
          {tab === 'profile' && (
            <form
              onSubmit={handleSaveProfile}
              className="rounded-2xl border border-[#E5E0D8] bg-white p-6 sm:p-7 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-editorial text-lg font-semibold text-[#181715]">
                    {isZh ? '更新会员个人资料' : 'Update Member Profile'}
                  </h2>
                  <p className="text-xs text-[#6B655D]">
                    {isZh
                      ? '修改联系方式与地址，原有会员编号与缴费记录保持不变。'
                      : 'Update your contact details & address. Your Membership ID and payment history stay untouched.'}
                  </p>
                </div>
                {profileSaved && (
                  <div className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    {isZh ? '个人资料已保存！' : 'Profile updated!'}
                  </div>
                )}
              </div>

              {profileErr && (
                <div className="rounded-xl bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700">
                  {profileErr}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">
                    {isZh ? '姓名 *' : 'Full Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={profileForm.name}
                    onChange={(e) => {
                      setProfileForm({ ...profileForm, name: e.target.value });
                      setProfileSaved(false);
                    }}
                    className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">
                    {isZh ? '电子邮箱' : 'Email Address'}
                  </label>
                  <input
                    type="email"
                    value={profileForm.email}
                    onChange={(e) => {
                      setProfileForm({ ...profileForm, email: e.target.value });
                      setProfileSaved(false);
                    }}
                    className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">
                    {isZh ? '手机号码' : 'Phone Number'}
                  </label>
                  <input
                    type="text"
                    value={profileForm.phone}
                    onChange={(e) => {
                      setProfileForm({ ...profileForm, phone: e.target.value });
                      setProfileSaved(false);
                    }}
                    className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">
                    {isZh ? '微信号' : 'WeChat ID'}
                  </label>
                  <input
                    type="text"
                    value={profileForm.wechat_id}
                    onChange={(e) => {
                      setProfileForm({ ...profileForm, wechat_id: e.target.value });
                      setProfileSaved(false);
                    }}
                    className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">
                    {isZh ? 'WhatsApp 号码' : 'WhatsApp ID'}
                  </label>
                  <input
                    type="text"
                    value={profileForm.whatsapp_id}
                    onChange={(e) => {
                      setProfileForm({ ...profileForm, whatsapp_id: e.target.value });
                      setProfileSaved(false);
                    }}
                    className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">
                    {isZh ? '湖南籍贯' : 'Hometown (Hunan)'}
                  </label>
                  <input
                    type="text"
                    value={profileForm.hometown}
                    onChange={(e) => {
                      setProfileForm({ ...profileForm, hometown: e.target.value });
                      setProfileSaved(false);
                    }}
                    className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-2">
                  <label className="block text-xs font-medium text-[#4A4640]">
                    {isZh ? '居住地址' : 'Residential Address'}
                  </label>
                  <input
                    type="text"
                    value={profileForm.address}
                    onChange={(e) => {
                      setProfileForm({ ...profileForm, address: e.target.value });
                      setProfileSaved(false);
                    }}
                    className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>
                <div className="flex items-end justify-end sm:col-span-2 lg:col-span-1">
                  <button
                    type="submit"
                    disabled={profileSaving}
                    className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#C42026] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#9E181D] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <Save className="h-4 w-4" />
                    {profileSaving
                      ? isZh
                        ? '正在保存...'
                        : 'Saving...'
                      : isZh
                        ? '保存修改'
                        : 'Save Changes'}
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* TAB 3: Receipts */}
          {tab === 'receipts' && (
            <div className="rounded-2xl border border-[#E5E0D8] bg-white overflow-hidden">
              {overview.receipts.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#6B655D]">
                  {isZh ? '暂无已记录的电子收据。' : 'No payment receipts recorded yet.'}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#FAF8F5] text-[11px] uppercase tracking-wider text-[#7B746B]">
                      <tr>
                        <th className="px-4 py-3">Receipt #</th>
                        <th className="px-4 py-3">Date</th>
                        <th className="px-4 py-3">Type</th>
                        <th className="px-4 py-3">Amount</th>
                        <th className="px-4 py-3 text-right">PDF</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFEBE4]">
                      {overview.receipts.map((tx) => (
                        <tr key={tx.id}>
                          <td className="px-4 py-3 font-mono font-semibold">{tx.receipt_number}</td>
                          <td className="px-4 py-3 tabular-nums text-[#5E5952]">{(tx.paid_at || tx.created_at).slice(0, 10)}</td>
                          <td className="px-4 py-3 capitalize">{tx.kind}</td>
                          <td className="px-4 py-3 font-semibold tabular-nums">
                            ${(tx.amount_cents / 100).toFixed(2)} {tx.currency}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <a
                              href={`/api/public/receipts/${encodeURIComponent(tx.receipt_number)}/print`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg border border-[#DDD7CE] px-2.5 py-1 text-[11px] font-medium hover:border-[#C42026] hover:text-[#C42026]"
                            >
                              Print / PDF
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: Event RSVPs */}
          {tab === 'rsvps' && (
            <div className="space-y-3">
              {overview.rsvps.length === 0 ? (
                <div className="rounded-2xl border border-[#E5E0D8] bg-white p-8 text-center text-sm text-[#6B655D]">
                  {isZh ? '您还没有活动报名记录。' : 'No event RSVPs found for your email or phone.'}
                </div>
              ) : (
                overview.rsvps.map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E5E0D8] bg-white p-5"
                  >
                    <div>
                      <div className="font-semibold text-[#181715]">
                        {isZh && r.event_title_zh ? r.event_title_zh : r.event_title}
                      </div>
                      <div className="mt-1 text-xs text-[#6B655D]">
                        {r.event_date || r.created_at.slice(0, 10)} · {r.guests} guest{r.guests === 1 ? '' : 's'}
                        {r.venue ? ` · ${r.venue}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {r.checked_in_at && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" />
                          Checked In
                        </span>
                      )}
                      {r.receipt_number && (
                        <a
                          href={`/api/public/receipts/${encodeURIComponent(r.receipt_number)}/print`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-[#DDD7CE] px-2.5 py-1 text-xs font-medium hover:border-[#C42026]"
                        >
                          Receipt
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 5: Newsletters */}
          {tab === 'newsletters' && (
            <div className="rounded-2xl border border-[#E5E0D8] bg-white p-6 sm:p-7 space-y-4">
              <div className="flex items-center gap-2 font-editorial text-xl font-semibold text-[#181715]">
                <Mail className="h-5 w-5 text-[#C42026]" />
                {isZh ? '邮件通讯订阅设置' : 'Newsletter Preferences'}
              </div>
              <p className="text-xs text-[#6B655D] leading-relaxed">
                {isZh
                  ? '控制是否接收协会活动通知、节庆邀请与季度简报邮件。重要会员账户通知不受影响。'
                  : 'Choose whether to receive community newsletters, festival invitations, and event announcements by email. Essential membership notices are unaffected.'}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#ECE6DD] bg-[#FAF8F5] px-5 py-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-block h-2.5 w-2.5 rounded-full ${
                        overview.member.email_opt_out ? 'bg-stone-400' : 'bg-emerald-500'
                      }`}
                    />
                    <span className="text-sm font-semibold text-[#181715]">
                      {overview.member.email_opt_out
                        ? isZh
                          ? '已退订社区邮件简报'
                          : 'Unsubscribed from newsletters'
                        : isZh
                          ? '已订阅社区邮件简报'
                          : 'Subscribed to newsletters'}
                    </span>
                  </div>
                  <div className="text-xs text-[#6B655D]">
                    {overview.member.email || (isZh ? '尚未填写电子邮箱' : 'No email address on file')}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={prefSaving}
                  onClick={handleToggleOptOut}
                  className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
                    overview.member.email_opt_out
                      ? 'bg-[#C42026] text-white hover:bg-[#9E181D]'
                      : 'border border-[#DDD7CE] bg-white text-[#181715] hover:border-[#C42026] hover:text-[#C42026]'
                  }`}
                >
                  {prefSaving
                    ? isZh
                      ? '保存中...'
                      : 'Updating...'
                    : overview.member.email_opt_out
                      ? isZh
                        ? '重新订阅邮件'
                        : 'Re-subscribe'
                      : isZh
                        ? '退订邮件'
                        : 'Unsubscribe'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
