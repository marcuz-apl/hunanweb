import { useState } from 'react';
import { CheckCircle2, Mail, MapPin, Send } from 'lucide-react';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';

export function ContactSection() {
  const { lang } = useI18n();
  const zh = lang === 'zh';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState(''); // honeypot
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await api.submitContactMessage({
        name: name.trim(),
        email: email.trim(),
        subject: subject.trim(),
        message: message.trim(),
        website,
      });
      setSent(true);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : zh ? '发送失败，请稍后重试。' : 'Failed to send message.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="contact" className="scroll-mt-24 mx-auto w-full max-w-[1680px] px-4 pt-16 sm:px-8 lg:px-12 xl:px-16">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-editorial text-3xl font-semibold text-[#181715]">
            {zh ? '联系我们' : 'Contact Us'}
          </h2>
          <p className="mt-1.5 text-sm text-[#5E5952]">
            {zh
              ? '欢迎关于社区活动、会员加入、商务合作或志愿服务的任何留言与咨询。'
              : 'Questions about community events, membership, partnerships, or volunteering? Send us a note anytime.'}
          </p>
        </div>
      </div>

      <div className="grid items-stretch gap-8 lg:grid-cols-12">
        {/* Left Card: Contact Form (stretches cleanly to match square map card height) */}
        <div className="flex flex-col rounded-2xl border border-[#E6E1D9] bg-white p-7 sm:p-9 lg:col-span-7">
          {sent ? (
            <div className="flex flex-1 min-h-[420px] flex-col items-center justify-center text-center py-6">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <h3 className="mt-4 font-editorial text-2xl font-semibold text-[#181715]">
                {zh ? '留言已收到！' : 'Message Received!'}
              </h3>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-[#5E5952]">
                {zh
                  ? '感谢联系加西湖南同乡会，我们的理事会成员会尽快通过邮件回复您。'
                  : 'Thank you for reaching out to the Western Canada Hunan Association. Our council team will reply via email shortly.'}
              </p>
              <button
                type="button"
                onClick={() => setSent(false)}
                className="mt-6 rounded-full border border-[#DDD7CE] bg-[#FAF8F5] px-5 py-2 text-xs font-medium text-[#3A3733] hover:border-[#C42026] hover:text-[#C42026] transition-colors cursor-pointer"
              >
                {zh ? '发送另一条留言' : 'Send Another Message'}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-1 flex-col gap-5">
              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
                  {error}
                </div>
              )}

              {/* Honeypot hidden field */}
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                className="hidden"
                aria-hidden="true"
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#3A3733]">
                    {zh ? '您的姓名 *' : 'Your Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={zh ? '请输入姓名' : 'Full name'}
                    className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-4 py-3 text-sm focus:border-[#C42026] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3A3733]">
                    {zh ? '电子邮箱 *' : 'Email Address *'}
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-4 py-3 text-sm focus:border-[#C42026] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3A3733]">
                  {zh ? '主题' : 'Subject'}
                </label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder={
                    zh
                      ? '例如：活动咨询、会员加入、商务合作...'
                      : 'e.g., Community event, membership, partnership...'
                  }
                  className="mt-1.5 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-4 py-3 text-sm focus:border-[#C42026] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex flex-1 flex-col">
                <label className="block text-xs font-semibold text-[#3A3733]">
                  {zh ? '留言内容 *' : 'Message *'}
                </label>
                <textarea
                  rows={7}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={zh ? '请输入您想咨询或分享的内容...' : 'How can we help?'}
                  className="mt-1.5 min-h-[200px] w-full flex-1 resize-none rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-4 py-3 text-sm focus:border-[#C42026] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-full bg-[#C42026] px-7 py-3 text-sm font-medium text-white shadow-xs hover:bg-[#9E181D] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <Send className="h-4 w-4" />
                  {submitting
                    ? zh
                      ? '发送中...'
                      : 'Sending...'
                    : zh
                      ? '发送留言'
                      : 'Send Message'}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Right Card: Square Inline Google Maps (Calgary) + Direct Contact Strip */}
        <div className="flex flex-col overflow-hidden rounded-2xl border border-[#E6E1D9] bg-white lg:col-span-5">
          <div className="relative aspect-square w-full bg-[#EFEBE4]">
            <iframe
              title="Calgary, Alberta — Western Canada Hunan Association"
              src="https://maps.google.com/maps?q=Calgary,%20AB,%20Canada&t=&z=11&ie=UTF8&iwloc=&output=embed"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="absolute inset-0 h-full w-full border-0"
            />
          </div>

          <div className="grid gap-4 border-t border-[#EFEBE4] bg-[#FAF8F5] p-5 sm:grid-cols-3">
            <div className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#C42026]" />
              <div className="min-w-0">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#7B746B]">
                  {zh ? '所在地' : 'Location'}
                </div>
                <div className="mt-0.5 text-[13px] font-medium text-[#181715]">
                  {zh ? '加拿大 · 卡尔加里' : 'Calgary, AB'}
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#C42026]" />
              <div className="min-w-0">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#7B746B]">
                  {zh ? '综合咨询' : 'General'}
                </div>
                <a
                  href="mailto:info@hunan.ca"
                  className="mt-0.5 block truncate text-[13px] font-medium text-[#181715] hover:text-[#C42026] transition-colors"
                >
                  info@hunan.ca
                </a>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#C42026]" />
              <div className="min-w-0">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#7B746B]">
                  {zh ? '财务与会费' : 'Finance'}
                </div>
                <a
                  href="mailto:finance@hunan.ca"
                  className="mt-0.5 block truncate text-[13px] font-medium text-[#181715] hover:text-[#C42026] transition-colors"
                >
                  finance@hunan.ca
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
