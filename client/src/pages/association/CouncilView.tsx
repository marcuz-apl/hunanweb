import { useEffect, useState } from 'react';
import { Award, Calendar, Users } from 'lucide-react';
import { api, type CouncilTerm } from '../../lib/api';
import { useI18n } from '../../lib/i18n';

export function CouncilView() {
  const { lang } = useI18n();
  const zh = lang === 'zh';
  const [terms, setTerms] = useState<CouncilTerm[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getCouncilTerms()
      .then((res) => setTerms(res.items))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-[#E6E1D9] bg-white p-7 sm:p-9">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-editorial text-3xl font-semibold text-[#181715] sm:text-4xl">
              {zh ? '加西湖南同乡会历届理事会' : 'Council & Leadership'}
            </h1>
            <p className="mt-2 max-w-3xl text-sm sm:text-base text-[#5E5952]">
              {zh
                ? '感谢历届理事会成员的无私奉献，服务加西地区湖南乡亲与多元社区。'
                : 'Honoring the elected Council officers and directors serving the Western Canada Hunan Association community since 2017.'}
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full bg-[#FAF8F5] px-4 py-2 text-xs font-medium text-[#5E5952] ring-1 ring-[#E6E1D9] tabular-nums">
            <Users className="h-4 w-4 text-[#C42026]" />
            {terms.length} {zh ? '届理事会记录' : 'Council Terms'}
          </div>
        </div>
      </section>

      {loading ? (
        <div className="grid gap-6 lg:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-80 animate-pulse rounded-2xl bg-[#EFEBE4]" />
          ))}
        </div>
      ) : terms.length === 0 ? (
        <div className="rounded-2xl border border-[#E6E1D9] bg-white p-10 text-center text-sm text-[#6B655D]">
          {zh ? '暂无理事会记录，可在管理后台添加。' : 'No council terms recorded yet.'}
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-2">
          {terms.map((term) => {
            const president = term.roles.find((r) => r.role.toLowerCase() === 'president');
            const otherRoles = term.roles.filter((r) => r !== president);
            return (
              <article
                key={term.id}
                className={`flex flex-col overflow-hidden rounded-2xl border bg-white ${
                  term.is_current ? 'border-[#C42026]/45 ring-1 ring-[#C42026]/15' : 'border-[#E6E1D9]'
                }`}
              >
                <div
                  className={`border-b px-6 py-5 ${
                    term.is_current ? 'border-[#F1DADA] bg-[#FDF7F7]' : 'border-[#EFEBE4] bg-[#FAF8F5]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-editorial text-xl font-semibold text-[#181715]">
                      {term.title}
                    </h2>
                    <div className="flex items-center gap-2">
                      {term.is_current && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#C42026] px-2.5 py-0.5 text-[11px] font-medium text-white">
                          <Award className="h-3 w-3" />
                          {zh ? '本届理事会' : 'Current Term'}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-[#5E5952] ring-1 ring-[#E5DFD6] tabular-nums">
                        <Calendar className="h-3 w-3 text-[#8A8379]" />
                        {term.period}
                      </span>
                    </div>
                  </div>
                  {term.note && <p className="mt-2 text-xs leading-relaxed text-[#625D56]">{term.note}</p>}
                </div>

                <div className="flex-1 p-6">
                  {president && (
                    <div className="mb-4 flex items-center justify-between gap-4 rounded-xl bg-[#FAF8F5] px-4 py-3 ring-1 ring-[#ECE6DD]">
                      <span className="text-xs font-semibold uppercase tracking-wider text-[#B41E24]">
                        {president.role}
                      </span>
                      <span className="text-sm font-semibold text-[#181715]">{president.members}</span>
                    </div>
                  )}

                  <dl className="divide-y divide-[#F2EEE8]">
                    {otherRoles.map((entry, idx) => (
                      <div key={`${entry.role}-${idx}`} className="grid grid-cols-12 gap-3 py-2.5 text-sm">
                        <dt className="col-span-5 font-medium text-[#5E5952]">{entry.role}</dt>
                        <dd className="col-span-7 text-right text-[#181715]">{entry.members}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
