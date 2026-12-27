import { Link } from 'react-router-dom';
import { ArrowUpRight, Globe, Handshake, Mail, Sparkles } from 'lucide-react';
import { useI18n } from '../../lib/i18n';

export function PartnersView() {
  const { lang } = useI18n();
  const zh = lang === 'zh';

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-[#E6E1D9] bg-white p-7 sm:p-9">
        <h1 className="font-editorial text-3xl font-semibold text-[#181715] sm:text-4xl">
          {zh ? '社区合作伙伴' : 'Our Partners'}
        </h1>
        <p className="mt-2 text-sm sm:text-base text-[#5E5952]">
          {zh
            ? '我们携手卡尔加里与加西地区优秀的非营利技术机构及兄弟同乡会，共同举办青少年编程培训与文化节庆活动。'
            : 'We collaborate with non-profit technical educators and sister community associations across Western Canada to deliver youth learning programs and cultural celebrations.'}
        </p>
      </section>

      {/* Partner Cards */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* HaccTech Inc. */}
        <article className="flex flex-col justify-between rounded-2xl border border-[#E6E1D9] bg-white p-7 sm:p-8">
          <div>
            <div className="flex items-center gap-4">
              <div className="flex h-18 w-32 shrink-0 items-center justify-center rounded-xl border border-[#EFEBE4] bg-[#FAF8F5] p-2.5">
                <img
                  src="/media/images/2020/11/hacc_rgb_300dpi_v2.png"
                  alt="HaccTech Inc."
                  className="max-h-full max-w-full object-contain"
                />
              </div>
              <div>
                <h2 className="font-editorial text-2xl font-semibold text-[#181715]">HaccTech Inc.</h2>
                <div className="text-sm italic text-[#B41E24]">Inspire Young Minds</div>
              </div>
            </div>

            <p className="mt-5 text-sm leading-relaxed text-[#3A3733]">
              {zh
                ? 'HaccTech 是由 Jerald Yuan、Edward Zou 与 Tom Luo 于 2018 年创立的非营利技术公益组织，致力于启发青少年思维、服务大卡尔加里地区。'
                : 'HaccTech is a non-profit technical organization founded by Jerald Yuan, Edward Zou, and Tom Luo in 2018, dedicated to inspiring young minds and serving the greater Calgary area.'}
            </p>

            <div className="mt-5 rounded-xl bg-[#FAF8F5] p-4 ring-1 ring-[#EDE7DE]">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#7B746B]">
                {zh ? '合作项目' : 'Collaboration'}
              </div>
              <div className="mt-1 text-sm font-medium text-[#181715]">
                {zh
                  ? '自 2018 年 4 月起联合推出 Python 与 AI 人工智能培训系列课程。'
                  : 'Co-hosting the Python & AI Training series since April 2018.'}
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-2.5 border-t border-[#EFEBE4] pt-5">
            <a
              href="http://www.hacctech.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD7CE] px-4 py-2 text-xs font-medium text-[#181715] hover:border-[#181715] transition-colors"
            >
              <Globe className="h-3.5 w-3.5" />
              hacctech.com
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
            <a
              href="mailto:techclubcanada@gmail.com"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD7CE] px-4 py-2 text-xs font-medium text-[#3A3733] hover:border-[#C42026] hover:text-[#C42026] transition-colors"
            >
              <Mail className="h-3.5 w-3.5" />
              techclubcanada@gmail.com
            </a>
          </div>
        </article>

        {/* Western Canada Hubei Association */}
        <article className="flex flex-col justify-between rounded-2xl border border-[#E6E1D9] bg-white p-7 sm:p-8">
          <div>
            <div className="flex items-center gap-4">
              <div className="flex h-18 w-18 shrink-0 items-center justify-center rounded-xl bg-[#FDF2F2] text-[#C42026] ring-1 ring-[#F4DADA]">
                <Handshake className="h-8 w-8" />
              </div>
              <div>
                <h2 className="font-editorial text-2xl font-semibold text-[#181715]">
                  {zh ? '加西湖北同乡会' : 'Western Canada Hubei Association'}
                </h2>
                <div className="text-sm text-[#6B655D]">
                  {zh ? '两湖一家亲 · 兄弟社区伙伴' : 'Sister Community Association'}
                </div>
              </div>
            </div>

            <p className="mt-5 text-sm leading-relaxed text-[#3A3733]">
              {zh
                ? '洞庭南北、两湖情深。加西湖南同乡会与加西湖北同乡会多次携手合作，为加西华裔家庭带来丰富多彩的传统文化盛会与节日庆典。'
                : 'United by the shared heritage of the Two-Lake region, Western Canada Hunan Association and Western Canada Hubei Association have co-hosted landmark cultural festivals and community celebrations.'}
            </p>

            <div className="mt-5 space-y-2.5">
              <div className="flex items-center justify-between rounded-xl bg-[#FAF8F5] px-4 py-3 text-sm ring-1 ring-[#EDE7DE]">
                <span className="font-medium text-[#181715]">
                  {zh ? '2018 两湖元宵灯会' : '2018 Two-Lake Lantern Festival'}
                </span>
                <span className="text-xs text-[#7B746B] tabular-nums">2018</span>
              </div>
              <Link
                to="/post/1972/christmas-contest"
                className="flex items-center justify-between rounded-xl bg-[#FAF8F5] px-4 py-3 text-sm ring-1 ring-[#EDE7DE] hover:border-[#C42026] hover:text-[#C42026] transition-colors"
              >
                <span className="font-medium">
                  {zh ? '2020 圣诞主题线上大赛' : '2020 Christmas Contest'}
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-[#C42026]">
                  {zh ? '查看回顾' : 'View Story'}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-2.5 border-t border-[#EFEBE4] pt-5">
            <a
              href="http://www.hubei.ca/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD7CE] px-4 py-2 text-xs font-medium text-[#181715] hover:border-[#181715] transition-colors"
            >
              <Globe className="h-3.5 w-3.5" />
              hubei.ca
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </article>
      </div>

      {/* Partner With Us CTA Banner */}
      <section className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-[#E6DCD2] bg-gradient-to-br from-[#FAF3EB] via-[#FDF9F4] to-[#F7ECE6] p-7 sm:flex-row sm:items-center sm:p-10">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#B41E24]">
            <Sparkles className="h-4 w-4" />
            {zh ? '合作共赢' : 'Community Collaboration'}
          </div>
          <h2 className="mt-2 font-editorial text-2xl font-semibold text-[#181715] sm:text-3xl">
            {zh ? '期待与我们携手合作？' : 'Want to partner with us?'}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#524D46]">
            {zh
              ? '欢迎教育机构、公益社团与本地企业与我们联系，共同举办培训讲座、文化节庆与社区公益活动。'
              : 'We welcome local organizations, educators, and community sponsors to co-host workshops, festivals, and charitable initiatives.'}
          </p>
        </div>
        <a
          href="mailto:info@hunan.ca"
          className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#C42026] px-6 py-3 text-sm font-medium text-white shadow-sm hover:bg-[#9E181D] transition-colors"
        >
          <Mail className="h-4 w-4" />
          {zh ? '联系我们' : 'Get in Touch'}
        </a>
      </section>
    </div>
  );
}
