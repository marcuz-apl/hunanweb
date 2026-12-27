import { useState } from 'react';
import { CheckCircle2, HeartHandshake, Mail, Send, UserCheck, Users } from 'lucide-react';
import { api } from '../../lib/api';
import { useI18n } from '../../lib/i18n';

const PAYMENT_OPTIONS = [
  { value: 'E-transfer to finance@hunan.ca', en: 'E-transfer to finance@hunan.ca', zh: 'E-transfer 转账至 finance@hunan.ca' },
  { value: 'Already paid', en: 'Already paid / Made a donation this year', zh: '本年度已缴费或已捐赠' },
  { value: 'Cash', en: 'Cash (in person at event)', zh: '现金（活动现场缴纳）' },
  { value: 'Volunteer (2+ hours)', en: 'Volunteer (2+ hours community service)', zh: '社区义工（服务满 2 小时以上）' },
];

export function JoinUsView() {
  const { lang } = useI18n();
  const zh = lang === 'zh';

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    wechat_id: '',
    whatsapp_id: '',
    hometown: '',
    address: '',
    payment_method: PAYMENT_OPTIONS[0].value,
    notes: '',
    website: '', // honeypot
  });
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<number | null>(null);
  const [error, setError] = useState('');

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
      {/* Header Banner from Original Google Registration Form */}
      <section className="overflow-hidden rounded-2xl border border-[#E6E1D9] bg-[#181715]">
        <div className="relative h-52 sm:h-64 w-full">
          <img
            src="/hawc_join_banner.jpg"
            alt="Western Canada Hunan Association Registration Banner"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#141312]/90 via-[#141312]/45 to-[#141312]/15" />
          <div className="absolute inset-x-0 bottom-0 p-6 sm:p-9 text-white">
            <h1 className="font-editorial text-3xl font-semibold sm:text-4xl">
              {zh ? '加入加西湖南同乡会' : 'Join Our Community Family'}
            </h1>
            <p className="mt-2 max-w-2xl text-sm sm:text-base text-[#E6E0D7]">
              {zh
                ? '无论您来自湖南，还是曾在湖南求学、工作或热爱湖湘文化，诚挚欢迎加拿大西部（BC、AB、SK）的每一位朋友加入我们！'
                : 'Proud to be from Hunan, or worked, studied, or love Hunan culture? All friends across Western Canada (BC, AB, SK) are warmly welcome.'}
            </p>
          </div>
        </div>

        {/* Membership Tiers Bar */}
        <div className="grid divide-y divide-[#ECE7DF] bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="p-5 sm:p-6">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#B41E24]">
              <Users className="h-4 w-4" />
              {zh ? '家庭会员' : 'Family Membership'}
            </div>
            <div className="mt-2 font-editorial text-2xl font-semibold text-[#181715] tabular-nums">
              $20 <span className="font-sans text-xs font-normal text-[#6B655D]">{zh ? '/ 家庭 · 年' : '/ family · year'}</span>
            </div>
          </div>

          <div className="p-5 sm:p-6">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#5E5952]">
              <UserCheck className="h-4 w-4 text-[#C42026]" />
              {zh ? '个人会员' : 'Individual Membership'}
            </div>
            <div className="mt-2 font-editorial text-2xl font-semibold text-[#181715] tabular-nums">
              $10 <span className="font-sans text-xs font-normal text-[#6B655D]">{zh ? '/ 人 · 年' : '/ person · year'}</span>
            </div>
          </div>

          <div className="p-5 sm:p-6">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#5E5952]">
              <HeartHandshake className="h-4 w-4 text-[#C42026]" />
              {zh ? '义工免会费' : 'Volunteer Option'}
            </div>
            <div className="mt-2 font-editorial text-2xl font-semibold text-[#181715]">
              {zh ? '满 2 小时' : '2+ Hours'} <span className="font-sans text-xs font-normal text-[#6B655D]">{zh ? '社区志愿服务' : 'community volunteering'}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Local Registration Form */}
      <section className="rounded-2xl border border-[#E6E1D9] bg-white p-7 sm:p-10">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EFEBE4] pb-6">
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-[#181715]">
              {zh ? '会员在线登记表' : 'Membership Registration Form'}
            </h2>
            <p className="mt-1.5 text-sm text-[#5E5952]">
              {zh
                ? '年费可通过 E-transfer 发送至 finance@hunan.ca；如有疑问请联系 info@hunan.ca。'
                : 'Annual membership fees can be sent via E-transfer to finance@hunan.ca. For questions, email info@hunan.ca.'}
            </p>
          </div>
          <a
            href="mailto:info@hunan.ca"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#DFD9D0] px-4 py-2 text-xs font-medium text-[#3A3733] hover:border-[#C42026] hover:text-[#C42026]"
          >
            <Mail className="h-3.5 w-3.5" />
            info@hunan.ca
          </a>
        </div>

        {submittedId ? (
          <div className="py-10 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
            <h3 className="mt-4 font-editorial text-2xl font-semibold text-[#181715]">
              {zh ? '欢迎加入加西湖南同乡会！' : 'Welcome to the Western Canada Hunan Association!'}
            </h3>
            <p className="mx-auto mt-2 max-w-lg text-sm text-[#5E5952]">
              {zh
                ? `您的登记信息已保存（编号 #${submittedId}）。如选择 E-transfer 缴费，请发送至 finance@hunan.ca 并备注您的姓名。`
                : `Your registration has been recorded (Reference #${submittedId}). If paying by E-transfer, please send to finance@hunan.ca with your name in the note.`}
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
                  payment_method: PAYMENT_OPTIONS[0].value,
                  notes: '',
                  website: '',
                });
              }}
              className="mt-6 rounded-full border border-[#DDD7CE] px-5 py-2 text-sm font-medium text-[#181715] hover:border-[#181715] cursor-pointer"
            >
              {zh ? '登记另一位成员' : 'Register Another Member'}
            </button>
          </div>
        ) : (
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
                  placeholder={zh ? '例如：湖南长沙' : 'e.g., Changsha, Hunan, China'}
                  className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:border-[#C42026] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3A3733]">
                {zh ? '加拿大居住地址' : 'Address in Canada'}
              </label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => update('address', e.target.value)}
                placeholder={zh ? '街道地址、城市、省份（如 Calgary, AB）' : 'Street address, City, Province (e.g., Calgary, AB)'}
                className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:border-[#C42026] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3A3733]">
                {zh
                  ? '年度会费方式（$20/家庭 或 $10/人，已缴费或捐赠可选择对应项）'
                  : 'Annual Membership Fee ($20/family or $10/person)'}
              </label>
              <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
                {PAYMENT_OPTIONS.map((opt) => {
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
                      <span>{zh ? opt.zh : opt.en}</span>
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
      </section>
    </div>
  );
}
