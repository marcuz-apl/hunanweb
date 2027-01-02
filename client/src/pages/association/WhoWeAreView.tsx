import { Link } from 'react-router-dom';
import { ArrowRight, HeartHandshake } from 'lucide-react';
import { useI18n } from '../../lib/i18n';
import { resolveAboutConfig } from '../../lib/pageConfigs';

export function WhoWeAreView({ config }: { config?: Record<string, unknown> | null }) {
  const { isZh: zh, lang } = useI18n();
  const isSec = lang === 'zh';
  const cfg = resolveAboutConfig(config);
  const paragraphs = isSec && cfg.paragraphsZh.length > 0 ? cfg.paragraphsZh : cfg.paragraphsEn;

  return (
    <div className="space-y-8">
      {/* Main Story Panel */}
      <section className="rounded-2xl border border-[#E6E1D9] bg-white p-7 sm:p-10">
        <h1 className="font-editorial text-3xl font-semibold text-[#181715] sm:text-4xl">
          {isSec ? cfg.headingZh || cfg.headingEn : cfg.headingEn}
        </h1>
        <div className="mt-5 space-y-4 text-base leading-relaxed text-[#3A3733]">
          {paragraphs.map((p, idx) => (
            <p key={idx}>{p}</p>
          ))}
        </div>

        {/* Signature Acronym Values Strip */}
        {cfg.showValues !== false && cfg.values.length > 0 && (() => {
          const acronym = cfg.values.map((v) => v.letter.trim()).filter(Boolean).join('');
          const gridCols =
            cfg.values.length <= 3
              ? 'lg:grid-cols-3'
              : cfg.values.length === 4
                ? 'lg:grid-cols-4'
                : 'lg:grid-cols-5';
          return (
            <div className="mt-8 border-t border-[#EFEBE4] pt-8">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#7B746B]">
                {acronym
                  ? zh
                    ? `${acronym} 精神内涵`
                    : `What ${acronym} Stands For`
                  : zh
                    ? '核心价值'
                    : 'Core Values'}
              </div>
              <div className={`mt-4 grid gap-3 sm:grid-cols-2 ${gridCols}`}>
                {cfg.values.map((v, idx) => (
                  <div
                    key={`${v.letter}-${idx}`}
                    className="rounded-xl border border-[#EDE7DE] bg-[#FAF8F5] p-4 transition-colors hover:border-[#C42026]/40"
                  >
                    <div className="font-editorial text-3xl font-bold leading-none text-[#C42026]">
                      {v.letter}
                    </div>
                    <div className="mt-2.5 text-sm font-semibold text-[#181715]">
                      {isSec ? v.wordZh || v.wordEn : v.wordEn}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#625D56]">
                      {isSec ? v.descZh || v.descEn : v.descEn}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}
      </section>

      {/* Two-Column Editorial Split: Mission + Founding Patrons */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="flex flex-col justify-between rounded-2xl border border-[#E6E1D9] bg-[#FAF6F0] p-7 sm:p-9">
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-[#181715]">
              {zh ? '我们的使命' : 'Our Mission'}
            </h2>
            <p className="mt-4 font-editorial text-lg leading-relaxed text-[#2D2A27]">
              {isSec ? cfg.missionZh || cfg.missionEn : cfg.missionEn}
            </p>
          </div>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              to="/page/members"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#C42026] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#9E181D] transition-colors"
            >
              {zh ? '加入我们' : 'Join Our Family'}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/page/orgchart"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#D8D1C6] bg-white px-5 py-2.5 text-sm font-medium text-[#181715] hover:border-[#181715] transition-colors"
            >
              {zh ? '认识理事会' : 'Meet the Council'}
            </Link>
          </div>
        </section>

        <section className="flex flex-col justify-between rounded-2xl border border-[#E6E1D9] bg-white p-7 sm:p-9">
          <div>
            <div className="flex items-center gap-2.5">
              <HeartHandshake className="h-5 w-5 text-[#C42026]" />
              <h2 className="font-editorial text-2xl font-semibold text-[#181715]">
                {zh ? '创站赞助人' : 'Our Patrons'}
              </h2>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[#5E5952]">
              {isSec ? cfg.patronsIntroZh || cfg.patronsIntroEn : cfg.patronsIntroEn}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {cfg.patrons.map((name, idx) => (
                <span
                  key={`${name}-${idx}`}
                  className="rounded-full border border-[#E6E1D9] bg-[#FAF8F5] px-3.5 py-1.5 text-xs font-medium text-[#2E2B28]"
                >
                  {name}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-7 border-t border-[#EFEBE4] pt-5">
            <Link
              to="/page/support"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#C42026] hover:underline"
            >
              {zh ? '前往「支持我们」查看历年捐赠鸣谢榜 →' : 'Salute all patrons on our Donor Honor Roll →'}
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
