import { Link } from 'react-router-dom';
import { ArrowRight, HeartHandshake } from 'lucide-react';
import { useI18n } from '../../lib/i18n';

const VALUES = [
  { letter: 'H', wordEn: 'Hope', wordZh: '希望', descEn: 'Inspiring optimism for every generation.', descZh: '面向未来的热忱与希望' },
  { letter: 'U', wordEn: 'Unity', wordZh: '团结', descEn: 'Standing together as one community family.', descZh: '同心协力，守望相助' },
  { letter: 'N', wordEn: 'Nature & People', wordZh: '敬畏自然与人文', descEn: 'Respecting nature, heritage, and neighbors.', descZh: '尊重自然，关爱邻里' },
  { letter: 'A', wordEn: 'Acceptance', wordZh: '包容', descEn: 'Welcoming families of every background.', descZh: '海纳百川，多元共融' },
  { letter: 'N', wordEn: 'Novelty', wordZh: '创新', descEn: 'Embracing learning and fresh ideas.', descZh: '拥抱新知，不断探索' },
];

const PATRONS_2018 = ['Tom Luo', 'Martin Luo', 'Macy Qin', '老许地产', 'Marcus Zou', 'Frank Zhang'];

export function WhoWeAreView() {
  const { lang } = useI18n();
  const zh = lang === 'zh';

  return (
    <div className="space-y-8">
      {/* Main Story Panel */}
      <section className="rounded-2xl border border-[#E6E1D9] bg-white p-7 sm:p-10">
        <h1 className="font-editorial text-3xl font-semibold text-[#181715] sm:text-4xl">
          {zh ? '关于我们 · 加西湖南同乡会' : 'Who We Are'}
        </h1>
        <div className="mt-5 space-y-4 text-base leading-relaxed text-[#3A3733] max-w-4xl">
          {zh ? (
            <>
              <p>
                加西湖南同乡会（Western Canada Hunan Association）立足卡尔加里与加拿大西部，致力于服务来自中国及热爱中华文化、尤其是湖湘文化的家庭与朋友。我们通过美好的故事、共同的价值观、家乡美食与独特传统，将不同背景的家庭紧密联结在一起。
              </p>
              <p>
                作为一个充满活力的社区团体，我们积极推动中加文化交流与分享，努力为卡尔加里、阿尔伯塔省及加拿大社区带来积极影响，让同乡会成为每一位成员温暖的大家庭。
              </p>
            </>
          ) : (
            <>
              <p>
                Western Canada Hunan Association is a community organization in Western Canada committed to serving families of Chinese heritage and anyone who wants to connect with Chinese — and especially Hunan — culture. Families and friends of many backgrounds come together through stories, values, food, and shared traditions.
              </p>
              <p>
                We strive to make a positive difference for Chinese Calgarians, Albertans, and Canadians by promoting and sharing Chinese and Canadian cultures — making our association a welcoming extended family for all members.
              </p>
            </>
          )}
        </div>

        {/* Signature H-U-N-A-N Acronym Values Strip */}
        <div className="mt-8 border-t border-[#EFEBE4] pt-8">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#7B746B]">
            {zh ? 'HUNAN 精神内涵' : 'What HUNAN Stands For'}
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {VALUES.map((v, idx) => (
              <div
                key={`${v.letter}-${idx}`}
                className="rounded-xl border border-[#EDE7DE] bg-[#FAF8F5] p-4 transition-colors hover:border-[#C42026]/40"
              >
                <div className="font-editorial text-3xl font-bold leading-none text-[#C42026]">
                  {v.letter}
                </div>
                <div className="mt-2.5 text-sm font-semibold text-[#181715]">
                  {zh ? v.wordZh : v.wordEn}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#625D56]">
                  {zh ? v.descZh : v.descEn}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Two-Column Editorial Split: Mission + Founding Patrons */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="flex flex-col justify-between rounded-2xl border border-[#E6E1D9] bg-[#FAF6F0] p-7 sm:p-9">
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-[#181715]">
              {zh ? '我们的使命' : 'Our Mission'}
            </h2>
            <p className="mt-4 font-editorial text-lg leading-relaxed text-[#2D2A27]">
              {zh
                ? '搭建华裔加拿大人之间的桥梁，与卡尔加里、阿尔伯塔省及加拿大各界朋友互学互鉴、分享多元生活方式，共同让阿尔伯塔与加拿大成为更宜居、更精彩的探索与生活家园。'
                : 'Bridge among Chinese Canadians and connect with Calgarians, Albertans, and Canadians to share and learn about different ways of life — making Alberta and Canada an amazing place to discover, thrive, and live.'}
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
              {zh
                ? '本网站于 2018 年由以下热心乡亲慷慨赞助（$500）建立：'
                : 'This website was launched in 2018 through the generous founding sponsorship ($500) of our members:'}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {PATRONS_2018.map((name) => (
                <span
                  key={name}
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
