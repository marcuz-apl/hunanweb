import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { PollWidget } from '../components/PollWidget';
import { useI18n } from '../lib/i18n';

export function PollPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const { lang } = useI18n();
  const zh = lang === 'zh';

  const pollId = Number(id);
  const ballotToken = searchParams.get('ballot') || '';
  const pickParam = Number(searchParams.get('pick') || 0);
  const initialPickId = Number.isInteger(pickParam) && pickParam > 0 ? pickParam : null;

  if (!Number.isInteger(pollId) || pollId <= 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-[#E5E0D8] bg-white p-8">
          <h1 className="font-editorial text-2xl font-semibold text-[#181715]">
            {zh ? '无效的投票链接' : 'Invalid Poll Link'}
          </h1>
          <Link
            to="/"
            className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-[#181715] px-5 py-2 text-xs font-medium text-white hover:bg-[#C42026]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {zh ? '返回首页' : 'Back to Home'}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:py-14">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B655D] hover:text-[#C42026] transition-colors"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        {zh ? '返回同乡会首页' : 'Back to Portal Home'}
      </Link>

      <div className="mt-4">
        <PollWidget pollId={pollId} ballotToken={ballotToken} initialPickId={initialPickId} />
      </div>
    </div>
  );
}
