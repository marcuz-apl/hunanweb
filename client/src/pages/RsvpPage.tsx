import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, CheckCircle2, Lock, Send, Users } from 'lucide-react';
import { api, type Announcement } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { getAnnouncementCategoryDisplay } from '../components/AnnouncementBell';
import { VenueMapLink } from '../components/VenueMapLink';

export function RsvpPage() {
  const { id } = useParams();
  const { isZh: zh, lang } = useI18n();
  const isSec = lang === 'zh';

  const [event, setEvent] = useState<Announcement | null>(null);
  const [expired, setExpired] = useState(false);
  const [attendingGuests, setAttendingGuests] = useState(0);
  const [spotsRemaining, setSpotsRemaining] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState('');

  const [form, setForm] = useState({
    name: '',
    guests: '1',
    email: '',
    wechat_id: '',
    whatsapp_id: '',
    phone: '',
    note: '',
    website: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitErr, setSubmitErr] = useState('');
  const [submittedId, setSubmittedId] = useState<number | null>(null);

  const annId = Number(id);

  useEffect(() => {
    if (!Number.isInteger(annId)) {
      setLoadErr(zh ? '无效的活动链接。' : 'Invalid event link.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadErr('');
    api
      .getPublicEventRsvp(annId)
      .then((res) => {
        setEvent(res.event);
        setExpired(res.expired);
        setAttendingGuests(res.attendingGuests);
        setSpotsRemaining(res.spotsRemaining);
      })
      .catch((err) => {
        setLoadErr(err instanceof Error ? err.message : zh ? '无法加载活动报名信息。' : 'Could not load event RSVP.');
      })
      .finally(() => setLoading(false));
  }, [annId, zh]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!event) return;
    setSubmitErr('');
    setSubmitting(true);
    try {
      const maxGuests = spotsRemaining !== null ? Math.min(20, Math.max(1, spotsRemaining)) : 20;
      const guestCount = Math.min(maxGuests, Math.max(1, Number(form.guests) || 1));
      const res = await api.submitPublicEventRsvp(event.id, {
        name: form.name.trim(),
        guests: guestCount,
        email: form.email.trim(),
        wechat_id: form.wechat_id.trim(),
        whatsapp_id: form.whatsapp_id.trim(),
        phone: form.phone.trim(),
        note: form.note.trim(),
        website: form.website,
      });
      setSubmittedId(res.id);
      setAttendingGuests(res.attendingGuests);
      setSpotsRemaining(res.spotsRemaining);
    } catch (err) {
      setSubmitErr(err instanceof Error ? err.message : zh ? '提交失败，请重试。' : 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center text-sm text-[#6B655D]">
        {zh ? '正在加载活动报名...' : 'Loading event RSVP...'}
      </div>
    );
  }

  if (loadErr || !event) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center space-y-4">
        <div className="rounded-2xl border border-[#E5E0D8] bg-white p-8">
          <h1 className="font-editorial text-2xl font-semibold text-[#181715]">
            {zh ? '活动报名未开放' : 'Event RSVP Unavailable'}
          </h1>
          <p className="mt-2 text-sm text-[#6B655D]">{loadErr || (zh ? '该活动不存在或已结束。' : 'This event could not be found or is closed.')}</p>
          <Link
            to="/"
            className="mt-6 inline-flex items-center gap-1.5 rounded-full bg-[#181715] px-5 py-2 text-xs font-medium text-white hover:bg-[#C42026]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {zh ? '返回首页' : 'Back to Home'}
          </Link>
        </div>
      </div>
    );
  }

  const cat = getAnnouncementCategoryDisplay(event);
  const displayTitle = isSec ? event.title_zh || event.title : event.title || event.title_zh;
  const displayBody = isSec ? event.body_zh || event.body : event.body || event.body_zh;
  const isFull = spotsRemaining !== null && spotsRemaining <= 0;

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:py-14">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B655D] hover:text-[#C42026] transition-colors"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        {zh ? '返回同乡会首页' : 'Back to Portal Home'}
      </Link>

      <div className="mt-4 overflow-hidden rounded-2xl border border-[#E5E0D8] bg-white shadow-sm">
        {/* Event Header */}
        <div className="border-b border-[#EFEBE4] bg-[#FAF8F5] p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${cat.badgeCls}`}>
              {zh ? cat.zh : cat.en}
            </span>
            {event.audience === 'council' && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#181715] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                <Lock className="h-3 w-3" />
                {zh ? '理事内部' : 'Council Only'}
              </span>
            )}
            {event.event_date && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#5E5952]">
                <Calendar className="h-3.5 w-3.5 text-[#C42026]" />
                {event.event_date}
              </span>
            )}
          </div>

          <h1 className="mt-3 font-editorial text-2xl sm:text-3xl font-semibold text-[#181715] leading-snug">
            {displayTitle}
          </h1>
          {displayBody && (
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-[#4A4640]">{displayBody}</p>
          )}

          <VenueMapLink
            venue={event.venue}
            venueAddress={event.venue_address}
            zh={zh}
            variant="card"
          />

          {/* Live Attendance Counter */}
          <div className="mt-5 flex flex-wrap items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 font-semibold text-[#181715] ring-1 ring-[#E5E0D8] tabular-nums">
              <Users className="h-3.5 w-3.5 text-[#C42026]" />
              {zh ? `已有 ${attendingGuests} 人报名` : `${attendingGuests} guest${attendingGuests === 1 ? '' : 's'} attending`}
            </span>
            {spotsRemaining !== null && (
              <span
                className={`inline-flex items-center rounded-full px-3 py-1 font-semibold tabular-nums ${
                  isFull
                    ? 'bg-red-50 text-[#B31C22] ring-1 ring-red-200'
                    : 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200/80'
                }`}
              >
                {isFull
                  ? zh
                    ? '名额已满'
                    : 'Event Full'
                  : zh
                    ? `剩余 ${spotsRemaining} 个名额`
                    : `${spotsRemaining} spot${spotsRemaining === 1 ? '' : 's'} left`}
              </span>
            )}
            {event.ticket_price_cents && event.ticket_price_cents > 0 ? (
              <span className="inline-flex items-center rounded-full bg-[#C42026]/10 px-3 py-1 font-semibold text-[#C42026] ring-1 ring-[#C42026]/25 tabular-nums">
                {`$${(event.ticket_price_cents / 100).toFixed(2)} ${event.ticket_currency || 'CAD'} / ${zh ? '位' : 'guest'}`}
              </span>
            ) : null}
          </div>
        </div>

        {/* Form Body */}
        <div className="p-6 sm:p-8">
          {submittedId ? (
            <div className="py-6 text-center space-y-3">
              <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
              <h2 className="font-editorial text-2xl font-semibold text-[#181715]">
                {zh ? '报名成功！期待与您相见' : 'RSVP Confirmed! We look forward to seeing you.'}
              </h2>
              <p className="text-sm text-[#5E5952]">
                {zh
                  ? `您的活动报名已登记（编号 #${submittedId}，共 ${Number(form.guests) || 1} 位）。`
                  : `Your attendance for ${Number(form.guests) || 1} guest${(Number(form.guests) || 1) === 1 ? '' : 's'} has been recorded (Ref #${submittedId}).`}
              </p>
              {event.ticket_price_cents && event.ticket_price_cents > 0 ? (
                <div className="mx-auto max-w-md rounded-xl border border-[#E5E0D8] bg-[#FAF8F5] px-4 py-3 text-xs text-[#4A453E] space-y-2">
                  <div className="font-semibold text-[#181715]">
                    {zh
                      ? `活动费用总计：$${(((event.ticket_price_cents || 0) * (Number(form.guests) || 1)) / 100).toFixed(2)} ${event.ticket_currency || 'CAD'}`
                      : `Total Event Fee: $${(((event.ticket_price_cents || 0) * (Number(form.guests) || 1)) / 100).toFixed(2)} ${event.ticket_currency || 'CAD'}`}
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const res = await api.createPublicCheckout({
                          kind: 'event',
                          event_id: event.id,
                          rsvp_id: submittedId,
                          payer_name: form.name,
                          payer_email: form.email,
                          return_path: `/rsvp/${event.id}`,
                        });
                        if (res.url) window.location.href = res.url;
                      } catch {
                        // Stripe not enabled — e-Transfer / pay at door applies
                      }
                    }}
                    className="inline-flex items-center justify-center rounded-lg bg-[#C42026] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9E181D] cursor-pointer"
                  >
                    {zh ? '在线支付 (Stripe)' : 'Pay Online (Stripe)'}
                  </button>
                </div>
              ) : null}
              <div className="pt-3 flex justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSubmittedId(null);
                    setForm({ name: '', guests: '1', email: '', wechat_id: '', whatsapp_id: '', phone: '', note: '', website: '' });
                  }}
                  className="rounded-full border border-[#DDD7CE] px-4 py-2 text-xs font-medium text-[#181715] hover:border-[#181715] cursor-pointer"
                >
                  {zh ? '再登记一位' : 'Submit Another RSVP'}
                </button>
                <Link
                  to="/"
                  className="rounded-full bg-[#181715] px-4 py-2 text-xs font-medium text-white hover:bg-[#C42026]"
                >
                  {zh ? '返回首页' : 'Back to Home'}
                </Link>
              </div>
            </div>
          ) : expired || isFull ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-center text-sm text-amber-900">
              {expired
                ? zh
                  ? '该活动报名时间已截止。'
                  : 'RSVP for this event has closed.'
                : zh
                  ? '该活动名额已满，感谢您的关注！'
                  : 'This event has reached full capacity. Thank you for your interest!'}
            </div>
          ) : (
            <form onSubmit={onSubmit} className="space-y-4">
              {submitErr && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
                  {submitErr}
                </div>
              )}

              {/* Honeypot */}
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={form.website}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
                className="hidden"
                aria-hidden="true"
              />

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#4A4640]">
                    {zh ? '姓名 *' : 'Full Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder={zh ? '请输入您的姓名' : 'Your name'}
                    className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">
                    {zh ? '参加人数 *' : 'Guests *'}
                  </label>
                  {(() => {
                    const maxGuests = spotsRemaining !== null ? Math.min(20, Math.max(1, spotsRemaining)) : 20;
                    const currentNum = Math.min(maxGuests, Math.max(1, Number(form.guests) || 1));
                    return (
                      <div className="mt-1 flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label="Decrease guests"
                          onClick={() => setForm({ ...form, guests: String(Math.max(1, currentNum - 1)) })}
                          className="h-10 w-10 shrink-0 rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] text-sm font-semibold text-[#181715] hover:border-[#181715] cursor-pointer"
                        >
                          −
                        </button>
                        <input
                          type="text"
                          inputMode="numeric"
                          required
                          value={form.guests}
                          onChange={(e) => {
                            const digits = e.target.value.replace(/\D/g, '');
                            if (digits === '') {
                              setForm({ ...form, guests: '' });
                              return;
                            }
                            const clamped = Math.min(maxGuests, Number(digits));
                            setForm({ ...form, guests: String(clamped) });
                          }}
                          onBlur={() => {
                            if (!form.guests || Number(form.guests) < 1) {
                              setForm({ ...form, guests: '1' });
                            }
                          }}
                          className="w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-2 py-2.5 text-center text-sm font-semibold tabular-nums focus:bg-white focus:border-[#C42026] focus:outline-none"
                        />
                        <button
                          type="button"
                          aria-label="Increase guests"
                          onClick={() => setForm({ ...form, guests: String(Math.min(maxGuests, currentNum + 1)) })}
                          className="h-10 w-10 shrink-0 rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] text-sm font-semibold text-[#181715] hover:border-[#181715] cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    );
                  })()}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">
                    {zh ? '微信号 (选填)' : 'WeChat ID (Optional)'}
                  </label>
                  <input
                    type="text"
                    value={form.wechat_id}
                    onChange={(e) => setForm({ ...form, wechat_id: e.target.value })}
                    placeholder={zh ? '方便活动群联系' : 'WeChat ID'}
                    className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">
                    {zh ? 'WhatsApp 账号 (选填)' : 'WhatsApp ID (Optional)'}
                  </label>
                  <input
                    type="text"
                    value={form.whatsapp_id}
                    onChange={(e) => setForm({ ...form, whatsapp_id: e.target.value })}
                    placeholder={zh ? '例如：+1 403-xxx-xxxx' : 'e.g., +1 403-xxx-xxxx'}
                    className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">
                    {zh ? '电子邮箱 (选填)' : 'Email (Optional)'}
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="you@example.com"
                    className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">
                    {zh ? '联系电话 (选填)' : 'Phone (Optional)'}
                  </label>
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="403-xxx-xxxx"
                    className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4A4640]">
                  {zh ? '备注 / 携带菜品或问题 (选填)' : 'Note / Potluck Dish or Questions (Optional)'}
                </label>
                <textarea
                  rows={2}
                  value={form.note}
                  onChange={(e) => setForm({ ...form, note: e.target.value })}
                  placeholder={zh ? '例如：带一份剁椒鱼头 / 2位大人1位小孩' : 'e.g., Bringing spicy dish / 2 adults & 1 child'}
                  className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-[#C42026] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#9E181D] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <Send className="h-4 w-4" />
                  {submitting ? (zh ? '提交中...' : 'Submitting...') : zh ? '确认报名 (RSVP)' : 'Confirm RSVP'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
