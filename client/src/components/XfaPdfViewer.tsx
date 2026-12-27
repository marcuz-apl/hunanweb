import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, FileText, Loader2, ZoomIn, ZoomOut } from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import './xfaLayer.css';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

interface XfaPdfViewerProps {
  url: string;
  filename: string;
  zh: boolean;
}

interface PageEntry {
  pageNumber: number;
  width: number;
  height: number;
  xfaHtml: object | null;
  page: pdfjsLib.PDFPageProxy;
}

const simpleLinkService = {
  addLinkAttributes(link: HTMLAnchorElement, url: string) {
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  },
  getDestinationHash: () => '',
  getAnchorUrl: (hash: string) => hash,
};

function XfaPageCard({
  entry,
  scale,
  annotationStorage,
}: {
  entry: PageEntry;
  scale: number;
  annotationStorage: pdfjsLib.PDFDocumentProxy['annotationStorage'];
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const viewport = useMemo(() => entry.page.getViewport({ scale }), [entry, scale]);
  const xfaViewport = useMemo(() => viewport.clone({ dontFlip: true }), [viewport]);

  useEffect(() => {
    if (entry.xfaHtml) {
      const host = hostRef.current;
      if (!host) return;
      host.innerHTML = '';
      const layerDiv = document.createElement('div');
      host.appendChild(layerDiv);

      pdfjsLib.XfaLayer.render({
        viewport: xfaViewport,
        div: layerDiv,
        xfaHtml: entry.xfaHtml,
        annotationStorage,
        linkService: simpleLinkService as unknown as Parameters<typeof pdfjsLib.XfaLayer.render>[0]['linkService'],
        intent: 'display',
      });

      // Make inputs read-only in preview mode so users don't accidentally edit archived forms
      layerDiv.querySelectorAll('input, textarea, select').forEach((el) => {
        if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
          el.readOnly = true;
        }
        if (el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio')) {
          el.addEventListener('click', (e) => e.preventDefault());
        }
      });

      return () => {
        host.innerHTML = '';
      };
    }

    // Fallback for hybrid non-XFA pages: render onto canvas
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.floor(viewport.width * dpr);
    canvas.height = Math.floor(viewport.height * dpr);
    canvas.style.width = `${viewport.width}px`;
    canvas.style.height = `${viewport.height}px`;
    const renderTask = entry.page.render({
      canvas,
      canvasContext: ctx,
      viewport: entry.page.getViewport({ scale: scale * dpr }),
    });
    return () => {
      renderTask.cancel();
    };
  }, [entry, scale, annotationStorage, viewport, xfaViewport]);

  return (
    <div
      className="relative mx-auto overflow-hidden rounded-sm bg-white shadow-md ring-1 ring-black/10"
      style={{ width: `${viewport.width}px`, height: `${viewport.height}px` }}
    >
      {entry.xfaHtml ? (
        <div ref={hostRef} className="relative h-full w-full" />
      ) : (
        <canvas ref={canvasRef} className="block" />
      )}
    </div>
  );
}

export default function XfaPdfViewer({ url, filename, zh }: XfaPdfViewerProps) {
  const [pages, setPages] = useState<PageEntry[]>([]);
  const [annotationStorage, setAnnotationStorage] =
    useState<pdfjsLib.PDFDocumentProxy['annotationStorage'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [scale, setScale] = useState(1.25);

  useEffect(() => {
    let cancelled = false;

    setLoading(true);
    setError('');
    setPages([]);

    const task = pdfjsLib.getDocument({
      url,
      withCredentials: true,
      enableXfa: true,
    });

    task.promise
      .then(async (doc) => {
        if (cancelled) return;
        const entries: PageEntry[] = [];
        for (let i = 1; i <= doc.numPages; i++) {
          const page = await doc.getPage(i);
          const vp = page.getViewport({ scale: 1 });
          const xfaHtml = (await page.getXfa()) as object | null;
          entries.push({
            pageNumber: i,
            width: vp.width,
            height: vp.height,
            xfaHtml,
            page,
          });
        }
        if (!cancelled) {
          setAnnotationStorage(doc.annotationStorage);
          setPages(entries);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to render XFA PDF');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      task.destroy().catch(() => {});
    };
  }, [url]);

  if (loading) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 text-sm text-[#6B655D]">
        <Loader2 className="h-6 w-6 animate-spin text-[#C42026]" />
        <span>{zh ? '正在使用内置 XFA 引擎解析表单...' : 'Rendering Adobe XFA form...'}</span>
      </div>
    );
  }

  if (error || pages.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center p-6">
        <div className="max-w-md rounded-2xl border border-amber-200 bg-white p-7 text-center shadow-xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-700 ring-1 ring-amber-200">
            <FileText className="h-6 w-6" />
          </div>
          <h4 className="mt-4 font-editorial text-xl font-semibold text-[#181715]">
            {zh ? 'XFA 表单在线渲染失败' : 'Could Not Render XFA Form'}
          </h4>
          <p className="mt-2 text-sm text-[#5E5952]">
            {error || (zh ? '请下载后使用 Adobe Acrobat Reader 打开查看。' : 'Please download and open in Adobe Acrobat Reader.')}
          </p>
          <a
            href={url}
            download={filename}
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#C42026] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#9E181D] transition-colors"
          >
            <Download className="h-4 w-4" />
            {zh ? '下载文件' : 'Download File'}
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="xfa-viewer-root flex min-h-0 flex-1 flex-col">
      {/* XFA Viewer Sub-Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E1D9] bg-[#F4EFE7] px-4 py-2 sm:px-6">
        <div className="flex items-center gap-2 text-xs text-[#5E5952]">
          <span className="rounded-full bg-white px-2.5 py-0.5 font-medium text-[#3A3733] ring-1 ring-[#E2DAD0]">
            Adobe XFA
          </span>
          <span className="tabular-nums">
            {zh ? `共 ${pages.length} 页` : `${pages.length} ${pages.length === 1 ? 'page' : 'pages'}`}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setScale((s) => Math.max(0.6, Number((s - 0.15).toFixed(2))))}
            aria-label={zh ? '缩小' : 'Zoom out'}
            className="rounded-lg border border-[#DDD7CE] bg-white p-1.5 text-[#3A3733] hover:border-[#181715] cursor-pointer"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setScale(1.25)}
            className="min-w-[54px] rounded-lg border border-[#DDD7CE] bg-white px-2 py-1 text-center text-xs font-medium text-[#3A3733] tabular-nums hover:border-[#181715] cursor-pointer"
          >
            {Math.round(scale * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setScale((s) => Math.min(2.2, Number((s + 0.15).toFixed(2))))}
            aria-label={zh ? '放大' : 'Zoom in'}
            className="rounded-lg border border-[#DDD7CE] bg-white p-1.5 text-[#3A3733] hover:border-[#181715] cursor-pointer"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable XFA Pages */}
      <div className="flex-1 overflow-auto bg-[#DFD8CE] p-4 sm:p-6">
        <div className="flex flex-col items-center gap-5">
          {pages.map((entry) => (
            <div key={entry.pageNumber} className="flex flex-col items-center gap-1.5">
              {annotationStorage && (
                <XfaPageCard entry={entry} scale={scale} annotationStorage={annotationStorage} />
              )}
              <span className="text-[11px] font-medium text-[#5E5952] tabular-nums">
                {zh ? `第 ${entry.pageNumber} / ${pages.length} 页` : `Page ${entry.pageNumber} of ${pages.length}`}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
