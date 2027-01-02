import { Link } from 'react-router-dom';
import { ArrowUpRight, Globe, Handshake, Mail, Sparkles } from 'lucide-react';
import { useI18n } from '../../lib/i18n';
import { applySiteEmails, type SiteEmails } from '../../lib/emails';
import { resolvePartnersConfig } from '../../lib/pageConfigs';

export function PartnersView({
  config,
  emails,
}: {
  config?: Record<string, unknown> | null;
  emails?: SiteEmails;
}) {
  const { isZh: zh, lang } = useI18n();
  const isSec = lang === 'zh';
  const rawCfg = resolvePartnersConfig(config);
  const cfg = {
    ...rawCfg,
    ctaEmail: rawCfg.overrideCtaEmail
      ? rawCfg.ctaEmail
      : emails?.contactEmail || applySiteEmails(rawCfg.ctaEmail, emails),
    ctaBodyEn: applySiteEmails(rawCfg.ctaBodyEn, emails),
    ctaBodyZh: applySiteEmails(rawCfg.ctaBodyZh, emails),
  };

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-[#E6E1D9] bg-white p-7 sm:p-9">
        <h1 className="font-editorial text-3xl font-semibold text-[#181715] sm:text-4xl">
          {isSec ? cfg.headingZh || cfg.headingEn : cfg.headingEn}
        </h1>
        <p className="mt-2 text-sm sm:text-base text-[#5E5952]">
          {isSec ? cfg.introZh || cfg.introEn : cfg.introEn}
        </p>
      </section>

      {/* Partner Cards */}
      <div className="grid gap-6 lg:grid-cols-2">
        {cfg.partners.map((partner, idx) => (
          <article
            key={`${partner.nameEn}-${idx}`}
            className="flex flex-col justify-between rounded-2xl border border-[#E6E1D9] bg-white p-7 sm:p-8"
          >
            <div>
              <div className="flex items-center gap-4">
                {partner.logo ? (
                  <div className="flex h-18 w-32 shrink-0 items-center justify-center rounded-xl border border-[#EFEBE4] bg-[#FAF8F5] p-2.5">
                    <img
                      src={partner.logo}
                      alt={isSec ? partner.nameZh || partner.nameEn : partner.nameEn}
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                ) : (
                  <div className="flex h-18 w-18 shrink-0 items-center justify-center rounded-xl bg-[#FDF2F2] text-[#C42026] ring-1 ring-[#F4DADA]">
                    <Handshake className="h-8 w-8" />
                  </div>
                )}
                <div>
                  <h2 className="font-editorial text-2xl font-semibold text-[#181715]">
                    {isSec ? partner.nameZh || partner.nameEn : partner.nameEn}
                  </h2>
                  {(partner.taglineEn || partner.taglineZh) && (
                    <div className="text-sm text-[#6B655D]">
                      {isSec ? partner.taglineZh || partner.taglineEn : partner.taglineEn}
                    </div>
                  )}
                </div>
              </div>

              <p className="mt-5 text-sm leading-relaxed text-[#3A3733]">
                {isSec ? partner.descriptionZh || partner.descriptionEn : partner.descriptionEn}
              </p>

              {(partner.collaborationEn || partner.collaborationZh) && (
                <div className="mt-5 rounded-xl bg-[#FAF8F5] p-4 ring-1 ring-[#EDE7DE]">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#7B746B]">
                    {zh ? '合作项目' : 'Collaboration'}
                  </div>
                  <div className="mt-1 text-sm font-medium text-[#181715]">
                    {isSec ? partner.collaborationZh || partner.collaborationEn : partner.collaborationEn}
                  </div>
                </div>
              )}

              {partner.highlights && partner.highlights.length > 0 && (
                <div className="mt-5 space-y-2.5">
                  {partner.highlights.map((h, hIdx) =>
                    h.linkTo ? (
                      <Link
                        key={hIdx}
                        to={h.linkTo}
                        className="flex items-center justify-between rounded-xl bg-[#FAF8F5] px-4 py-3 text-sm ring-1 ring-[#EDE7DE] hover:border-[#C42026] hover:text-[#C42026] transition-colors"
                      >
                        <span className="font-medium">{isSec ? h.labelZh || h.labelEn : h.labelEn}</span>
                        <span className="inline-flex items-center gap-1 text-xs text-[#C42026]">
                          {zh ? '查看回顾' : 'View Story'}
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </span>
                      </Link>
                    ) : (
                      <div
                        key={hIdx}
                        className="flex items-center justify-between rounded-xl bg-[#FAF8F5] px-4 py-3 text-sm ring-1 ring-[#EDE7DE]"
                      >
                        <span className="font-medium text-[#181715]">
                          {isSec ? h.labelZh || h.labelEn : h.labelEn}
                        </span>
                        {h.meta && <span className="text-xs text-[#7B746B] tabular-nums">{h.meta}</span>}
                      </div>
                    )
                  )}
                </div>
              )}
            </div>

            {(partner.websiteUrl || partner.email) && (
              <div className="mt-6 flex flex-wrap gap-2.5 border-t border-[#EFEBE4] pt-5">
                {partner.websiteUrl && (
                  <a
                    href={partner.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD7CE] px-4 py-2 text-xs font-medium text-[#181715] hover:border-[#181715] transition-colors"
                  >
                    <Globe className="h-3.5 w-3.5" />
                    {partner.websiteLabel || partner.websiteUrl.replace(/^https?:\/\//, '')}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                )}
                {partner.email && (
                  <a
                    href={`mailto:${partner.email}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD7CE] px-4 py-2 text-xs font-medium text-[#3A3733] hover:border-[#C42026] hover:text-[#C42026] transition-colors"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    {partner.email}
                  </a>
                )}
              </div>
            )}
          </article>
        ))}
      </div>

      {/* Partner With Us CTA Banner */}
      <section className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-[#E6DCD2] bg-gradient-to-br from-[#FAF3EB] via-[#FDF9F4] to-[#F7ECE6] p-7 sm:flex-row sm:items-center sm:p-10">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#B41E24]">
            <Sparkles className="h-4 w-4" />
            {zh ? '合作共赢' : 'Community Collaboration'}
          </div>
          <h2 className="mt-2 font-editorial text-2xl font-semibold text-[#181715] sm:text-3xl">
            {isSec ? cfg.ctaHeadingZh || cfg.ctaHeadingEn : cfg.ctaHeadingEn}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#524D46]">
            {isSec ? cfg.ctaBodyZh || cfg.ctaBodyEn : cfg.ctaBodyEn}
          </p>
        </div>
        <a
          href={`mailto:${cfg.ctaEmail}`}
          className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#C42026] px-6 py-3 text-sm font-medium text-white shadow-sm hover:bg-[#9E181D] transition-colors"
        >
          <Mail className="h-4 w-4" />
          {zh ? '联系我们' : 'Get in Touch'}
        </a>
      </section>
    </div>
  );
}
