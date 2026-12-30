import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Lock,
  Mail,
  MessageCircle,
  QrCode,
  RefreshCw,
  Share2,
  Users,
  Vote,
} from 'lucide-react';
import { api, type PollItem } from '../lib/api';
import { useI18n } from '../lib/i18n';

const VOTER_TOKEN_KEY = 'hawc_poll_voter_token';

function getOrCreateVoterToken(): string {
  try {
    let tok = localStorage.getItem(VOTER_TOKEN_KEY);
    if (!tok) {
      tok =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 14)}`;
      localStorage.setItem(VOTER_TOKEN_KEY, tok);
    }
    return tok;
  } catch {
    return '';
  }
}

function formatCountdown(targetIso: string, nowMs: number, zh: boolean): { text: string; urgent: boolean; expired: boolean } | null {
  if (!targetIso) return null;
  const endMs = new Date(targetIso).getTime();
  if (Number.isNaN(endMs)) return null;
  const diffSec = Math.floor((endMs - nowMs) / 1000);
  if (diffSec <= 0) {
    return { text: zh ? '投票已截止' : 'Voting closed', urgent: false, expired: true };
  }
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  const urgent = diffSec < 24 * 3600;
  if (zh) {
    const parts = [
      days > 0 ? `${days}天` : '',
      `${pad(hours)}小时`,
      `${pad(mins)}分`,
      `${pad(secs)}秒`,
    ].filter(Boolean);
    return { text: `距离截止还有 ${parts.join(' ')}`, urgent, expired: false };
  }
  const parts = [
    days > 0 ? `${days}d` : '',
    `${pad(hours)}h`,
    `${pad(mins)}m`,
    `${pad(secs)}s`,
  ].filter(Boolean);
  return { text: `Closes in ${parts.join(' ')}`, urgent, expired: false };
}

interface PollWidgetProps {
  pollId: number;
  ballotToken?: string;
  initialPickId?: number | null;
  embedded?: boolean;
}

export function PollWidget({ pollId, ballotToken = '', initialPickId = null, embedded = false }: PollWidgetProps) {
  const { lang } = useI18n();
  const zh = lang === 'zh';

  const [poll, setPoll] = useState<PollItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [requiresCouncil, setRequiresCouncil] = useState(false);

  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [otherSelected, setOtherSelected] = useState(false);
  const [otherText, setOtherText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [voteErr, setVoteErr] = useState('');
  const [justVoted, setJustVoted] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [copiedMode, setCopiedMode] = useState<'url' | 'wechat' | ''>('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  const voterToken = useMemo(() => getOrCreateVoterToken(), []);

  const fetchPoll = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      else setRefreshing(true);
      setError('');
      setRequiresCouncil(false);
      try {
        const res = await api.getPublicPoll(pollId, {
          ballot: ballotToken || undefined,
          voterToken: ballotToken ? undefined : voterToken,
        });
        setPoll(res.poll);
        if (initialPickId && !res.poll.hasVoted && !res.poll.is_closed) {
          if (res.poll.options.some((o) => o.id === initialPickId)) {
            setSelectedIds((prev) => (prev.length === 0 ? [initialPickId] : prev));
          }
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to load poll';
        if (/council/i.test(msg)) setRequiresCouncil(true);
        setError(msg);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [pollId, ballotToken, voterToken, initialPickId]
  );

  useEffect(() => {
    fetchPoll(false);
  }, [fetchPoll]);

  // 1-second live deadline countdown tick when poll has an active deadline
  useEffect(() => {
    if (!poll?.expires_at || poll.is_closed) return;
    const id = window.setInterval(() => {
      const next = Date.now();
      setNowMs(next);
      const endMs = new Date(poll.expires_at).getTime();
      if (!Number.isNaN(endMs) && next >= endMs) {
        fetchPoll(true);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [poll?.expires_at, poll?.is_closed, fetchPoll]);

  // Live results auto-refresh every 15s while poll is open
  useEffect(() => {
    if (!poll || poll.is_closed) return;
    const id = window.setInterval(() => {
      if (!document.hidden) fetchPoll(true);
    }, 15000);
    return () => window.clearInterval(id);
  }, [poll?.id, poll?.is_closed, fetchPoll]);

  const toggleOption = (optId: number) => {
    if (!poll || poll.is_closed || poll.hasVoted) return;
    setVoteErr('');
    if (poll.allow_multiple) {
      setSelectedIds((prev) => {
        if (prev.includes(optId)) return prev.filter((x) => x !== optId);
        const total = prev.length + (otherSelected ? 1 : 0);
        if (total >= 2) {
          setVoteErr(zh ? '最多可选择 2 项。' : 'You can select up to 2 choices.');
          return prev;
        }
        return [...prev, optId];
      });
    } else {
      setOtherSelected(false);
      setSelectedIds([optId]);
    }
  };

  const toggleOther = () => {
    if (!poll || poll.is_closed || poll.hasVoted || !poll.allow_other) return;
    setVoteErr('');
    if (poll.allow_multiple) {
      if (otherSelected) {
        setOtherSelected(false);
      } else {
        if (selectedIds.length >= 2) {
          setVoteErr(zh ? '最多可选择 2 项。' : 'You can select up to 2 choices.');
          return;
        }
        setOtherSelected(true);
      }
    } else {
      setSelectedIds([]);
      setOtherSelected((prev) => !prev);
    }
  };

  const handleVote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!poll) return;
    const cleanOther = otherSelected ? otherText.trim().slice(0, 80) : '';
    if (otherSelected && !cleanOther) {
      setVoteErr(zh ? '请填写“其他”选项内容。' : 'Please enter your custom "Other" option.');
      return;
    }
    if (selectedIds.length === 0 && !cleanOther) return;
    setSubmitting(true);
    setVoteErr('');
    try {
      const res = await api.votePublicPoll(poll.id, {
        option_ids: selectedIds,
        ...(cleanOther ? { other_text: cleanOther } : {}),
        ballot: ballotToken || undefined,
        voter_token: ballotToken ? undefined : voterToken,
        channel: ballotToken ? 'email' : embedded ? 'post' : 'web',
      });
      setPoll(res.poll);
      setJustVoted(true);
    } catch (err) {
      setVoteErr(err instanceof Error ? err.message : zh ? '投票失败，请重试。' : 'Could not record vote.');
    } finally {
      setSubmitting(false);
    }
  };

  const copyText = (mode: 'url' | 'wechat', text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedMode(mode);
    setTimeout(() => setCopiedMode((cur) => (cur === mode ? '' : cur)), 1800);
  };

  if (loading) {
    return (
      <div className="my-6 rounded-2xl border border-[#E5E0D8] bg-[#FAF8F5] p-6 text-center text-sm text-[#6B655D]">
        {zh ? '正在加载实时投票...' : 'Loading live poll...'}
      </div>
    );
  }

  if (requiresCouncil) {
    return (
      <div className="my-6 rounded-2xl border border-[#E5E0D8] bg-[#FAF8F5] p-6 text-center space-y-3 not-prose">
        <Lock className="mx-auto h-7 w-7 text-[#C42026]" />
        <h3 className="font-editorial text-xl font-semibold text-[#181715]">
          {zh ? '理事会内部投票' : 'Council-Only Private Poll'}
        </h3>
        <p className="text-sm text-[#5E5952]">
          {zh
            ? '此投票仅限已授权理事会成员参与。请使用您的专属投票链接，或先在内部档案页面验证您的理事邮箱。'
            : 'This poll is restricted to authorized Council Committee members. Use your personal ballot link or unlock Council access first.'}
        </p>
        <div className="pt-1">
          <Link
            to="/page/internalarchive"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#181715] px-5 py-2 text-xs font-semibold text-white hover:bg-[#C42026] transition-colors"
          >
            <Lock className="h-3.5 w-3.5" />
            {zh ? '前往内部档案解锁' : 'Unlock Council Access'}
          </Link>
        </div>
      </div>
    );
  }

  if (error || !poll) {
    return (
      <div className="my-6 rounded-2xl border border-[#E5E0D8] bg-[#FAF8F5] p-6 text-center text-sm text-[#6B655D] not-prose">
        {error || (zh ? '该投票不存在或已下线。' : 'This poll is unavailable.')}
      </div>
    );
  }

  const displayTitle =
    poll.title && poll.title_zh && poll.title_zh !== poll.title
      ? `${poll.title} / ${poll.title_zh}`
      : poll.title || poll.title_zh;
  const displayDesc =
    poll.description && poll.description_zh && poll.description_zh !== poll.description
      ? `${poll.description}\n${poll.description_zh}`
      : poll.description || poll.description_zh;
  const countdown = formatCountdown(poll.expires_at, nowMs, zh);
  const showResults = (poll.hasVoted || poll.is_closed) && poll.resultsVisible;
  const canVote = !poll.is_closed && !poll.hasVoted;

  return (
    <div className={`not-prose overflow-hidden rounded-2xl border border-[#E5E0D8] bg-white shadow-sm ${embedded ? 'my-8' : ''}`}>
      {/* Header */}
      <div className="border-b border-[#EFEBE4] bg-[#FAF8F5] px-5 py-4 sm:px-6 sm:py-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF2F2] px-2.5 py-0.5 text-[11px] font-semibold text-[#B41E24] ring-1 ring-[#F3D2D2]">
              <Vote className="h-3 w-3" />
              {zh ? '社区投票' : 'Live Poll'}
            </span>
            {poll.audience === 'council' && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#181715] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                <Lock className="h-3 w-3" />
                {zh ? '理事会内部' : 'Council Only'}
              </span>
            )}
            <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#5E5952] ring-1 ring-[#E5E0D8]">
              {poll.allow_multiple ? (zh ? '可多选（最多2项）' : 'Up to 2 choices') : zh ? '单选' : 'Single choice'}
            </span>
            {poll.is_closed ? (
              <span className="rounded-full bg-stone-200 px-2.5 py-0.5 text-[11px] font-semibold text-stone-700">
                {zh ? '已截止' : 'Closed'}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200/80">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 animate-pulse" />
                {zh ? '进行中' : 'Open'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => fetchPoll(true)}
              title={zh ? '刷新实时投票结果' : 'Refresh live results'}
              className="inline-flex items-center gap-1 rounded-full border border-[#DFD9D0] bg-white px-2.5 py-1 text-[11px] font-medium text-[#5E5952] hover:border-[#181715] hover:text-[#181715] cursor-pointer"
            >
              <RefreshCw className={`h-3 w-3 ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{zh ? '刷新' : 'Live'}</span>
            </button>
          </div>
        </div>

        <h2 className="mt-3 font-editorial text-xl sm:text-2xl font-semibold text-[#181715] leading-snug">
          {displayTitle}
        </h2>
        {displayDesc && <p className="mt-1.5 whitespace-pre-line text-sm text-[#5E5952] leading-relaxed">{displayDesc}</p>}

        {/* Live Ticking Deadline Countdown */}
        {countdown && (
          <div
            className={`mt-3.5 inline-flex flex-wrap items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold tabular-nums ${
              countdown.expired
                ? 'bg-stone-100 text-stone-700 ring-1 ring-stone-200'
                : countdown.urgent
                  ? 'bg-[#FDF2F2] text-[#B41E24] ring-1 ring-[#F3D2D2]'
                  : 'bg-white text-[#181715] ring-1 ring-[#E5E0D8]'
            }`}
          >
            <Clock className={`h-3.5 w-3.5 shrink-0 ${countdown.expired ? 'text-stone-500' : 'text-[#C42026]'}`} />
            <span>{countdown.text}</span>
            {poll.expires_at && !countdown.expired && (
              <span className="font-normal text-[#7B746B]">
                · {new Date(poll.expires_at).toLocaleString(zh ? 'zh-CN' : 'en-CA', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
          </div>
        )}

        {/* Email / WeChat Personal Ballot Confirmation Banner */}
        {poll.ballotInfo && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2 text-xs text-amber-950">
            <Mail className="h-3.5 w-3.5 shrink-0 text-amber-700" />
            <span>
              {zh ? '专属投票凭证：' : 'Personal Ballot: '}
              <strong>{poll.ballotInfo.member_name ? `${poll.ballotInfo.member_name} (${poll.ballotInfo.email})` : poll.ballotInfo.email}</strong>
              {canVote && (zh ? ' — 请确认您的选项并点击“确认投票”。' : ' — review your choice below and click Confirm Vote.')}
            </span>
          </div>
        )}
      </div>

      {/* Options / Results Body (+ Always-Visible 1/3 QR Side Panel for Public Polls) */}
      <div className={poll.audience === 'public' ? 'grid md:grid-cols-[minmax(0,2fr)_minmax(220px,1fr)]' : ''}>
        <form onSubmit={handleVote} className="p-5 sm:p-6 space-y-3">
        {voteErr && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700">{voteErr}</div>
        )}

        {justVoted && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{zh ? '感谢参与！您的投票已成功计入实时结果。' : 'Thank you! Your vote has been recorded in the live tally.'}</span>
          </div>
        )}

        <div className="space-y-2.5">
          {poll.options.map((opt) => {
            const label =
              opt.label && opt.label_zh && opt.label_zh !== opt.label
                ? `${opt.label} / ${opt.label_zh}`
                : opt.label || opt.label_zh;
            const isSelected = selectedIds.includes(opt.id);
            const wasMyVote = poll.votedOptionIds.includes(opt.id);
            const pct = opt.percent ?? 0;

            if (showResults) {
              return (
                <div
                  key={opt.id}
                  className={`relative overflow-hidden rounded-xl border p-3.5 transition-colors ${
                    wasMyVote ? 'border-[#C42026]/60 bg-[#FDF2F2]/40' : 'border-[#EAE4DC] bg-[#FAF8F5]/60'
                  }`}
                >
                  <div
                    className={`absolute inset-y-0 left-0 transition-all duration-500 ${
                      wasMyVote ? 'bg-[#C42026]/15' : 'bg-[#E6DFD3]/60'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                  />
                  <div className="relative flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      {wasMyVote && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#C42026]" />}
                      <span className="text-sm font-medium text-[#181715]">{label}</span>
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <span className="text-sm font-semibold text-[#181715]">{pct}%</span>
                      <span className="ml-1.5 text-xs text-[#6B655D]">
                        ({opt.votes ?? 0})
                      </span>
                    </div>
                  </div>
                </div>
              );
            }

            const maxReached = Boolean(
              poll.allow_multiple && !isSelected && selectedIds.length + (otherSelected ? 1 : 0) >= 2
            );

            return (
              <button
                key={opt.id}
                type="button"
                disabled={!canVote || maxReached}
                onClick={() => toggleOption(opt.id)}
                className={`flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-all ${
                  !canVote || maxReached
                    ? 'border-[#EAE4DC] bg-[#FAF8F5] opacity-65 cursor-not-allowed'
                    : isSelected
                      ? 'border-[#C42026] bg-[#FDF2F2] ring-1 ring-[#C42026] cursor-pointer'
                      : 'border-[#E2DCD2] bg-white hover:border-[#181715] hover:bg-[#FAF8F5] cursor-pointer'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center border transition-colors ${
                      poll.allow_multiple ? 'rounded' : 'rounded-full'
                    } ${
                      isSelected || wasMyVote
                        ? 'border-[#C42026] bg-[#C42026] text-white'
                        : 'border-[#C4BCB0] bg-white'
                    }`}
                  >
                    {(isSelected || wasMyVote) && <Check className="h-3 w-3 stroke-[3]" />}
                  </span>
                  <span className="text-sm font-medium text-[#181715]">{label}</span>
                </div>
                {wasMyVote && (
                  <span className="shrink-0 rounded-full bg-[#C42026]/10 px-2 py-0.5 text-[10px] font-semibold text-[#B41E24]">
                    {zh ? '已选' : 'Your vote'}
                  </span>
                )}
              </button>
            );
          })}

          {/* Single aggregated "Other" row in results */}
          {showResults && (poll.allow_other || (poll.otherVotes ?? 0) > 0) && (
            <div
              className={`relative overflow-hidden rounded-xl border p-3.5 transition-colors ${
                poll.votedOtherText ? 'border-[#C42026]/60 bg-[#FDF2F2]/40' : 'border-[#EAE4DC] bg-[#FAF8F5]/60'
              }`}
            >
              <div
                className={`absolute inset-y-0 left-0 transition-all duration-500 ${
                  poll.votedOtherText ? 'bg-[#C42026]/15' : 'bg-[#E6DFD3]/60'
                }`}
                style={{ width: `${Math.min(100, Math.max(0, poll.otherPercent ?? 0))}%` }}
              />
              <div className="relative flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  {poll.votedOtherText && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#C42026]" />}
                  <span className="text-sm font-medium text-[#181715]">
                    {zh ? '其他（自定义）' : 'Other'}
                    {poll.votedOtherText && (
                      <span className="ml-2 text-xs font-normal text-[#5E5952]">
                        ({zh ? `您的建议：${poll.votedOtherText}` : `Your entry: ${poll.votedOtherText}`})
                      </span>
                    )}
                  </span>
                </div>
                <div className="shrink-0 text-right tabular-nums">
                  <span className="text-sm font-semibold text-[#181715]">{poll.otherPercent ?? 0}%</span>
                  <span className="ml-1.5 text-xs text-[#6B655D]">({poll.otherVotes ?? 0})</span>
                </div>
              </div>
            </div>
          )}

          {/* Single "Other (please specify)" option during voting */}
          {!showResults && poll.allow_other && (
            <div className="space-y-2">
              <button
                type="button"
                disabled={!canVote || Boolean(poll.allow_multiple && !otherSelected && selectedIds.length >= 2)}
                onClick={toggleOther}
                className={`flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-all ${
                  !canVote || Boolean(poll.allow_multiple && !otherSelected && selectedIds.length >= 2)
                    ? 'border-[#EAE4DC] bg-[#FAF8F5] opacity-65 cursor-not-allowed'
                    : otherSelected || poll.votedOtherText
                      ? 'border-[#C42026] bg-[#FDF2F2] ring-1 ring-[#C42026] cursor-pointer'
                      : 'border-[#E2DCD2] bg-white hover:border-[#181715] hover:bg-[#FAF8F5] cursor-pointer'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center border transition-colors ${
                      poll.allow_multiple ? 'rounded' : 'rounded-full'
                    } ${
                      otherSelected || poll.votedOtherText
                        ? 'border-[#C42026] bg-[#C42026] text-white'
                        : 'border-[#C4BCB0] bg-white'
                    }`}
                  >
                    {(otherSelected || poll.votedOtherText) && <Check className="h-3 w-3 stroke-[3]" />}
                  </span>
                  <span className="text-sm font-medium text-[#181715]">
                    {zh ? '其他（请注明）' : 'Other (please specify)'}
                  </span>
                </div>
                {poll.votedOtherText && (
                  <span className="shrink-0 rounded-full bg-[#C42026]/10 px-2 py-0.5 text-[10px] font-semibold text-[#B41E24]">
                    {zh ? '已选' : 'Your vote'}
                  </span>
                )}
              </button>

              {canVote && otherSelected && (
                <div className="pl-7">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={80}
                      value={otherText}
                      onChange={(e) => {
                        setVoteErr('');
                        setOtherText(e.target.value);
                      }}
                      placeholder={zh ? '请输入您的选项（最多 80 字）...' : 'Type your option (max 80 chars)...'}
                      className="flex-1 rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                    />
                    <span className="shrink-0 text-[11px] text-[#8A8379] tabular-nums">{otherText.length}/80</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {poll.hasVoted && !poll.resultsVisible && (
          <div className="rounded-xl border border-[#EAE4DC] bg-[#FAF8F5] px-4 py-3 text-xs text-[#5E5952]">
            <BarChart3 className="mr-1.5 inline h-3.5 w-3.5 text-[#C42026]" />
            {zh
              ? '您的投票已记录。统计结果将在投票截止后公布。'
              : 'Your vote has been recorded. Results will be revealed once voting closes.'}
          </div>
        )}

        {/* Footer Action & Tally */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#F0ECE5]">
          <div className="flex items-center gap-2 text-xs text-[#6B655D] tabular-nums">
            <Users className="h-3.5 w-3.5 text-[#C42026]" />
            <span>
              {zh
                ? `已有 ${poll.totalVoters} 人参与投票`
                : `${poll.totalVoters} voter${poll.totalVoters === 1 ? '' : 's'} participated`}
            </span>
          </div>

          {canVote && (
            <button
              type="submit"
              disabled={submitting || (selectedIds.length === 0 && !(otherSelected && otherText.trim()))}
              className="inline-flex items-center gap-2 rounded-full bg-[#C42026] px-5 py-2 text-xs font-semibold text-white hover:bg-[#9E181D] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Vote className="h-3.5 w-3.5" />
              {submitting
                ? zh
                  ? '提交中...'
                  : 'Submitting...'
                : poll.ballotInfo
                  ? zh
                    ? '确认投票'
                    : 'Confirm Vote'
                  : zh
                    ? '立即投票'
                    : 'Cast Vote'}
            </button>
          )}
        </div>
      </form>

        {poll.audience === 'public' && (() => {
          const pollUrl = `${window.location.origin}/poll/${poll.id}`;
          const titleLine = poll.title_zh && poll.title_zh !== poll.title ? `${poll.title} / ${poll.title_zh}` : poll.title;
          const deadline = poll.expires_at ? `\nDeadline / 截止: ${new Date(poll.expires_at).toLocaleString('en-CA')}` : '';
          const inviteText = `【加西湖南同乡会投票 · HAWC Community Poll】\n${titleLine}${deadline}\n\nCast your vote / 点击参与投票:\n${pollUrl}`;
          return (
            <aside className="flex flex-col items-center justify-center border-t md:border-t-0 md:border-l border-[#EFEBE4] bg-[#FAF8F5]/70 p-5 text-center space-y-3">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#181715]">
                <QrCode className="h-3.5 w-3.5 text-[#C42026]" />
                <span>{zh ? '扫码参与投票' : 'Scan to Vote'}</span>
              </div>
              <img
                src={`/api/public/polls/${poll.id}/qr.png`}
                alt={zh ? '投票二维码' : 'Poll QR Code'}
                className="h-44 w-44 rounded-xl border border-[#E5E0D8] bg-white p-2 shadow-2xs"
              />
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                <a
                  href={`/api/public/polls/${poll.id}/qr.png?download=1`}
                  download={`hawc-poll-${poll.id}-qr.png`}
                  title={zh ? '手机长按上方二维码也可直接保存到相册' : 'Tip: On iPhone, you can also long-press the QR image above to Add to Photos'}
                  className="inline-flex items-center gap-1 rounded-full border border-[#DDD7CE] bg-white px-2.5 py-1 text-[11px] font-medium text-[#181715] hover:border-[#C42026] hover:text-[#C42026] transition-colors"
                >
                  <Download className="h-3 w-3" />
                  {zh ? '保存二维码' : 'Save QR'}
                </a>
                <button
                  type="button"
                  onClick={() => copyText('wechat', inviteText)}
                  className="inline-flex items-center gap-1 rounded-full bg-[#181715] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#C42026] transition-colors cursor-pointer"
                >
                  {copiedMode === 'wechat' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copiedMode === 'wechat' ? (zh ? '已复制' : 'Copied') : zh ? '复制微信邀请' : 'Copy WeChat Text'}
                </button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(inviteText)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-800 hover:bg-emerald-100 transition-colors"
                >
                  <MessageCircle className="h-3 w-3" />
                  WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => copyText('url', pollUrl)}
                  title={zh ? '复制投票链接' : 'Copy poll link'}
                  className="inline-flex items-center gap-1 rounded-full border border-[#DDD7CE] bg-white px-2.5 py-1 text-[11px] font-medium text-[#5E5952] hover:border-[#181715] transition-colors cursor-pointer"
                >
                  {copiedMode === 'url' ? <Check className="h-3 w-3 text-emerald-700" /> : <Share2 className="h-3 w-3" />}
                  {copiedMode === 'url' ? (zh ? '已复制' : 'Copied') : zh ? '链接' : 'Link'}
                </button>
              </div>
            </aside>
          );
        })()}
      </div>
    </div>
  );
}
