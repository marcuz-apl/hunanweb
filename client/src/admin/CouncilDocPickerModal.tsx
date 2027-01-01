import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, FileText, Folder, FolderOpen, Search, X } from 'lucide-react';
import { api, type CouncilDriveNode } from '../lib/api';

interface CouncilDocPickerModalProps {
  open: boolean;
  mode: 'file' | 'folder';
  title?: string;
  onClose: () => void;
  onSelect: (relPath: string) => void;
}

function filterTree(nodes: CouncilDriveNode[], q: string): CouncilDriveNode[] {
  if (!q) return nodes;
  const low = q.toLowerCase();
  const out: CouncilDriveNode[] = [];
  for (const n of nodes) {
    if (n.kind === 'folder') {
      const matchedChildren = filterTree(n.children || [], q);
      if (n.name.toLowerCase().includes(low) || n.relPath.toLowerCase().includes(low) || matchedChildren.length > 0) {
        out.push({ ...n, children: matchedChildren });
      }
    } else if (n.name.toLowerCase().includes(low) || n.relPath.toLowerCase().includes(low)) {
      out.push(n);
    }
  }
  return out;
}

export function CouncilDocPickerModal({ open, mode, title, onClose, onSelect }: CouncilDocPickerModalProps) {
  const [tree, setTree] = useState<CouncilDriveNode[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    setError('');
    api
      .getCouncilPortalFiles()
      .then((res) => {
        const items = res.items || [];
        setTree(items);
        // Auto-expand top-level folders
        const init: Record<string, boolean> = {};
        for (const n of items) {
          if (n.kind === 'folder') init[n.relPath] = true;
        }
        setExpanded(init);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load ./media/docs/drive/'))
      .finally(() => setLoading(false));
  }, [open]);

  const filtered = useMemo(() => filterTree(tree, query.trim()), [tree, query]);

  if (!open) return null;

  const toggle = (relPath: string) =>
    setExpanded((prev) => ({ ...prev, [relPath]: !prev[relPath] }));

  const renderNodes = (nodes: CouncilDriveNode[], depth = 0) => (
    <ul className={depth === 0 ? 'space-y-1' : 'mt-1 ml-4 border-l border-[#EFEBE4] pl-3 space-y-1'}>
      {nodes.map((node) => {
        if (node.kind === 'folder') {
          const isOpen = query.trim().length > 0 || Boolean(expanded[node.relPath]);
          return (
            <li key={node.relPath}>
              <div className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-[#FAF8F5]">
                <button
                  type="button"
                  onClick={() => toggle(node.relPath)}
                  className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-xs font-semibold text-[#181715] cursor-pointer"
                >
                  {isOpen ? (
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#7B746B]" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#7B746B]" />
                  )}
                  {isOpen ? (
                    <FolderOpen className="h-4 w-4 shrink-0 text-amber-600" />
                  ) : (
                    <Folder className="h-4 w-4 shrink-0 text-amber-600" />
                  )}
                  <span className="truncate">{node.name}</span>
                </button>
                {mode === 'folder' && (
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(node.relPath);
                      onClose();
                    }}
                    className="shrink-0 rounded-md bg-[#C42026] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#9E181D] cursor-pointer"
                  >
                    Select Folder
                  </button>
                )}
              </div>
              {isOpen && node.children && node.children.length > 0 && renderNodes(node.children, depth + 1)}
            </li>
          );
        }

        if (mode === 'folder') return null;

        return (
          <li key={node.relPath}>
            <button
              type="button"
              onClick={() => {
                onSelect(node.relPath);
                onClose();
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-[#3A3733] hover:bg-[#FDF2F2] hover:text-[#C42026] transition-colors cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5 shrink-0 text-[#C42026]" />
              <span className="truncate font-medium">{node.name}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="flex max-h-[82vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#E5E0D8] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#EFEBE4] bg-[#FAF8F5] px-5 py-3.5">
          <div>
            <h3 className="font-editorial text-lg font-semibold text-[#181715]">
              {title || (mode === 'folder' ? 'Choose Local Folder' : 'Choose Document File')}
            </h3>
            <p className="text-[11px] text-[#7B746B]">
              Browsing <code>./media/docs/drive/</code>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#7B746B] hover:bg-[#EFECE6] hover:text-[#181715] cursor-pointer"
            aria-label="Close picker"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-[#EFEBE4] px-5 py-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8A8379]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={mode === 'folder' ? 'Filter folders...' : 'Filter files or folders...'}
              className="w-full rounded-xl border border-[#DDD7CE] bg-[#FAF8F5] py-2 pr-3 pl-9 text-xs focus:border-[#C42026] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {loading ? (
            <p className="py-8 text-center text-xs text-[#7B746B]">Loading ./media/docs/drive/…</p>
          ) : error ? (
            <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">{error}</p>
          ) : filtered.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#7B746B]">
              No matching {mode === 'folder' ? 'folders' : 'files'} found in <code>./media/docs/drive/</code>.
            </p>
          ) : (
            renderNodes(filtered)
          )}
        </div>
      </div>
    </div>
  );
}
