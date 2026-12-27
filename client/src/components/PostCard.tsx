import { Link } from 'react-router-dom';
import { Calendar, Clock } from 'lucide-react';
import { postPath, type PostSummary } from '../lib/api';
import { useI18n } from '../lib/i18n';

interface PostCardProps {
  post: PostSummary;
  variant?: 'standard' | 'lead' | 'compact' | 'minimal';
}

export function PostCard({ post, variant = 'standard' }: PostCardProps) {
  const { t, catLabel, fmtDate } = useI18n();
  const primaryCat = post.categories.find((c) => c.slug !== 'uncategorized') || post.categories[0];

  if (variant === 'compact') {
    return (
      <Link
        to={postPath(post)}
        className="group flex items-center gap-5 border-b border-[#EBE6DE] py-5 last:border-b-0 transition-colors"
      >
        {post.cover_image && (
          <div className="flex h-28 w-36 sm:h-32 sm:w-40 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E7E0D5] bg-[#F5F0E8] p-2">
            <img
              src={post.cover_image}
              alt={post.title}
              loading="lazy"
              className="max-h-full max-w-full rounded-md object-contain shadow-xs transition-transform duration-300 group-hover:scale-[1.03]"
            />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium text-[#7B746B] tabular-nums">{fmtDate(post.published_at)}</div>
          <h4 className="mt-1.5 font-editorial text-lg font-semibold leading-snug text-[#181715] group-hover:text-[#C42026] transition-colors line-clamp-2">
            {post.title}
          </h4>
          <div className="mt-2.5 text-xs font-medium text-[#8A8277] group-hover:text-[#C42026] transition-colors">
            {t.card.read}
          </div>
        </div>
      </Link>
    );
  }

  if (variant === 'lead') {
    return (
      <Link
        to={postPath(post)}
        className="group grid overflow-hidden rounded-2xl border border-[#E6E1D9] bg-white md:grid-cols-12 transition-colors hover:border-[#D4CCC0]"
      >
        <div className="md:col-span-6 overflow-hidden bg-[#EFEBE4] aspect-[16/10] md:aspect-auto md:h-[380px]">
          {post.cover_image ? (
            <img
              src={post.cover_image}
              alt={post.title}
              loading="lazy"
              className="h-full w-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-[#F3EFE9] font-editorial text-4xl text-[#C42026]/25">
              湘
            </div>
          )}
        </div>
        <div className="flex flex-col justify-between p-7 sm:p-9 lg:p-11 md:col-span-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B655D]">
              {primaryCat && (
                <span className="rounded-full bg-[#C42026]/10 px-2.5 py-0.5 font-medium text-[#B41E24]">
                  {catLabel(primaryCat.slug, primaryCat.name)}
                </span>
              )}
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Calendar className="h-3.5 w-3.5" />
                {fmtDate(post.published_at)}
              </span>
            </div>
            <h3 className="mt-3 font-editorial text-2xl font-semibold leading-snug text-[#181715] group-hover:text-[#C42026] transition-colors">
              {post.title}
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-[#5E5952] line-clamp-2">{post.excerpt}</p>
          </div>
          <div className="mt-6 flex items-center justify-between border-t border-[#F0ECE5] pt-4 text-xs font-medium text-[#6B655D]">
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Clock className="h-3.5 w-3.5" />
              {t.card.minRead(post.reading_minutes)}
            </span>
            <span className="text-[#C42026] group-hover:translate-x-0.5 transition-transform">{t.card.readStory}</span>
          </div>
        </div>
      </Link>
    );
  }

  const isMinimal = variant === 'minimal';

  return (
    <Link
      to={postPath(post)}
      className="group flex flex-col overflow-hidden rounded-2xl border border-[#E6E1D9] bg-white transition-colors hover:border-[#D2C9BC]"
    >
      <div className="aspect-[16/10] w-full overflow-hidden bg-[#EFEBE4]">
        {post.cover_image ? (
          <img
            src={post.cover_image}
            alt={post.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#F5F1EB] to-[#EAE4DA] font-editorial text-4xl font-semibold text-[#C42026]/20">
            湘
          </div>
        )}
      </div>
      <div className={`flex flex-1 flex-col justify-between ${isMinimal ? 'p-5 sm:p-6' : 'p-6'}`}>
        <div>
          <div className="flex items-center justify-between gap-2 text-xs text-[#6B655D]">
            {primaryCat ? (
              <span className="rounded-full bg-[#FAF6F0] px-2.5 py-0.5 font-medium text-[#B41E24] ring-1 ring-[#EFE6DB]">
                {catLabel(primaryCat.slug, primaryCat.name)}
              </span>
            ) : (
              <span />
            )}
            <span className="tabular-nums">{fmtDate(post.published_at)}</span>
          </div>
          <h3 className="mt-3 font-editorial text-lg font-semibold leading-snug text-[#181715] group-hover:text-[#C42026] transition-colors line-clamp-2">
            {post.title}
          </h3>
          {!isMinimal && post.excerpt && (
            <p className="mt-2 text-sm leading-relaxed text-[#5E5952] line-clamp-3">{post.excerpt}</p>
          )}
        </div>
        {!isMinimal && (
          <div className="mt-4 flex items-center justify-between pt-3 text-xs text-[#7B746B]">
            <span className="tabular-nums">{t.card.minRead(post.reading_minutes)}</span>
            <span className="font-medium text-[#181715] group-hover:text-[#C42026] transition-colors">{t.card.read}</span>
          </div>
        )}
      </div>
    </Link>
  );
}
