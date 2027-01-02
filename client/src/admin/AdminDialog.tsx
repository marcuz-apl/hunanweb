import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info, Trash2, X } from 'lucide-react';

export interface ConfirmDialogOptions {
  title: string;
  message: string;
  detail?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
}

export interface AlertDialogOptions {
  title: string;
  message: string;
  tone?: 'error' | 'info' | 'success';
  okLabel?: string;
}

interface AdminDialogContextValue {
  confirmDialog: (opts: ConfirmDialogOptions) => Promise<boolean>;
  alertDialog: (opts: AlertDialogOptions) => Promise<void>;
}

const AdminDialogContext = createContext<AdminDialogContextValue | null>(null);

type ActiveDialog =
  | ({ kind: 'confirm' } & ConfirmDialogOptions)
  | ({ kind: 'alert' } & AlertDialogOptions);

export function AdminDialogProvider({ children }: { children: ReactNode }) {
  const [dialog, setDialog] = useState<ActiveDialog | null>(null);
  const resolverRef = useRef<((val: boolean) => void) | null>(null);

  const settle = useCallback((result: boolean) => {
    const fn = resolverRef.current;
    resolverRef.current = null;
    setDialog(null);
    fn?.(result);
  }, []);

  const confirmDialog = useCallback((opts: ConfirmDialogOptions) => {
    if (resolverRef.current) resolverRef.current(false);
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
      setDialog({ kind: 'confirm', ...opts });
    });
  }, []);

  const alertDialog = useCallback((opts: AlertDialogOptions) => {
    if (resolverRef.current) resolverRef.current(false);
    return new Promise<void>((resolve) => {
      resolverRef.current = () => resolve();
      setDialog({ kind: 'alert', ...opts });
    });
  }, []);

  useEffect(() => {
    if (!dialog) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        settle(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialog, settle]);

  return (
    <AdminDialogContext.Provider value={{ confirmDialog, alertDialog }}>
      {children}
      {dialog && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
          onClick={() => settle(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md overflow-hidden rounded-2xl border border-[#E5E0D8] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EFEBE4] bg-[#FAF8F5] px-5 py-3.5">
              <h3 className="flex items-center gap-2 font-editorial text-lg font-semibold text-[#181715]">
                {dialog.kind === 'alert' ? (
                  dialog.tone === 'success' ? (
                    <CheckCircle2 className="h-4.5 w-4.5 text-emerald-600" />
                  ) : dialog.tone === 'info' ? (
                    <Info className="h-4.5 w-4.5 text-[#0B4F8A]" />
                  ) : (
                    <AlertCircle className="h-4.5 w-4.5 text-[#C42026]" />
                  )
                ) : (dialog.tone ?? 'danger') === 'danger' ? (
                  <Trash2 className="h-4 w-4 text-[#C42026]" />
                ) : (
                  <Info className="h-4 w-4 text-[#0B4F8A]" />
                )}
                {dialog.title}
              </h3>
              <button
                type="button"
                onClick={() => settle(false)}
                aria-label="Close dialog"
                className="rounded-lg p-1 text-[#7B746B] hover:bg-[#EFECE6] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 p-5">
              <p className="text-sm font-medium leading-snug text-[#181715]">{dialog.message}</p>
              {dialog.kind === 'confirm' && dialog.detail && (
                <p className="text-xs leading-relaxed text-[#6B655D]">{dialog.detail}</p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                {dialog.kind === 'confirm' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => settle(false)}
                      className="rounded-xl border border-[#DDD7CE] px-4 py-2 text-xs font-medium text-[#5E5952] hover:border-[#181715] cursor-pointer"
                    >
                      {dialog.cancelLabel || 'Cancel'}
                    </button>
                    <button
                      type="button"
                      autoFocus
                      onClick={() => settle(true)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white cursor-pointer ${
                        (dialog.tone ?? 'danger') === 'danger'
                          ? 'bg-[#C42026] hover:bg-[#9E181D]'
                          : 'bg-[#0B4F8A] hover:bg-[#083B68]'
                      }`}
                    >
                      {(dialog.tone ?? 'danger') === 'danger' && <Trash2 className="h-3.5 w-3.5" />}
                      {dialog.confirmLabel || 'Delete'}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    autoFocus
                    onClick={() => settle(true)}
                    className="rounded-xl bg-[#181715] px-5 py-2 text-xs font-semibold text-white hover:bg-[#C42026] cursor-pointer"
                  >
                    {dialog.okLabel || 'OK'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminDialogContext.Provider>
  );
}

export function useAdminDialog(): AdminDialogContextValue {
  const ctx = useContext(AdminDialogContext);
  if (!ctx) {
    throw new Error('useAdminDialog must be used inside AdminDialogProvider');
  }
  return ctx;
}
