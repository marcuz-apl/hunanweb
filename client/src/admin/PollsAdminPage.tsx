import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  Check,
  Clock,
  Code,
  Copy,
  Download,
  ExternalLink,
  FilePlus2,
  Globe,
  Image as ImageIcon,
  Lock,
  Mail,
  MessageCircle,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  QrCode,
  Send,
  Share2,
  Star,
  Trash2,
  Upload,
  Users,
  Vote,
  X,
} from 'lucide-react';
import {
  api,
  formatDate,
  type AnnouncementAudience,
  type CouncilBallotStatus,
  type MailProvider,
  type MediaItem,
  type PollItem,
} from '../lib/api';
import { useAdminDialog } from './AdminDialog';

interface OptionDraft {
  id?: number;
  label: string;
  label_zh: string;
}

interface PollFormState {
  audience: AnnouncementAudience;
  title: string;
  title_zh: string;
  description: string;
  description_zh: string;
  allow_multiple: boolean;
  allow_other: boolean;
  show_results_live: boolean;
  anonymous_council: boolean;
  is_active: boolean;
  expires_at: string;
  options: OptionDraft[];
}

const EMPTY_POLL_FORM: PollFormState = {
  audience: 'public',
  title: '',
  title_zh: '',
  description: '',
  description_zh: '',
  allow_multiple: false,
  allow_other: false,
  show_results_live: true,
  anonymous_council: false,
  is_active: true,
  expires_at: '',
  options: [
    { label: '', label_zh: '' },
    { label: '', label_zh: '' },
  ],
};

function toDateTimeLocal(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromDateTimeLocal(val: string): string {
  if (!val.trim()) return '';
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString();
}

export function PollsAdminPage({ isAdmin = true }: { isAdmin?: boolean }) {
  const { confirmDialog, alertDialog } = useAdminDialog();
  const [items, setItems] = useState<PollItem[]>([]);
  const [audienceFilter, setAudienceFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [mailConfigured, setMailConfigured] = useState(false);
  const [mailProvider, setMailProvider] = useState<MailProvider>('none');
  const [councilEmailCount, setCouncilEmailCount] = useState(0);
  const [memberEmailCount, setMemberEmailCount] = useState(0);

  // Add / Edit modal
  const [modalMode, setModalMode] = useState<'add' | 'edit' | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<PollFormState>(EMPTY_POLL_FORM);
  const [saving, setSaving] = useState(false);
  const [modalErr, setModalErr] = useState('');

  // Share & Ballots modal
  const [shareTarget, setShareTarget] = useState<PollItem | null>(null);
  const [shareTab, setShareTab] = useState<'group' | 'council_dm' | 'email'>('group');
  const [ballotGroup, setBallotGroup] = useState<'council' | 'members'>('council');
  const [ballotSearch, setBallotSearch] = useState('');
  const [councilBallots, setCouncilBallots] = useState<CouncilBallotStatus[]>([]);
  const [councilBallotsLoading, setCouncilBallotsLoading] = useState(false);
  const [copiedKey, setCopiedKey] = useState('');
  const [emailTarget, setEmailTarget] = useState<'council' | 'members' | 'custom'>('council');
  const [customEmails, setCustomEmails] = useState('');
  const [sendingEmails, setSendingEmails] = useState(false);
  const [emailResult, setEmailResult] = useState('');
  const [emailErr, setEmailErr] = useState('');
  const [creatingPostId, setCreatingPostId] = useState<number | null>(null);
  const [expandedOthersId, setExpandedOthersId] = useState<number | null>(null);
  const [promotingKey, setPromotingKey] = useState('');

  // Publish Poll as Post modal (with optional image upload / Media Library picker + Pin Featured)
  const [postModalPoll, setPostModalPoll] = useState<PollItem | null>(null);
  const [postTitle, setPostTitle] = useState('');
  const [postIntro, setPostIntro] = useState('');
  const [postImage, setPostImage] = useState('');
  const [postFeatured, setPostFeatured] = useState(true);
  const [postBilingual, setPostBilingual] = useState(false);
  const [postSecondLang, setPostSecondLang] = useState<'zh' | 'fr'>('zh');
  const [postUploading, setPostUploading] = useState(false);
  const [showMediaPicker, setShowMediaPicker] = useState(false);
  const [mediaChoices, setMediaChoices] = useState<MediaItem[]>([]);
  const [postModalErr, setPostModalErr] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getAdminPolls({ audience: audienceFilter || undefined });
      setItems(res.items);
      setMailConfigured(res.mailConfigured);
      setMailProvider(res.mailProvider);
      setCouncilEmailCount(res.councilEmailCount);
      setMemberEmailCount(res.memberEmailCount);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [audienceFilter]);

  const flashCopy = (key: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((cur) => (cur === key ? '' : cur)), 1800);
  };

  const openAdd = () => {
    setModalMode('add');
    setEditingId(null);
    setForm(EMPTY_POLL_FORM);
    setModalErr('');
  };

  const openEdit = (p: PollItem) => {
    setModalMode('edit');
    setEditingId(p.id);
    setForm({
      audience: p.audience,
      title: p.title,
      title_zh: p.title_zh,
      description: p.description,
      description_zh: p.description_zh,
      allow_multiple: p.allow_multiple,
      allow_other: Boolean(p.allow_other),
      show_results_live: p.show_results_live,
      anonymous_council: p.anonymous_council,
      is_active: p.is_active,
      expires_at: toDateTimeLocal(p.expires_at),
      options:
        p.options.length >= 2
          ? p.options.map((o) => ({ id: o.id, label: o.label, label_zh: o.label_zh }))
          : EMPTY_POLL_FORM.options,
    });
    setModalErr('');
  };

  const loadPersonalBallots = async (
    pollId: number,
    group: 'council' | 'members',
    q = ''
  ) => {
    if (!isAdmin) return;
    setCouncilBallotsLoading(true);
    try {
      const res = await api.getAdminPollCouncilBallots(pollId, { group, q: q.trim() || undefined });
      setCouncilBallots(res.items);
    } catch {
      setCouncilBallots([]);
    } finally {
      setCouncilBallotsLoading(false);
    }
  };

  const openShareModal = async (p: PollItem) => {
    setShareTarget(p);
    setEmailResult('');
    setEmailErr('');
    setCustomEmails('');
    setBallotSearch('');
    const initialGroup: 'council' | 'members' = p.audience === 'public' ? 'members' : 'council';
    setBallotGroup(initialGroup);
    setEmailTarget(p.audience === 'council' ? 'council' : 'members');
    const defaultTab = p.audience === 'council' ? (isAdmin ? 'council_dm' : 'email') : 'group';
    setShareTab(defaultTab);
    await loadPersonalBallots(p.id, initialGroup, '');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalErr('');
    if (!form.title.trim() && !form.title_zh.trim()) {
      setModalErr('Please enter an English or Chinese poll question.');
      return;
    }
    const cleanOptions = form.options
      .map((o) => ({ id: o.id, label: o.label.trim(), label_zh: o.label_zh.trim() }))
      .filter((o) => o.label || o.label_zh);
    if (cleanOptions.length < 2) {
      setModalErr('Please provide at least 2 poll options.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        audience: isAdmin ? form.audience : 'public',
        title: form.title.trim(),
        title_zh: form.title_zh.trim(),
        description: form.description.trim(),
        description_zh: form.description_zh.trim(),
        allow_multiple: form.allow_multiple,
        allow_other: form.allow_other,
        show_results_live: form.show_results_live,
        anonymous_council: form.anonymous_council,
        is_active: form.is_active,
        expires_at: fromDateTimeLocal(form.expires_at),
        options: cleanOptions,
      };
      if (modalMode === 'add') {
        await api.createAdminPoll(payload);
      } else if (modalMode === 'edit' && editingId !== null) {
        await api.updateAdminPoll(editingId, payload);
      }
      setModalMode(null);
      await load();
    } catch (err) {
      setModalErr(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const toggleClosed = async (p: PollItem) => {
    await api.updateAdminPoll(p.id, { is_closed: !p.manually_closed });
    await load();
  };

  const toggleActive = async (p: PollItem) => {
    await api.updateAdminPoll(p.id, { is_active: !p.is_active });
    await load();
  };

  const handleDelete = async (p: PollItem) => {
    const ok = await confirmDialog({
      title: 'Delete Poll',
      message: `Delete poll "${p.title || p.title_zh}"?`,
      detail: 'This permanently deletes the poll and all recorded votes and write-in responses.',
      confirmLabel: 'Delete Poll',
    });
    if (!ok) return;
    await api.deleteAdminPoll(p.id);
    await load();
  };

  const applyPostBilingual = (checked: boolean, secondLang: 'zh' | 'fr') => {
    if (!postModalPoll) return;
    if (!checked) {
      setPostTitle(postModalPoll.title || postModalPoll.title_zh);
      setPostIntro(postModalPoll.description || '');
      return;
    }
    if (secondLang === 'zh') {
      setPostTitle(
        postModalPoll.title_zh && postModalPoll.title_zh !== postModalPoll.title
          ? `${postModalPoll.title} · ${postModalPoll.title_zh}`
          : postModalPoll.title
      );
      const biIntro = [postModalPoll.description, postModalPoll.description_zh].filter(Boolean).join('\n\n');
      setPostIntro(
        biIntro ||
          'Cast your vote below and follow live community poll results in real time.\n\n欢迎在下方参与投票并查看实时统计结果。'
      );
    } else {
      setPostTitle(postModalPoll.title || postModalPoll.title_zh);
      const enIntro =
        postModalPoll.description || 'Cast your vote below and follow live community poll results in real time.';
      setPostIntro(`${enIntro}\n\nVotez ci-dessous et suivez les résultats du sondage communautaire en direct.`);
    }
  };

  const openCreatePostModal = (p: PollItem) => {
    setPostModalPoll(p);
    setPostBilingual(false);
    setPostSecondLang('zh');
    setPostTitle(p.title || p.title_zh);
    setPostIntro(p.description || '');
    setPostImage('');
    setPostFeatured(true);
    setShowMediaPicker(false);
    setPostModalErr('');
  };

  const togglePostBilingual = (checked: boolean) => {
    setPostBilingual(checked);
    applyPostBilingual(checked, postSecondLang);
  };

  const changePostSecondLang = (lang: 'zh' | 'fr') => {
    setPostSecondLang(lang);
    if (postBilingual) {
      applyPostBilingual(true, lang);
    }
  };

  const handlePostImageUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setPostUploading(true);
    setPostModalErr('');
    try {
      const res = await api.uploadMedia([files[0]]);
      const uploaded = res.items?.[0];
      if (uploaded?.file_path) {
        setPostImage(uploaded.file_path);
        setShowMediaPicker(false);
      }
    } catch (err) {
      setPostModalErr(err instanceof Error ? err.message : 'Image upload failed');
    } finally {
      setPostUploading(false);
    }
  };

  const toggleMediaPicker = async () => {
    const next = !showMediaPicker;
    setShowMediaPicker(next);
    if (next && mediaChoices.length === 0) {
      try {
        const res = await api.getAdminMedia({ kind: 'image', limit: 12 });
        setMediaChoices(res.items || []);
      } catch {
        // ignore
      }
    }
  };

  const handleSubmitCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postModalPoll) return;
    setCreatingPostId(postModalPoll.id);
    setPostModalErr('');
    try {
      await api.createAdminPollPost(postModalPoll.id, {
        title: postTitle.trim() || undefined,
        intro: postIntro.trim() || undefined,
        featured_image: postImage.trim() || undefined,
        is_featured: postFeatured,
      });
      setPostModalPoll(null);
      await load();
    } catch (err) {
      setPostModalErr(err instanceof Error ? err.message : 'Could not create poll post');
    } finally {
      setCreatingPostId(null);
    }
  };

  const handlePromoteOther = async (pollId: number, text: string) => {
    const key = `${pollId}:${text}`;
    setPromotingKey(key);
    try {
      await api.promoteAdminPollOther(pollId, { text });
      await load();
    } catch (err) {
      await alertDialog({
        title: 'Promote Option Failed',
        message: err instanceof Error ? err.message : 'Could not promote write-in option',
        tone: 'error',
      });
    } finally {
      setPromotingKey('');
    }
  };

  const handleMintCouncilBallot = async (m: CouncilBallotStatus, action: 'wechat' | 'whatsapp') => {
    if (!shareTarget) return;
    setEmailErr('');
    try {
      const res = await api.createAdminPollBallotLink(shareTarget.id, {
        ...(m.email ? { email: m.email } : {}),
        ...(m.member_id ? { member_id: m.member_id } : {}),
        member_name: m.member_name,
        ...(m.whatsapp_id ? { whatsapp_id: m.whatsapp_id } : {}),
      });
      if (action === 'wechat') {
        flashCopy(`dm-${m.id}`, res.shareMessage);
      } else {
        window.open(res.whatsappUrl, '_blank', 'noopener,noreferrer');
      }
      await loadPersonalBallots(shareTarget.id, ballotGroup, ballotSearch);
      await load();
    } catch (err) {
      setEmailErr(err instanceof Error ? err.message : 'Could not create personal ballot link');
    }
  };

  const handleSendEmailBallots = async () => {
    if (!shareTarget) return;
    setSendingEmails(true);
    setEmailErr('');
    setEmailResult('');
    try {
      const res = await api.sendAdminPollBallots(shareTarget.id, {
        target: emailTarget,
        customEmails: emailTarget === 'custom' ? customEmails : undefined,
      });
      const summary = [
        `Sent ${res.sent} ballot email${res.sent === 1 ? '' : 's'}`,
        res.skippedAlreadyVoted > 0 ? `${res.skippedAlreadyVoted} skipped (already voted)` : '',
        res.failed > 0 ? `${res.failed} failed` : '',
      ]
        .filter(Boolean)
        .join(' · ');
      setEmailResult(summary);
      if (res.errors.length > 0) setEmailErr(res.errors.join(' | '));
      await load();
      if (isAdmin) {
        const updated = await api.getAdminPollCouncilBallots(shareTarget.id);
        setCouncilBallots(updated.items);
      }
    } catch (err) {
      setEmailErr(err instanceof Error ? err.message : 'Failed to send email ballots');
    } finally {
      setSendingEmails(false);
    }
  };

  const buildPublicShareMessage = (p: PollItem) => {
    const url = `${window.location.origin}/poll/${p.id}`;
    const titleLine = p.title_zh && p.title_zh !== p.title ? `${p.title} / ${p.title_zh}` : p.title;
    const deadline = p.expires_at ? `\nDeadline / 截止: ${new Date(p.expires_at).toLocaleString('en-CA')}` : '';
    return `【社区投票 · Community Poll】\n${titleLine}${deadline}\n\nCast your vote & view live results / 点击参与投票并查看实时结果:\n${url}`;
  };

  const totalVotesAll = items.reduce((acc, p) => acc + p.totalVoters, 0);
  const openCount = items.filter((p) => !p.is_closed && p.is_active).length;
  const councilCount = items.filter((p) => p.audience === 'council').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 font-editorial text-3xl font-semibold text-[#181715]">
            <Vote className="h-7 w-7 text-[#C42026]" />
            Community &amp; Council Polls
          </h1>
          <p className="mt-1 text-sm text-[#6B655D]">
            Run public engagement polls (embeddable live inside Posts with deadline countdown) or private Council-Only votes via Web, Email, WeChat &amp; WhatsApp.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 rounded-xl bg-[#C42026] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#9E181D] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          New Poll
        </button>
      </div>

      {/* Summary Strip */}
      <div className={`grid gap-4 sm:grid-cols-2 ${isAdmin ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
        {[
          { label: 'Total Polls', val: items.length, icon: BarChart3, accent: 'text-[#181715]' },
          { label: 'Open Now', val: openCount, icon: Vote, accent: 'text-emerald-700' },
          { label: 'Total Voters', val: totalVotesAll, icon: Users, accent: 'text-[#C42026]' },
          ...(isAdmin ? [{ label: 'Council-Only Polls', val: councilCount, icon: Lock, accent: 'text-amber-800' }] : []),
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="flex items-center justify-between rounded-2xl border border-[#E5E0D8] bg-white p-4"
            >
              <div>
                <div className="text-xs font-medium text-[#6B655D]">{card.label}</div>
                <div className={`mt-1 font-editorial text-2xl font-semibold tabular-nums ${card.accent}`}>
                  {card.val}
                </div>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FAF8F5] text-[#6B655D] ring-1 ring-[#ECE6DD]">
                <Icon className="h-5 w-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Audience Filter */}
      {isAdmin && (
        <div className="flex flex-wrap items-center gap-2">
          {[
            { val: '', label: 'All Polls' },
            { val: 'public', label: 'Public Polls' },
            { val: 'council', label: 'Council Only' },
          ].map((f) => (
            <button
              key={f.label}
              type="button"
              onClick={() => setAudienceFilter(f.val)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                audienceFilter === f.val
                  ? 'bg-[#181715] text-white'
                  : 'border border-[#E2DCD2] bg-white text-[#4A4640] hover:border-[#181715]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}

      {/* Polls List */}
      <div className="space-y-4">
        {loading ? (
          <div className="rounded-2xl border border-[#E5E0D8] bg-white p-10 text-center text-sm text-[#7B746B]">
            Loading polls...
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-[#E5E0D8] bg-white p-12 text-center">
            <Vote className="mx-auto h-9 w-9 text-[#C8C0B4]" />
            <h2 className="mt-3 font-editorial text-xl font-semibold text-[#181715]">No polls yet</h2>
            <p className="mt-1 text-sm text-[#6B655D]">
              Click <strong>New Poll</strong> to launch a public community vote or a private Council-Only ballot.
            </p>
          </div>
        ) : (
          items.map((poll) => (
            <div
              key={poll.id}
              className={`rounded-2xl border bg-white p-5 space-y-4 ${
                !poll.is_active || poll.is_closed ? 'border-[#ECE7E0] bg-[#FAF8F5]/60 opacity-85' : 'border-[#E5E0D8]'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {poll.audience === 'council' ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#181715] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                        <Lock className="h-3 w-3" />
                        Council Only
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#F5F1EA] px-2.5 py-0.5 text-[11px] font-medium text-[#5E5952]">
                        <Globe className="h-3 w-3" />
                        Public
                      </span>
                    )}
                    {!poll.is_active && (
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
                        Disabled (Hidden)
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        poll.is_closed
                          ? 'bg-stone-200 text-stone-700'
                          : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80'
                      }`}
                    >
                      {poll.is_closed ? 'Closed' : 'Open'}
                    </span>
                    <span className="rounded-full bg-[#FAF8F5] px-2.5 py-0.5 text-[11px] font-medium text-[#5E5952] ring-1 ring-[#E6E0D6]">
                      {poll.allow_multiple ? 'Multi-choice (max 2)' : 'Single choice'}
                    </span>
                    {poll.allow_other && (
                      <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-medium text-sky-800 ring-1 ring-sky-200/80">
                        + Other Write-in
                      </span>
                    )}
                    {poll.audience === 'council' && poll.anonymous_council && (
                      <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200/80">
                        Anonymous Ballot
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#181715] tabular-nums">
                      <Users className="h-3.5 w-3.5 text-[#C42026]" />
                      {poll.totalVoters} voter{poll.totalVoters === 1 ? '' : 's'}
                    </span>
                    {poll.ballotsSent > 0 && (
                      <span className="text-[11px] text-[#6B655D] tabular-nums">
                        · Ballots: {poll.ballotsUsed}/{poll.ballotsSent} used
                      </span>
                    )}
                    {poll.expires_at && (
                      <span className="inline-flex items-center gap-1 text-xs text-[#6B655D] tabular-nums">
                        <Clock className="h-3 w-3 text-[#C42026]" />
                        Closes: {formatDate(poll.expires_at)}
                      </span>
                    )}
                  </div>

                  <div className="font-semibold text-[#181715]">
                    {poll.title}
                    {poll.title_zh && poll.title_zh !== poll.title && (
                      <span className="ml-2 font-normal text-[#5E5952]">· {poll.title_zh}</span>
                    )}
                  </div>
                  {(poll.description || poll.description_zh) && (
                    <p className="text-xs text-[#6B655D]">{poll.description || poll.description_zh}</p>
                  )}
                </div>

                {/* Actions */}
                <div className="flex max-w-full flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openShareModal(poll)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#C42026] bg-[#FDF2F2] px-2.5 py-1.5 text-xs font-semibold text-[#C42026] hover:bg-[#C42026] hover:text-white transition-colors cursor-pointer"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    Share / Ballots
                  </button>

                  {poll.audience === 'public' &&
                    (poll.linked_post_id && poll.linked_post_slug ? (
                      <>
                        <Link
                          to={`/post/${poll.linked_post_id}/${encodeURIComponent(poll.linked_post_slug)}`}
                          target="_blank"
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Live Post
                        </Link>
                        <Link
                          to={`/admin/posts/${poll.linked_post_id}/edit`}
                          title="Edit post or attach/change featured photo"
                          className="inline-flex items-center gap-1 rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1.5 text-xs font-medium text-[#4A4640] hover:border-[#181715]"
                        >
                          <ImageIcon className="h-3.5 w-3.5 text-[#C42026]" />
                          Edit Post
                        </Link>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={creatingPostId === poll.id}
                        onClick={() => openCreatePostModal(poll)}
                        title="Publish a community post with optional photo & live embedded poll"
                        className="inline-flex items-center gap-1 rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1.5 text-xs font-medium text-[#181715] hover:border-[#C42026] hover:text-[#C42026] cursor-pointer disabled:opacity-60"
                      >
                        <FilePlus2 className="h-3.5 w-3.5" />
                        Create Post
                      </button>
                    ))}

                  {poll.audience === 'public' && (
                    <button
                      type="button"
                      onClick={() => flashCopy(`embed-${poll.id}`, `[[poll:${poll.id}]]`)}
                      title="Copy shortcode to embed this live poll inside any post"
                      className="inline-flex items-center gap-1 rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1.5 text-xs font-medium text-[#4A4640] hover:border-[#181715] cursor-pointer"
                    >
                      {copiedKey === `embed-${poll.id}` ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-700" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Code className="h-3.5 w-3.5" />
                          [[poll:{poll.id}]]
                        </>
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => toggleActive(poll)}
                    title={poll.is_active ? 'Disable poll and hide any linked post' : 'Enable poll and restore linked post'}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                      poll.is_active
                        ? 'border-[#DDD7CE] bg-[#FAF8F5] text-[#4A4640] hover:border-[#181715]'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                    }`}
                  >
                    {poll.is_active ? (
                      <>
                        <PauseCircle className="h-3.5 w-3.5" />
                        Disable
                      </>
                    ) : (
                      <>
                        <PlayCircle className="h-3.5 w-3.5" />
                        Enable
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleClosed(poll)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#DDD7CE] bg-[#FAF8F5] px-2.5 py-1.5 text-xs font-medium text-[#4A4640] hover:border-[#181715] cursor-pointer"
                  >
                    {poll.manually_closed ? (
                      <>
                        <PlayCircle className="h-3.5 w-3.5 text-emerald-700" />
                        Reopen
                      </>
                    ) : (
                      <>
                        <PauseCircle className="h-3.5 w-3.5" />
                        Close
                      </>
                    )}
                  </button>

                  {isAdmin && (
                    <a
                      href={`/api/admin/polls/${poll.id}/results.csv`}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1.5 text-xs font-medium text-[#4A4640] hover:border-[#181715]"
                    >
                      <Download className="h-3.5 w-3.5 text-[#C42026]" />
                      CSV
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => openEdit(poll)}
                    title="Edit poll"
                    className="rounded-lg border border-[#DDD7CE] bg-white p-1.5 text-[#5E5952] hover:border-[#181715] hover:text-[#181715] cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(poll)}
                    title="Delete poll"
                    className="rounded-lg border border-red-200 bg-white p-1.5 text-red-700 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Live Option Tally Bars */}
              <div className="grid gap-2 sm:grid-cols-2">
                {poll.options.map((opt) => (
                  <div
                    key={opt.id}
                    className="relative overflow-hidden rounded-xl border border-[#EFEBE4] bg-[#FAF8F5] px-3 py-2"
                  >
                    <div
                      className="absolute inset-y-0 left-0 bg-[#C42026]/12 transition-all"
                      style={{ width: `${Math.min(100, Math.max(0, opt.percent ?? 0))}%` }}
                    />
                    <div className="relative flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[#181715] truncate">
                        {opt.label}
                        {opt.label_zh && opt.label_zh !== opt.label ? ` / ${opt.label_zh}` : ''}
                      </span>
                      <span className="shrink-0 font-semibold text-[#181715] tabular-nums">
                        {opt.votes ?? 0} ({opt.percent ?? 0}%)
                      </span>
                    </div>
                  </div>
                ))}
                {(poll.allow_other || (poll.otherVotes ?? 0) > 0) && (
                  <div className="relative overflow-hidden rounded-xl border border-[#EFEBE4] bg-[#FAF8F5] px-3 py-2">
                    <div
                      className="absolute inset-y-0 left-0 bg-sky-500/15 transition-all"
                      style={{ width: `${Math.min(100, Math.max(0, poll.otherPercent ?? 0))}%` }}
                    />
                    <div className="relative flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[#181715] truncate">Other (Write-in) / 其他</span>
                      <span className="shrink-0 font-semibold text-[#181715] tabular-nums">
                        {poll.otherVotes ?? 0} ({poll.otherPercent ?? 0}%)
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Collapsible Admin-Only Write-in Responses */}
              {poll.otherResponses && poll.otherResponses.length > 0 && (
                <div className="rounded-xl border border-[#EAE4DC] bg-[#FAF8F5]/70 px-3.5 py-2.5">
                  <button
                    type="button"
                    onClick={() => setExpandedOthersId((cur) => (cur === poll.id ? null : poll.id))}
                    className="flex w-full items-center justify-between text-xs font-semibold text-[#181715] cursor-pointer"
                  >
                    <span>
                      Write-in responses ({poll.otherResponses.reduce((a, b) => a + b.count, 0)})
                    </span>
                    <span className="text-[11px] font-medium text-[#C42026]">
                      {expandedOthersId === poll.id ? 'Hide' : 'Review & Promote'}
                    </span>
                  </button>

                  {expandedOthersId === poll.id && (
                    <div className="mt-2.5 divide-y divide-[#ECE6DD] border-t border-[#E6E0D6] pt-2 space-y-1.5">
                      {poll.otherResponses.map((r) => {
                        const key = `${poll.id}:${r.text}`;
                        return (
                          <div key={r.text} className="flex flex-wrap items-center justify-between gap-2 pt-1.5 text-xs">
                            <div className="min-w-0 flex-1">
                              <span className="font-medium text-[#181715]">“{r.text}”</span>
                              <span className="ml-2 text-[#6B655D] tabular-nums">({r.count})</span>
                              {r.voters && r.voters.length > 0 && (
                                <span className="ml-2 text-[11px] text-[#8A8379]">
                                  — {r.voters.map((v) => v.name || v.email).join(', ')}
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              disabled={promotingKey === key}
                              onClick={() => handlePromoteOther(poll.id, r.text)}
                              className="shrink-0 rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#181715] hover:border-[#C42026] hover:text-[#C42026] disabled:opacity-60 cursor-pointer"
                            >
                              {promotingKey === key ? 'Promoting...' : 'Promote to option'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Add / Edit Poll Modal */}
      {modalMode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setModalMode(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#E5E0D8] bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EFEBE4] pb-3">
              <h2 className="font-editorial text-xl font-semibold text-[#181715]">
                {modalMode === 'add' ? 'New Poll' : 'Edit Poll'}
              </h2>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="rounded-lg p-1 text-[#7B746B] hover:bg-[#F5F1EA] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              {modalErr && <div className="rounded-xl bg-red-50 px-3.5 py-2 text-xs text-red-700">{modalErr}</div>}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">Audience *</label>
                  <select
                    value={isAdmin ? form.audience : 'public'}
                    disabled={!isAdmin}
                    onChange={(e) => setForm({ ...form, audience: e.target.value as AnnouncementAudience })}
                    className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm disabled:opacity-75"
                  >
                    <option value="public">Public (Community engagement poll)</option>
                    {isAdmin && <option value="council">Council Only (Private 1-vote-per-member board ballot)</option>}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">
                    Voting Deadline (Optional — shows live countdown)
                  </label>
                  <input
                    type="datetime-local"
                    min="1900-01-01T00:00"
                    max="9999-12-31T23:59"
                    value={form.expires_at}
                    onChange={(e) => setForm({ ...form, expires_at: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">Question (English) *</label>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="e.g., Which park should we book for the 2026 Summer BBQ?"
                    className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">Question (Secondary Language)</label>
                  <input
                    type="text"
                    value={form.title_zh}
                    onChange={(e) => setForm({ ...form, title_zh: e.target.value })}
                    placeholder="例如：2026 夏日烧烤活动大家倾向哪个公园？"
                    className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">Description / Context (English)</label>
                  <textarea
                    rows={2}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="Optional details or instructions..."
                    className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A4640]">Description / Context (Secondary Language)</label>
                  <textarea
                    rows={2}
                    value={form.description_zh}
                    onChange={(e) => setForm({ ...form, description_zh: e.target.value })}
                    placeholder="选填背景说明..."
                    className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>
              </div>

              {/* Dynamic Options */}
              <div className="rounded-xl border border-[#E6DFD3] bg-[#FAF8F5] p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#181715]">Poll Options (Minimum 2)</span>
                  <button
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, options: [...f.options, { label: '', label_zh: '' }] }))}
                    className="inline-flex items-center gap-1 rounded-lg bg-white border border-[#DDD7CE] px-2.5 py-1 text-xs font-medium text-[#181715] hover:border-[#C42026] hover:text-[#C42026] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Option
                  </button>
                </div>

                <div className="space-y-2">
                  {form.options.map((opt, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="w-5 text-center text-xs font-semibold text-[#8A8379] tabular-nums">
                        {idx + 1}.
                      </span>
                      <input
                        type="text"
                        value={opt.label}
                        onChange={(e) => {
                          const next = [...form.options];
                          next[idx] = { ...next[idx], label: e.target.value };
                          setForm({ ...form, options: next });
                        }}
                        placeholder={`Option ${idx + 1} (English)`}
                        className="flex-1 min-w-0 rounded-lg border border-[#DDD7CE] bg-white px-3 py-1.5 text-sm focus:border-[#C42026] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={opt.label_zh}
                        onChange={(e) => {
                          const next = [...form.options];
                          next[idx] = { ...next[idx], label_zh: e.target.value };
                          setForm({ ...form, options: next });
                        }}
                        placeholder={`Option ${idx + 1} (Secondary Language)`}
                        className="flex-1 min-w-0 rounded-lg border border-[#DDD7CE] bg-white px-3 py-1.5 text-sm focus:border-[#C42026] focus:outline-none"
                      />
                      {form.options.length > 2 && (
                        <button
                          type="button"
                          onClick={() =>
                            setForm((f) => ({ ...f, options: f.options.filter((_, i) => i !== idx) }))
                          }
                          className="rounded-lg p-1.5 text-[#8A8379] hover:bg-red-50 hover:text-red-700 cursor-pointer"
                          title="Remove option"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-5 rounded-xl border border-[#EFEBE4] bg-[#FAF8F5] px-4 py-3 text-sm">
                <label className="flex items-center gap-2 font-medium text-[#181715] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.allow_multiple}
                    onChange={(e) => setForm({ ...form, allow_multiple: e.target.checked })}
                    className="h-4 w-4 accent-[#C42026]"
                  />
                  Allow multiple choices (max 2)
                </label>
                <label className="flex items-center gap-2 font-medium text-[#181715] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.allow_other}
                    onChange={(e) => setForm({ ...form, allow_other: e.target.checked })}
                    className="h-4 w-4 accent-[#C42026]"
                  />
                  Allow an &ldquo;Other&rdquo; write-in
                </label>
                <label className="flex items-center gap-2 font-medium text-[#181715] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.show_results_live}
                    onChange={(e) => setForm({ ...form, show_results_live: e.target.checked })}
                    className="h-4 w-4 accent-[#C42026]"
                  />
                  Show live results immediately after voting
                </label>
                {form.audience === 'council' && (
                  <label className="flex items-center gap-2 font-medium text-[#181715] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.anonymous_council}
                      onChange={(e) => setForm({ ...form, anonymous_council: e.target.checked })}
                      className="h-4 w-4 accent-[#C42026]"
                    />
                    Anonymous Council ballot (hide voter email in CSV)
                  </label>
                )}
              </div>

              <div className="flex justify-end gap-2 border-t border-[#EFEBE4] pt-4">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="rounded-xl border border-[#DDD7CE] px-4 py-2 text-xs font-medium text-[#5E5952] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#C42026] px-5 py-2 text-xs font-medium text-white hover:bg-[#9E181D] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Saving...' : modalMode === 'add' ? 'Publish Poll' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Share & 1-Click Ballots Modal (WeChat, WhatsApp & Email) */}
      {shareTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setShareTarget(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E5E0D8] bg-white p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#EFEBE4] pb-3">
              <div>
                <h2 className="font-editorial text-xl font-semibold text-[#181715]">
                  Share Poll &amp; Send 1-Click Ballots
                </h2>
                <p className="mt-0.5 text-xs text-[#6B655D]">{shareTarget.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setShareTarget(null)}
                className="rounded-lg p-1 text-[#7B746B] hover:bg-[#F5F1EA] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Channel Tabs */}
            <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#E5E0D8] bg-[#FAF8F5] p-1">
              {shareTarget.audience === 'public' && (
                <button
                  type="button"
                  onClick={() => setShareTab('group')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    shareTab === 'group' ? 'bg-[#C42026] text-white' : 'text-[#5E5952] hover:text-[#181715]'
                  }`}
                >
                  <QrCode className="h-3.5 w-3.5" />
                  WeChat / WhatsApp Group
                </button>
              )}
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setShareTab('council_dm')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    shareTab === 'council_dm' ? 'bg-[#C42026] text-white' : 'text-[#5E5952] hover:text-[#181715]'
                  }`}
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  WeChat / WhatsApp Personal Ballots
                </button>
              )}
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setShareTab('email')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    shareTab === 'email' ? 'bg-[#C42026] text-white' : 'text-[#5E5952] hover:text-[#181715]'
                  }`}
                >
                  <Mail className="h-3.5 w-3.5" />
                  Email Ballots
                </button>
              )}
            </div>

            {emailErr && <div className="rounded-xl bg-red-50 px-3.5 py-2 text-xs text-red-700">{emailErr}</div>}
            {emailResult && (
              <div className="rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-800">
                {emailResult}
              </div>
            )}

            {/* Tab 1: Public Group Share (WeChat / WhatsApp + QR) */}
            {shareTab === 'group' && shareTarget.audience === 'public' && (
              <div className="grid gap-5 sm:grid-cols-[1fr_180px] items-start">
                <div className="space-y-3">
                  <p className="text-xs leading-relaxed text-[#5E5952]">
                    Share this bilingual invite card directly into <strong>WeChat</strong> or <strong>WhatsApp</strong>{' '}
                    groups. Link previews automatically display the poll question and live Open Graph card.
                  </p>
                  <pre className="whitespace-pre-wrap rounded-xl border border-[#E5E0D8] bg-[#FAF8F5] p-3 text-xs text-[#181715] font-sans leading-relaxed">
                    {buildPublicShareMessage(shareTarget)}
                  </pre>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => flashCopy('group-msg', buildPublicShareMessage(shareTarget))}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#181715] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#C42026] cursor-pointer"
                    >
                      {copiedKey === 'group-msg' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedKey === 'group-msg' ? 'Copied for WeChat!' : 'Copy WeChat / Group Message'}
                    </button>
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(buildPublicShareMessage(shareTarget))}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Share on WhatsApp ↗
                    </a>
                    <button
                      type="button"
                      onClick={() => flashCopy('raw-url', `${window.location.origin}/poll/${shareTarget.id}`)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD7CE] bg-white px-3 py-2 text-xs font-medium text-[#4A4640] hover:border-[#181715] cursor-pointer"
                    >
                      {copiedKey === 'raw-url' ? 'Link Copied!' : 'Copy URL Only'}
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-[#E5E0D8] bg-[#FAF8F5] p-3 text-center space-y-2">
                  <img
                    src={`/api/public/polls/${shareTarget.id}/qr.png`}
                    alt="Poll QR Code"
                    className="mx-auto h-36 w-36 rounded-lg bg-white p-1"
                  />
                  <a
                    href={`/api/public/polls/${shareTarget.id}/qr.png?download=1`}
                    download={`poll-${shareTarget.id}-qr.png`}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C42026] hover:underline"
                  >
                    <Download className="h-3 w-3" />
                    Save QR PNG
                  </a>
                </div>
              </div>
            )}

            {/* Tab 2: WeChat / WhatsApp Personal 1-Click Ballots (Council & Registered Members) */}
            {shareTab === 'council_dm' && isAdmin && (
              <div className="space-y-3">
                <p className="text-xs leading-relaxed text-[#5E5952]">
                  Generate a unique, authenticated <strong>1-click ballot link</strong> for any member and send it via{' '}
                  <strong>WeChat DM</strong> or <strong>WhatsApp</strong> — works without SMTP and prevents duplicate votes automatically.
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  {shareTarget.audience === 'public' && (
                    <div className="inline-flex rounded-lg border border-[#E5E0D8] bg-[#FAF8F5] p-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setBallotGroup('members');
                          loadPersonalBallots(shareTarget.id, 'members', ballotSearch);
                        }}
                        className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                          ballotGroup === 'members' ? 'bg-[#181715] text-white' : 'text-[#5E5952] hover:text-[#181715]'
                        }`}
                      >
                        Registered Members
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setBallotGroup('council');
                          loadPersonalBallots(shareTarget.id, 'council', ballotSearch);
                        }}
                        className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                          ballotGroup === 'council' ? 'bg-[#181715] text-white' : 'text-[#5E5952] hover:text-[#181715]'
                        }`}
                      >
                        Council Members
                      </button>
                    </div>
                  )}

                  <input
                    type="text"
                    value={ballotSearch}
                    onChange={(e) => {
                      const val = e.target.value;
                      setBallotSearch(val);
                      loadPersonalBallots(shareTarget.id, ballotGroup, val);
                    }}
                    placeholder="Search name, WeChat, WhatsApp, email..."
                    className="flex-1 min-w-[200px] rounded-lg border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-1.5 text-xs focus:bg-white focus:border-[#C42026] focus:outline-none"
                  />
                </div>

                {councilBallotsLoading ? (
                  <div className="py-6 text-center text-xs text-[#7B746B]">Loading members...</div>
                ) : councilBallots.length === 0 ? (
                  <div className="rounded-xl border border-[#E5E0D8] bg-[#FAF8F5] p-4 text-xs text-[#6B655D]">
                    {ballotGroup === 'members' ? (
                      <>
                        No matching registered members found. Manage members in{' '}
                        <Link to="/admin/registrations" className="font-semibold text-[#C42026] underline">
                          Registrations
                        </Link>
                        .
                      </>
                    ) : (
                      <>
                        No active Council Access emails found. Add Council members in{' '}
                        <Link to="/admin/council-access" className="font-semibold text-[#C42026] underline">
                          Council Access
                        </Link>
                        .
                      </>
                    )}
                  </div>
                ) : (
                  <div className="max-h-72 overflow-y-auto divide-y divide-[#F0ECE5] rounded-xl border border-[#E5E0D8]">
                    {councilBallots.map((m) => (
                      <div key={`${ballotGroup}-${m.id}`} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-semibold text-[#181715]">
                              {m.member_name || m.email}
                            </span>
                            {m.membership_id && (
                              <span className="font-mono text-[10px] text-[#8A8379]">#{m.membership_id}</span>
                            )}
                            {m.hasVoted ? (
                              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200/80">
                                Voted ✓
                              </span>
                            ) : (
                              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-800 ring-1 ring-amber-200/80">
                                Pending
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-[#7B746B]">
                            {m.wechat_id && <span>WeChat: <strong className="font-mono text-[#4A4640]">{m.wechat_id}</strong></span>}
                            {m.whatsapp_id && <span>WhatsApp: <strong className="font-mono text-[#4A4640]">{m.whatsapp_id}</strong></span>}
                            {m.email && <span className="font-mono">{m.email}</span>}
                          </div>
                        </div>

                        {!m.hasVoted && !shareTarget.is_closed && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleMintCouncilBallot(m, 'wechat')}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1 text-[11px] font-medium text-[#181715] hover:border-[#C42026] hover:text-[#C42026] cursor-pointer"
                            >
                              {copiedKey === `dm-${m.id}` ? (
                                <>
                                  <Check className="h-3 w-3 text-emerald-700" />
                                  Copied for WeChat
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" />
                                  Copy for WeChat
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMintCouncilBallot(m, 'whatsapp')}
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                            >
                              <MessageCircle className="h-3 w-3" />
                              WhatsApp ↗
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Tab 3: Batch Email Ballots (via configured Resend / Google App Mail) */}
            {shareTab === 'email' && isAdmin && (
              <div className="space-y-3">
                {!mailConfigured ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950 space-y-2">
                    <div className="font-semibold">Email Provider Not Configured Yet</div>
                    <p>
                      To batch-email 1-click ballots directly from the portal, enable <strong>Resend</strong> or{' '}
                      <strong>Google App Mail</strong> in{' '}
                      <Link to="/admin/messages" className="font-semibold text-[#C42026] underline">
                        Admin Panel → Messages → Email Forwarding Backup
                      </Link>
                      . Meanwhile, you can use the <strong>WeChat / WhatsApp</strong> tabs above right away!
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="rounded-xl border border-[#E5E0D8] bg-[#FAF8F5] px-3.5 py-2.5 text-xs text-[#4A4640]">
                      Active mailer: <strong className="uppercase">{mailProvider}</strong>. Each recipient receives
                      clickable option buttons bound to their email; anyone who has already voted is skipped
                      automatically.
                    </div>

                    <div className="space-y-2">
                      <label className="block text-xs font-medium text-[#4A4640]">Recipient Group</label>
                      <select
                        value={emailTarget}
                        onChange={(e) => setEmailTarget(e.target.value as 'council' | 'members' | 'custom')}
                        className="w-full rounded-xl border border-[#DDD7CE] bg-white px-3 py-2 text-sm"
                      >
                        <option value="council">All Active Council Members ({councilEmailCount})</option>
                        {shareTarget.audience === 'public' && (
                          <option value="members">All Registered Members with Email ({memberEmailCount})</option>
                        )}
                        <option value="custom">Custom Email List</option>
                      </select>
                    </div>

                    {emailTarget === 'custom' && (
                      <div>
                        <label className="block text-xs font-medium text-[#4A4640]">
                          Emails (comma or newline separated)
                        </label>
                        <textarea
                          rows={3}
                          value={customEmails}
                          onChange={(e) => setCustomEmails(e.target.value)}
                          placeholder="member1@example.com, member2@example.com"
                          className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 font-mono text-xs focus:bg-white focus:border-[#C42026] focus:outline-none"
                        />
                      </div>
                    )}

                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        disabled={sendingEmails || shareTarget.is_closed}
                        onClick={handleSendEmailBallots}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#C42026] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9E181D] disabled:opacity-50 cursor-pointer"
                      >
                        <Send className="h-3.5 w-3.5" />
                        {sendingEmails ? 'Sending Ballots...' : 'Send 1-Click Email Ballots'}
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Publish Poll as Community Post Modal */}
      {postModalPoll && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setPostModalPoll(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E5E0D8] bg-white p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#EFEBE4] pb-3">
              <div>
                <h2 className="font-editorial text-xl font-semibold text-[#181715]">
                  Publish Poll as Community Post
                </h2>
                <p className="mt-0.5 text-xs text-[#6B655D]">
                  Attach an optional picture and embed the live poll + countdown directly in the story.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPostModalPoll(null)}
                className="rounded-lg p-1 text-[#7B746B] hover:bg-[#F5F1EA] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitCreatePost} className="space-y-4">
              {postModalErr && (
                <div className="rounded-xl bg-red-50 px-3.5 py-2 text-xs text-red-700">{postModalErr}</div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#4A4640]">Post Title</label>
                <input
                  type="text"
                  value={postTitle}
                  onChange={(e) => setPostTitle(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4A4640]">Intro Paragraph (Optional)</label>
                <textarea
                  rows={2}
                  value={postIntro}
                  onChange={(e) => setPostIntro(e.target.value)}
                  placeholder="Cast your vote below and follow live community poll results..."
                  className="mt-1 w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] px-3 py-2 text-sm focus:bg-white focus:border-[#C42026] focus:outline-none"
                />
              </div>

              {/* Attach Picture */}
              <div className="rounded-xl border border-[#E6DFD3] bg-[#FAF8F5] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-[#181715]">
                    <ImageIcon className="h-3.5 w-3.5 text-[#C42026]" />
                    Featured Picture (Optional)
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1 text-xs font-medium text-[#181715] hover:border-[#C42026] hover:text-[#C42026] cursor-pointer">
                      <Upload className="h-3.5 w-3.5" />
                      {postUploading ? 'Uploading...' : 'Upload Photo'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        disabled={postUploading}
                        onChange={(e) => handlePostImageUpload(e.target.files)}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={toggleMediaPicker}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDD7CE] bg-white px-2.5 py-1 text-xs font-medium text-[#181715] hover:border-[#181715] cursor-pointer"
                    >
                      <ImageIcon className="h-3.5 w-3.5" />
                      {showMediaPicker ? 'Hide Library' : 'Choose from Library'}
                    </button>
                  </div>
                </div>

                {postImage ? (
                  <div className="flex items-center gap-3 rounded-xl border border-[#E5E0D8] bg-white p-2.5">
                    <img src={postImage} alt="Selected cover" className="h-16 w-24 rounded-lg object-cover shrink-0" />
                    <div className="min-w-0 flex-1 truncate font-mono text-[11px] text-[#5E5952]">{postImage}</div>
                    <button
                      type="button"
                      onClick={() => setPostImage('')}
                      className="rounded-lg border border-red-200 px-2.5 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <p className="text-[11px] text-[#7B746B]">
                    Leave blank to auto-generate a warm editorial Community Poll cover card.
                  </p>
                )}

                {showMediaPicker && (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-56 overflow-y-auto pt-1">
                    {mediaChoices.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setPostImage(m.file_path);
                          setShowMediaPicker(false);
                        }}
                        className={`overflow-hidden rounded-lg border text-left transition-all cursor-pointer ${
                          postImage === m.file_path
                            ? 'border-[#C42026] ring-2 ring-[#C42026]'
                            : 'border-[#DDD7CE] hover:border-[#181715]'
                        }`}
                      >
                        <img src={m.file_path} alt={m.filename} className="h-20 w-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-2 text-sm font-medium text-[#181715] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={postBilingual}
                      onChange={(e) => togglePostBilingual(e.target.checked)}
                      className="h-4 w-4 accent-[#C42026]"
                    />
                    Include bilingual title &amp; intro
                  </label>
                  {postBilingual && (
                    <select
                      aria-label="Second language"
                      value={postSecondLang}
                      onChange={(e) => changePostSecondLang(e.target.value as 'zh' | 'fr')}
                      className="rounded-lg border border-[#DDD7CE] bg-[#FAF8F5] px-2.5 py-1 text-xs font-medium text-[#181715]"
                    >
                      <option value="zh">CN · 中文</option>
                      <option value="fr">FR · Français</option>
                    </select>
                  )}
                </div>

                <label className="flex items-center gap-2 text-sm font-medium text-[#181715] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={postFeatured}
                    onChange={(e) => setPostFeatured(e.target.checked)}
                    className="h-4 w-4 accent-[#C42026]"
                  />
                  <Star className="h-4 w-4 text-[#C42026]" />
                  Pin as #1 Featured Story on Landing Page
                </label>
              </div>

              <div className="flex justify-end gap-2 border-t border-[#EFEBE4] pt-4">
                <button
                  type="button"
                  onClick={() => setPostModalPoll(null)}
                  className="rounded-xl border border-[#DDD7CE] px-4 py-2 text-xs font-medium text-[#5E5952] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingPostId === postModalPoll.id}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#C42026] px-5 py-2 text-xs font-semibold text-white hover:bg-[#9E181D] disabled:opacity-60 cursor-pointer"
                >
                  <FilePlus2 className="h-3.5 w-3.5" />
                  {creatingPostId === postModalPoll.id ? 'Publishing...' : 'Publish Post'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
