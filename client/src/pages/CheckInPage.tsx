import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, CheckCircle2, QrCode, Users } from 'lucide-react';
import { api, formatDate, type Announcement } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { VenueMapLink } from '../components/VenueMapLink';

export function CheckInPage() {
  const { id } = useParams();
  const eventId = Number(id);
  const { isZh: zh, lang } = useI18n();
  const isSec = lang === 'zh';

  const [event, setEvent] = useState<Announcement | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState('');

  const [query, setQuery] = useState('');
  const [guestsInput, setGuestsInput] = useState('');
  const [website, setWebsite] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitErr, setSubmitErr] = useState('');
  const [checkedItem, setCheckedItem] = useState<{
    name: string;
    guests: number;
    previousGuests: number;
    adjusted: boolean;
    alreadyCheckedIn: boolean;
    checked_in_at: string;
  } | null>(null);

  useEffect(() => {
    if (!Number.isInteger(eventId) || eventId <= 0) {
      setLoadErr('Invalid event link.');
      setLoading(false);
      return;
    }
    setLoading(true);
    api
      .getPublicEventRsvp(eventId)
      .then((res) => setEvent(res.event))
      .catch((err) => setLoadErr(err instanceof Error ? err.message : 'Event check-in not available.'))
      .finally(() => setLoading(false));
  }, [eventId]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setSubmitErr('');
    setSubmitting(true);
    try {
      const parsedGuests = guestsInput.trim() ? Math.min(20, Math.max(1, Number(guestsInput) || 1)) : undefined;
      const res = await api.submitEventDoorCheckIn(eventId, {
        query: query.trim(),
        guests: parsedGuests,
        website,
      });
      setCheckedItem({
        name: res.item.name,
        guests: res.item.guests,
        previousGuests: res.previousGuests,
        adjusted: res.adjusted,
        alreadyCheckedIn: res.alreadyCheckedIn,
        checked_in_at: res.item.checked_in_at,
      });
    } catch (err) {
      setSubmitErr(err instanceof Error ? err.message : 'Check-in failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-xl px-4 py-10 sm:px-6">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B655D] hover:text-[#181715]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        {zh ? '返回首页' : 'Back to Home'}
      </Link>

      {loading ? (
        <div className="mt-6 rounded-2xl border border-[#E6E1D9] bg-white p-10 text-center text-sm text-[#7B746B]">
          {zh ? '加载活动中...' : 'Loading event check-in...'}
        </div>
      ) : loadErr || !event ? (
        <div className="mt-6 rounded-2xl border border-red-200 bg-white p-8 text-center">
          <h1 className="font-editorial text-2xl font-semibold text-[#181715]">
            {zh ? '签到未开放' : 'Event Check-In Unavailable'}
          </h1>
          <p className="mt-2 text-sm text-red-700">{loadErr || 'Event not found.'}</p>
        </div>
      ) : (
        <div className="mt-5 rounded-2xl border border-[#E6E1D9] bg-white p-6 sm:p-8 shadow-sm">
          <div className="border-b border-[#EFEBE4] pb-5">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FDF2F2] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#C42026]">
              <QrCode className="h-3.5 w-3.5" />
              {zh ? '现场扫码签到 · Door Check-In' : 'Event Door Check-In'}
            </div>
            <h1 className="mt-3 font-editorial text-2xl sm:text-3xl font-semibold text-[#181715]">
              {isSec ? event.title_zh || event.title : event.title || event.title_zh}
            </h1>
            {event.event_date && (
              <div className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#5E5952]">
                <Calendar className="h-3.5 w-3.5 text-[#C42026]" />
                {formatDate(event.event_date)}
              </div>
            )}
            {(event.venue || event.venue_address) && (
              <div className="mt-2">
                <VenueMapLink venue={event.venue} venueAddress={event.venue_address} zh={zh} />
              </div>
            )}
          </div>

          {checkedItem ? (
            <div className="py-8 text-center space-y-4">
              <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-600" />
              <div>
                <h2 className="font-editorial text-2xl font-semibold text-[#181715]">
                  {checkedItem.alreadyCheckedIn
                    ? zh
                      ? '您已签到！'
                      : 'Already Checked In!'
                    : zh
                      ? '签到成功！欢迎光临！'
                      : 'Checked In! Welcome!'}
                </h2>
                <p className="mt-2 text-sm text-[#4A4640]">
                  <strong className="text-[#181715]">{checkedItem.name}</strong> ·{' '}
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3.5 w-3.5 text-[#C42026]" />
                    {checkedItem.guests} {zh ? '位' : checkedItem.guests === 1 ? 'guest' : 'guests'}
                  </span>
                </p>
                {checkedItem.adjusted && (
                  <p className="mt-1 text-xs font-medium text-emerald-700">
                    {zh
                      ? `已自动将原报名 ${checkedItem.previousGuests} 位调整为实到 ${checkedItem.guests} 位`
                      : `Auto-adjusted from your original RSVP of ${checkedItem.previousGuests} to ${checkedItem.guests} guests`}
                  </p>
                )}
                <p className="mt-1 text-xs text-[#7B746B]">
                  {new Date(checkedItem.checked_in_at).toLocaleString()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCheckedItem(null);
                  setQuery('');
                  setGuestsInput('');
                  setSubmitErr('');
                }}
                className="rounded-full border border-[#DDD7CE] px-5 py-2 text-xs font-medium text-[#3A3733] hover:border-[#181715] cursor-pointer"
              >
                {zh ? '为下一位签到' : 'Check In Another Guest'}
              </button>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="mt-6 space-y-4">
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                className="hidden"
                aria-hidden="true"
              />

              {submitErr && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
                  {submitErr}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#3A3733]">
                  {zh ? '请输入您报名时填写的姓名、微信号、电话或邮箱 *' : 'Enter your RSVP Name, WeChat ID, Phone#, or Email *'}
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={zh ? '例如：张三 / wechat_id / 403-555-1234' : 'e.g., Alex Zhang / wechat_id / 403-555-1234'}
                  className="mt-2 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-4 py-3 text-sm focus:border-[#C42026] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3A3733]">
                  {zh ? '今天实到人数（选填）' : 'Actual Guests Arriving Today (Optional)'}
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={guestsInput}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '');
                    if (digits === '') {
                      setGuestsInput('');
                      return;
                    }
                    setGuestsInput(String(Math.min(20, Number(digits))));
                  }}
                  placeholder={zh ? '留空则按原报名人数签到；如人数有变请直接填写' : 'Leave blank to use RSVP count, or enter actual count (1–20)'}
                  className="mt-2 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-4 py-2.5 text-sm tabular-nums focus:border-[#C42026] focus:bg-white focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || !query.trim()}
                className="w-full rounded-full bg-[#C42026] py-3 text-sm font-semibold text-white hover:bg-[#9E181D] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {submitting ? (zh ? '签到中...' : 'Checking In...') : zh ? '立即签到 ✓' : 'Check In Now ✓'}
              </button>

              <div className="pt-2 text-center text-xs text-[#6B655D]">
                {zh ? '还没报名？' : "Haven't RSVP'd yet?"}{' '}
                <Link to={`/rsvp/${eventId}`} className="font-semibold text-[#C42026] hover:underline">
                  {zh ? '点击先填写 RSVP 报名' : 'Submit RSVP first →'}
                </Link>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
