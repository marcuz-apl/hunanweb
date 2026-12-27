import { useEffect, useState } from 'react';
import {
  Download,
  ExternalLink,
  File,
  FileSpreadsheet,
  FileText,
  Film,
  Image as ImageIcon,
  Loader2,
  X,
} from 'lucide-react';
import { api, formatBytes, type CouncilDocPreview } from '../lib/api';
import { useI18n } from '../lib/i18n';

interface DocumentPreviewModalProps {
  relPath: string | null;
  onClose: () => void;
}

function previewFileIcon(ext: string) {
  const e = ext.toLowerCase();
  if (['.xlsx', '.xls', '.csv'].includes(e)) return <FileSpreadsheet className="h-4.5 w-4.5 text-emerald-700 shrink-0" />;
  if (['.png', '.jpg', '.jpeg', '.webp', '.gif'].includes(e)) return <ImageIcon className="h-4.5 w-4.5 text-sky-700 shrink-0" />;
  if (['.mp4', '.webm'].includes(e)) return <Film className="h-4.5 w-4.5 text-amber-700 shrink-0" />;
  if (['.pdf', '.docx', '.doc', '.txt'].includes(e)) return <FileText className="h-4.5 w-4.5 text-[#C42026] shrink-0" />;
  return <File className="h-4.5 w-4.5 text-[#6B655D] shrink-0" />;
}

export function DocumentPreviewModal({ relPath, onClose }: DocumentPreviewModalProps) {
  const { lang } = useI18n();
  const zh = lang === 'zh';

  const [data, setData] = useState<CouncilDocPreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeSheetIdx, setActiveSheetIdx] = useState(0);

  useEffect(() => {
    if (!relPath) {
      setData(null);
      setError('');
      setActiveSheetIdx(0);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError('');
    setData(null);
    setActiveSheetIdx(0);

    api
      .getCouncilDocPreview(relPath)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load document preview');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [relPath]);

  useEffect(() => {
    if (!relPath) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [relPath, onClose]);

  if (!relPath) return null;

  const fallbackName = relPath.split('/').pop() || relPath;
  const fallbackExt = fallbackName.includes('.') ? '.' + fallbackName.split('.').pop() : '';
  const activeSheet =
    data?.kind === 'sheet' && data.sheets.length > 0
      ? data.sheets[Math.min(activeSheetIdx, data.sheets.length - 1)]
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-5 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={data?.filename || fallbackName}
      onClick={onClose}
    >
      <div
        className="flex h-[88vh] w-[94vw] max-w-[1280px] flex-col overflow-hidden rounded-2xl border border-[#DDD6CC] bg-[#FAF8F5] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E1D9] bg-white px-4 py-3 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            {previewFileIcon(data?.ext || fallbackExt)}
            <div className="min-w-0">
              <h3 className="truncate text-sm font-semibold text-[#181715] sm:text-base">
                {data?.filename || fallbackName}
              </h3>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#7B746B] tabular-nums">
                <span className="truncate max-w-[46vw]">{relPath}</span>
                {data && (
                  <>
                    <span>·</span>
                    <span className="uppercase">{data.ext.replace('.', '') || 'FILE'}</span>
                    <span>·</span>
                    <span>{formatBytes(data.size_bytes)}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {data && (data.kind === 'pdf' || data.kind === 'image') && (
              <a
                href={data.downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD7CE] bg-[#FAF8F5] px-3.5 py-1.5 text-xs font-medium text-[#3A3733] hover:border-[#C42026] hover:text-[#C42026] transition-colors"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{zh ? '新标签页打开' : 'Open Tab'}</span>
              </a>
            )}
            {data && (
              <a
                href={data.downloadUrl}
                download={data.filename}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#C42026] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#9E181D] transition-colors"
              >
                <Download className="h-3.5 w-3.5" />
                {zh ? '下载文件' : 'Download'}
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={zh ? '关闭预览' : 'Close preview'}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[#DDD7CE] bg-[#FAF8F5] text-[#3A3733] hover:border-[#181715] hover:bg-[#181715] hover:text-white transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
          {loading ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 text-sm text-[#6B655D]">
              <Loader2 className="h-6 w-6 animate-spin text-[#C42026]" />
              <span>{zh ? '正在加载文档预览...' : 'Loading document preview...'}</span>
            </div>
          ) : error ? (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <div className="max-w-md rounded-2xl border border-red-200 bg-white p-6">
                <p className="text-sm font-medium text-red-700">{error}</p>
                <button
                  type="button"
                  onClick={onClose}
                  className="mt-4 rounded-full border border-[#DDD7CE] px-4 py-1.5 text-xs font-medium text-[#3A3733] hover:border-[#181715] cursor-pointer"
                >
                  {zh ? '关闭' : 'Close'}
                </button>
              </div>
            </div>
          ) : !data ? null : data.kind === 'pdf' ? (
            data.xfaWarning ? (
              <div className="flex flex-1 items-center justify-center p-6 sm:p-10">
                <div className="max-w-lg rounded-2xl border border-amber-200 bg-white p-7 sm:p-8 text-center shadow-xs">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-700 ring-1 ring-amber-200">
                    <FileText className="h-6 w-6" />
                  </div>
                  <h4 className="mt-4 font-editorial text-xl font-semibold text-[#181715]">
                    {zh ? 'Adobe XFA 动态政府表单 PDF' : 'Adobe XFA Dynamic Form PDF'}
                  </h4>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#5E5952]">
                    {zh
                      ? '该文件为阿尔伯塔省政府专用的 Adobe LiveCycle XFA 动态表单（如 REG3185 / REG0022 / REG3069）。Chrome、Edge 与 Safari 内置阅读器均不支持 XFA，因此在线打开会仅显示“Please wait...”。请下载后使用 Adobe Acrobat Reader 打开（或使用 Firefox 浏览器直接打开）。'
                      : 'This file is an Adobe LiveCycle XFA dynamic government form (such as Alberta REG3185 / REG0022 / REG3069). Chrome, Edge, and Safari cannot render XFA forms inline and only show a "Please wait..." stub. Please download it to open in Adobe Acrobat Reader (or open in Firefox).'}
                  </p>
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                    <a
                      href={data.downloadUrl}
                      download={data.filename}
                      className="inline-flex items-center gap-2 rounded-full bg-[#C42026] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#9E181D] transition-colors"
                    >
                      <Download className="h-4 w-4" />
                      {zh ? '下载并用 Adobe Reader 打开' : 'Download for Adobe Reader'}
                    </a>
                    <a
                      href={data.downloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD7CE] bg-[#FAF8F5] px-4 py-2.5 text-sm font-medium text-[#3A3733] hover:border-[#181715] transition-colors"
                    >
                      <ExternalLink className="h-4 w-4" />
                      {zh ? '新标签页尝试打开' : 'Try in Browser Tab'}
                    </a>
                  </div>
                </div>
              </div>
            ) : (
              <iframe
                src={data.downloadUrl}
                title={data.filename}
                className="h-full w-full border-0 bg-[#525659]"
              />
            )
          ) : data.kind === 'docx' ? (
            <div className="flex-1 overflow-y-auto p-4 sm:p-8">
              <div className="mx-auto max-w-4xl rounded-xl border border-[#E6E1D9] bg-white p-6 sm:p-10 shadow-xs">
                {data.html ? (
                  <div
                    className="article-prose doc-preview-prose prose prose-stone max-w-none"
                    dangerouslySetInnerHTML={{ __html: data.html }}
                  />
                ) : (
                  <p className="text-sm text-[#6B655D]">
                    {zh ? '该 Word 文档中没有可显示的文本内容。' : 'This Word document appears to be empty.'}
                  </p>
                )}
              </div>
            </div>
          ) : data.kind === 'sheet' ? (
            <div className="flex min-h-0 flex-1 flex-col">
              {/* Sheet Tabs */}
              {data.sheets.length > 0 && (
                <div className="flex items-center justify-between gap-3 border-b border-[#E6E1D9] bg-[#F4EFE7] px-4 py-2 sm:px-6">
                  <div className="flex items-center gap-1.5 overflow-x-auto">
                    {data.sheets.map((sh, idx) => (
                      <button
                        key={sh.name}
                        type="button"
                        onClick={() => setActiveSheetIdx(idx)}
                        className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                          idx === activeSheetIdx
                            ? 'bg-white text-[#C42026] shadow-xs ring-1 ring-[#E2DAD0]'
                            : 'text-[#5E5952] hover:bg-white/60 hover:text-[#181715]'
                        }`}
                      >
                        {sh.name}
                      </button>
                    ))}
                  </div>
                  {activeSheet && (
                    <span className="shrink-0 text-[11px] text-[#7B746B] tabular-nums">
                      {activeSheet.truncated
                        ? zh
                          ? `显示前 ${activeSheet.rows.length} / ${activeSheet.totalRows} 行`
                          : `Showing ${activeSheet.rows.length} of ${activeSheet.totalRows} rows`
                        : zh
                          ? `共 ${activeSheet.rows.length} 行`
                          : `${activeSheet.rows.length} rows`}
                    </span>
                  )}
                </div>
              )}

              {/* Spreadsheet Grid */}
              <div className="flex-1 overflow-auto bg-white">
                {!activeSheet || activeSheet.rows.length === 0 ? (
                  <div className="flex h-full items-center justify-center p-8 text-sm text-[#6B655D]">
                    {zh ? '当前工作表为空。' : 'This sheet has no rows to display.'}
                  </div>
                ) : (
                  <table className="w-full border-collapse text-left text-xs sm:text-sm">
                    <thead className="sticky top-0 z-10 bg-[#F5F1EA] text-[#181715] shadow-[0_1px_0_#DDD6CC]">
                      <tr>
                        <th className="w-10 border-r border-[#E6E1D9] px-2.5 py-2 text-center text-[11px] font-medium text-[#8A8379] tabular-nums">
                          #
                        </th>
                        {activeSheet.rows[0].map((cell, cIdx) => (
                          <th
                            key={cIdx}
                            className="border-r border-[#E6E1D9] px-3 py-2 font-semibold whitespace-nowrap"
                          >
                            {cell || `Col ${cIdx + 1}`}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFEBE4]">
                      {activeSheet.rows.slice(1).map((row, rIdx) => (
                        <tr key={rIdx} className={rIdx % 2 === 1 ? 'bg-[#FCFBF8]' : 'bg-white'}>
                          <td className="border-r border-[#EFEBE4] bg-[#FAF8F5] px-2.5 py-2 text-center text-[11px] text-[#8A8379] tabular-nums">
                            {rIdx + 2}
                          </td>
                          {row.map((cell, cIdx) => (
                            <td
                              key={cIdx}
                              className="border-r border-[#EFEBE4] px-3 py-2 text-[#262320] whitespace-pre-wrap max-w-[360px]"
                            >
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          ) : data.kind === 'text' ? (
            <div className="flex-1 overflow-y-auto p-4 sm:p-8">
              <div className="mx-auto max-w-4xl rounded-xl border border-[#E6E1D9] bg-white p-6 shadow-xs">
                {data.truncated && (
                  <div className="mb-4 rounded-lg bg-amber-50 px-3.5 py-2 text-xs text-amber-800 ring-1 ring-amber-200/70">
                    {zh
                      ? '文件较大，当前仅显示前 256 KB 内容。请点击右上角下载完整文件。'
                      : 'Large text file truncated at 256 KB. Download the file to read it in full.'}
                  </div>
                )}
                <pre className="whitespace-pre-wrap break-words font-mono text-xs sm:text-sm leading-relaxed text-[#262320]">
                  {data.text}
                </pre>
              </div>
            </div>
          ) : data.kind === 'image' ? (
            <div className="flex flex-1 items-center justify-center overflow-auto bg-[#EFE7DA]/60 p-4 sm:p-8">
              <img
                src={data.downloadUrl}
                alt={data.filename}
                className="max-h-full max-w-full rounded-xl border border-[#DDD6CC] bg-white object-contain shadow-md"
              />
            </div>
          ) : data.kind === 'video' ? (
            <div className="flex flex-1 items-center justify-center bg-[#141312] p-4 sm:p-6">
              <video
                src={data.downloadUrl}
                controls
                playsInline
                className="max-h-full max-w-full rounded-xl"
              />
            </div>
          ) : (
            <div className="flex flex-1 items-center justify-center p-8">
              <div className="max-w-md rounded-2xl border border-[#E6E1D9] bg-white p-8 text-center shadow-xs">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FAF8F5] ring-1 ring-[#E6E1D9]">
                  {previewFileIcon(data.ext)}
                </div>
                <h4 className="mt-4 font-editorial text-xl font-semibold text-[#181715]">
                  {zh ? '该格式暂不支持在线预览' : 'Inline Preview Unavailable'}
                </h4>
                <p className="mt-2 text-sm text-[#5E5952]">
                  {zh
                    ? `格式 ${data.ext.toUpperCase() || ''} 需下载后在本地软件中打开查看。`
                    : data.reason || `Files with the ${data.ext.toUpperCase()} format require downloading to view locally.`}
                </p>
                <a
                  href={data.downloadUrl}
                  download={data.filename}
                  className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#C42026] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#9E181D] transition-colors"
                >
                  <Download className="h-4 w-4" />
                  {zh ? '下载到本地查看' : 'Download File'}
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
