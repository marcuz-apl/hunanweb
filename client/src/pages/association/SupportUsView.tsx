import { useState } from 'react';
import { Building2, Check, Copy, Heart, Mail } from 'lucide-react';
import { useI18n } from '../../lib/i18n';
import { applySiteEmails, type SiteEmails } from '../../lib/emails';
import { resolveSupportConfig } from '../../lib/pageConfigs';

export function SupportUsView({
  config,
  emails,
}: {
  config?: Record<string, unknown> | null;
  emails?: SiteEmails;
}) {
  const { isZh: zh, lang } = useI18n();
  const isSec = lang === 'zh';
  const rawCfg = resolveSupportConfig(config);
  const cfg = {
    ...rawCfg,
    introEn: applySiteEmails(rawCfg.introEn, emails),
    introZh: applySiteEmails(rawCfg.introZh, emails),
    etransferEmail: rawCfg.overrideEmails
      ? rawCfg.etransferEmail
      : emails?.financeEmail || applySiteEmails(rawCfg.etransferEmail, emails),
    inquiryEmail: rawCfg.overrideEmails
      ? rawCfg.inquiryEmail
      : emails?.contactEmail || applySiteEmails(rawCfg.inquiryEmail, emails),
  };
  const [copiedCan, setCopiedCan] = useState(false);

  const copyCan = async () => {
    try {
      await navigator.clipboard.writeText(cfg.corporateAccessNumber);
      setCopiedCan(true);
      setTimeout(() => setCopiedCan(false), 1800);
    } catch {
      // ignore
    }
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

      {/* Ways to Give — 2-Column */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="flex flex-col justify-between rounded-2xl border border-[#E6E1D9] bg-white p-7 sm:p-8">
          <div>
            <div className="flex items-center gap-2.5">
              <Building2 className="h-5 w-5 text-[#C42026]" />
              <h2 className="font-editorial text-2xl font-semibold text-[#181715]">
                {zh ? '企业捐赠与配捐' : 'Enterprise Donation'}
              </h2>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-[#3A3733]">
              {zh
                ? '如需通过所在企业（如 Benevity 等企业配捐计划）向本会捐赠，请指定以下官方注册名称与机构编号：'
                : 'For corporate giving or employer matching programs (such as Benevity), please direct contributions to:'}
            </p>

            <div className="mt-4 rounded-xl border border-[#EDE7DE] bg-[#FAF8F5] p-4 space-y-2">
              <div className="text-sm font-semibold text-[#181715]">{cfg.legalName}</div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-[#5E5952]">
                  Corporate Access Number:{' '}
                  <span className="font-mono text-sm font-semibold text-[#C42026]">
                    {cfg.corporateAccessNumber}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={copyCan}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1 text-xs font-medium text-[#3A3733] hover:border-[#181715] cursor-pointer"
                >
                  {copiedCan ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedCan ? (zh ? '已复制' : 'Copied') : zh ? '复制编号' : 'Copy'}
                </button>
              </div>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-[#5E5952]">
              {zh
                ? '若企业捐赠需满足志愿服务时长要求，欢迎随时加入我们的义工团队服务社区。'
                : 'If your employer donation program requires volunteer hours, please reach out and join our volunteering squad serving the community.'}
            </p>
          </div>

          <div className="mt-6 border-t border-[#EFEBE4] pt-4">
            <a
              href={`mailto:${cfg.inquiryEmail}`}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#C42026] hover:underline"
            >
              <Mail className="h-4 w-4" />
              {cfg.inquiryEmail}
            </a>
          </div>
        </section>

        <section className="flex flex-col justify-between rounded-2xl border border-[#E6E1D9] bg-[#FAF6F0] p-7 sm:p-8">
          <div>
            <div className="flex items-center gap-2.5">
              <Heart className="h-5 w-5 text-[#C42026]" />
              <h2 className="font-editorial text-2xl font-semibold text-[#181715]">
                {zh ? '个人支持与赞助' : 'Personal Support'}
              </h2>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-[#3A3733]">
              {zh
                ? '热心支持本会、社区活动或公益培训系列？您可通过 E-transfer 直接发送善款并附上您的姓名（以便我们在鸣谢榜中记录您的慷慨支持），或致信与我们沟通支持方式。'
                : 'Interested in supporting our association, community projects, or training series? You may direct your contribution via E-transfer with your name included (so we can recognize your generosity), or email us to discuss how to support.'}
            </p>

            <div className="mt-5 space-y-2.5">
              <div className="flex items-center justify-between rounded-xl bg-white px-4 py-3 text-sm ring-1 ring-[#EAE3D9]">
                <span className="text-[#5E5952]">{zh ? 'E-transfer 财务邮箱' : 'E-transfer Donations'}</span>
                <a href={`mailto:${cfg.etransferEmail}`} className="font-medium text-[#C42026] hover:underline">
                  {cfg.etransferEmail}
                </a>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-white px-4 py-3 text-sm ring-1 ring-[#EAE3D9]">
                <span className="text-[#5E5952]">{zh ? '综合咨询与义工报名' : 'General & Volunteer Inquiries'}</span>
                <a
                  href={`mailto:${cfg.inquiryEmail}`}
                  className="font-medium text-[#181715] hover:text-[#C42026] hover:underline"
                >
                  {cfg.inquiryEmail}
                </a>
              </div>
            </div>
          </div>

          <div className="mt-6 border-t border-[#EAE3D9] pt-4 text-xs text-[#6B655D]">
            {zh ? '衷心感谢每一位热心乡亲与朋友的信任与奉献。' : 'Thank you for helping our community thrive across Western Canada.'}
          </div>
        </section>
      </div>

      {/* Donor Honor Roll */}
      <section className="rounded-2xl border border-[#E6E1D9] bg-white p-7 sm:p-9">
        <div className="border-b border-[#EFEBE4] pb-5">
          <h2 className="font-editorial text-2xl font-semibold text-[#181715] sm:text-3xl">
            {zh ? '历年捐赠鸣谢榜' : 'Donor Honor Roll'}
          </h2>
          <p className="mt-1 text-sm text-[#5E5952]">
            {isSec ? cfg.honorRollSubtitleZh || cfg.honorRollSubtitleEn : cfg.honorRollSubtitleEn}
          </p>
        </div>

        <div className="mt-6 grid gap-5 md:grid-cols-2">
          {cfg.donorYears.map((group, gIdx) => (
            <div
              key={`${group.year}-${gIdx}`}
              className={`rounded-xl border border-[#EDE7DE] bg-[#FAF8F5] p-5 ${
                group.donors.length > 6 ? 'md:col-span-2' : ''
              }`}
            >
              <div className="flex items-center justify-between border-b border-[#E6E0D6] pb-2.5">
                <h3 className="font-editorial text-xl font-semibold text-[#181715] tabular-nums">
                  {group.year}
                </h3>
                <span className="text-xs text-[#7B746B] tabular-nums">
                  {group.donors.length}{' '}
                  {zh ? '笔捐赠' : group.donors.length === 1 ? 'contribution' : 'contributions'}
                </span>
              </div>
              <ul className={`mt-3 grid gap-x-8 gap-y-2 ${group.donors.length > 6 ? 'sm:grid-cols-2' : ''}`}>
                {group.donors.map((d, idx) => (
                  <li
                    key={`${group.year}-${d.name}-${idx}`}
                    className="flex items-baseline justify-between gap-3 border-b border-[#EFEAE2]/80 py-1.5 text-sm last:border-b-0"
                  >
                    <div className="min-w-0">
                      <span className="font-medium text-[#181715]">{d.name}</span>
                      {d.note && <span className="ml-1.5 text-xs text-[#7B746B]">({d.note})</span>}
                    </div>
                    <span className="shrink-0 font-semibold text-[#B41E24] tabular-nums">{d.amount}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
