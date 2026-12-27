import { useState } from 'react';
import { Building2, Check, Copy, Heart, Mail } from 'lucide-react';
import { useI18n } from '../../lib/i18n';

interface DonorEntry {
  name: string;
  note?: string;
  amount: string;
}

const DONOR_YEARS: Array<{ year: string; donors: DonorEntry[] }> = [
  {
    year: '2021',
    donors: [
      { name: 'Marcus Zou & Rena Hu', amount: '$960' },
      { name: 'MEI, Fang', amount: '$150' },
    ],
  },
  {
    year: '2020',
    donors: [{ name: 'MEI, Fang', amount: '$200' }],
  },
  {
    year: '2019',
    donors: [{ name: 'Tom Luo', note: 'Benevity', amount: '$1,296.30' }],
  },
  {
    year: '2018',
    donors: [
      { name: 'Tom Luo / Marcus Zou', note: 'Volunteering via Benevity Program', amount: '$3,950' },
      { name: 'Tom Luo', amount: '$450' },
      { name: 'Marcus Zou', amount: '$350' },
      { name: '夏勇', amount: '$200' },
      { name: 'Macy Qin', amount: '$160' },
      { name: '老罗', amount: '$100' },
      { name: '老许', amount: '$100' },
      { name: 'Frank Zhang', amount: '$100' },
      { name: 'FYC', amount: '$100' },
      { name: 'Helen Liu', amount: '$90' },
      { name: '屈晓芳', amount: '$50' },
    ],
  },
  {
    year: '2017',
    donors: [
      { name: 'Tom Luo', note: 'Volunteering via Benevity Program', amount: '$1,000' },
      { name: '地产Aimee', note: '元宵晚会捐款', amount: '$300' },
      { name: '罗斌', note: '元宵晚会捐款', amount: '$200' },
      { name: '许春媛', note: '元宵晚会捐款 (transferred $100 to Hubei Association)', amount: '$200' },
      { name: 'Shaw郭靖', note: '元宵晚会捐款', amount: '$100' },
      { name: '林钧', note: '元宵晚会捐款', amount: '$100' },
      { name: 'Marcus Zou', note: 'Website Building', amount: '$100' },
      { name: 'Macy Qin', note: 'Website Building', amount: '$100' },
      { name: '老罗', note: 'Website Building', amount: '$100' },
    ],
  },
];

export function SupportUsView() {
  const { lang } = useI18n();
  const zh = lang === 'zh';
  const [copiedCan, setCopiedCan] = useState(false);

  const copyCan = async () => {
    try {
      await navigator.clipboard.writeText('5021045017');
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
          {zh ? '支持与捐赠' : 'Support Us'}
        </h1>
        <p className="mt-2 max-w-3xl text-sm sm:text-base text-[#5E5952]">
          {zh
            ? '您的每一份企业配捐、个人赞助与志愿服务，都直接助力加西湖南同乡会的社区庆典、青少年培训与公益项目。'
            : 'Every corporate match, personal contribution, and volunteer hour directly powers our cultural gatherings, youth training series, and community initiatives.'}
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
              <div className="text-sm font-semibold text-[#181715]">
                HUNAN ASSOCIATION OF WESTERN CANADA
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-[#5E5952]">
                  Corporate Access Number:{' '}
                  <span className="font-mono text-sm font-semibold text-[#C42026]">5021045017</span>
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
              href="mailto:info@hunan.ca"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#C42026] hover:underline"
            >
              <Mail className="h-4 w-4" />
              info@hunan.ca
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
                ? '热心支持加西湖南同乡会、社区活动或公益培训系列？您可通过 E-transfer 直接发送善款并附上您的姓名（以便我们在鸣谢榜中记录您的慷慨支持），或致信与我们沟通支持方式。'
                : 'Interested in supporting our association, community projects, or training series? You may direct your contribution via E-transfer with your name included (so we can recognize your generosity), or email us to discuss how to support.'}
            </p>

            <div className="mt-5 space-y-2.5">
              <div className="flex items-center justify-between rounded-xl bg-white px-4 py-3 text-sm ring-1 ring-[#EAE3D9]">
                <span className="text-[#5E5952]">{zh ? 'E-transfer 财务邮箱' : 'E-transfer Donations'}</span>
                <a href="mailto:finance@hunan.ca" className="font-medium text-[#C42026] hover:underline">
                  finance@hunan.ca
                </a>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-white px-4 py-3 text-sm ring-1 ring-[#EAE3D9]">
                <span className="text-[#5E5952]">{zh ? '综合咨询与义工报名' : 'General & Volunteer Inquiries'}</span>
                <a href="mailto:info@hunan.ca" className="font-medium text-[#181715] hover:text-[#C42026] hover:underline">
                  info@hunan.ca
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
            {zh
              ? '谨向 2017–2021 年慷慨解囊的每一位会员、赞助人与企业配捐伙伴致以诚挚谢意。'
              : 'Gratefully recognizing the generous members and community patrons who supported our work from 2017 to 2021.'}
          </p>
        </div>

        <div className="mt-6 grid gap-5 md:grid-cols-2">
          {DONOR_YEARS.map((group) => (
            <div
              key={group.year}
              className={`rounded-xl border border-[#EDE7DE] bg-[#FAF8F5] p-5 ${
                group.donors.length > 6 ? 'md:col-span-2' : ''
              }`}
            >
              <div className="flex items-center justify-between border-b border-[#E6E0D6] pb-2.5">
                <h3 className="font-editorial text-xl font-semibold text-[#181715] tabular-nums">
                  {group.year}
                </h3>
                <span className="text-xs text-[#7B746B] tabular-nums">
                  {group.donors.length} {zh ? '笔捐赠' : group.donors.length === 1 ? 'contribution' : 'contributions'}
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
