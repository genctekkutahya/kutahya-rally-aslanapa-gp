import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { Download, PlusSquare, Share, X } from 'lucide-react';
import { getSnapshot, promptInstall, subscribe } from '../pwa/installPrompt';

export function InstallAppButton() {
  const { canPrompt, isInstalled, isIos } = useSyncExternalStore(subscribe, getSnapshot);
  const [iosHelpOpen, setIosHelpOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const pressedOutsideRef = useRef(false);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (iosHelpOpen && !dialog.open) {
      dialog.showModal();
    } else if (!iosHelpOpen && dialog.open) {
      dialog.close();
    }
  }, [iosHelpOpen]);

  if (isInstalled || (!canPrompt && !isIos)) {
    return null;
  }

  const isOutsideDialog = (e: React.PointerEvent<HTMLDialogElement>) => {
    const dialog = dialogRef.current;
    if (!dialog) return false;
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  const handleClick = () => {
    if (canPrompt) {
      void promptInstall();
    } else if (isIos) {
      setIosHelpOpen(true);
    }
  };

  return (
    <>
      <button
        type="button"
        data-testid="pwa-install-btn"
        onClick={handleClick}
        className="w-full py-2.5 px-3 [@media(max-height:540px)]:py-1.5 [@media(max-height:540px)]:text-[11px] rounded-lg bg-[#0b0e14]/88 hover:bg-emerald-950/75 border border-emerald-400/40 text-emerald-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
      >
        <Download className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
        ANA EKRANA EKLE
      </button>

      {iosHelpOpen && (
        <dialog
          ref={dialogRef}
          aria-labelledby={titleId}
          onClose={() => setIosHelpOpen(false)}
          onPointerDown={(e) => {
            if (!('closedBy' in HTMLDialogElement.prototype)) {
              pressedOutsideRef.current = isOutsideDialog(e);
            }
          }}
          onPointerUp={(e) => {
            if (
              !('closedBy' in HTMLDialogElement.prototype) &&
              pressedOutsideRef.current &&
              isOutsideDialog(e)
            ) {
              setIosHelpOpen(false);
            }
            pressedOutsideRef.current = false;
          }}
          {...({ closedby: 'any' } as Record<string, string>)}
          className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-xl bg-[#0e131c] border border-white/15 text-slate-100 shadow-2xl p-5 backdrop:bg-black/72 open:flex flex-col gap-4"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h2 id={titleId} className="font-display font-bold text-lg tracking-wide text-white">
              ANA EKRANA EKLE
            </h2>
            <button
              type="button"
              autoFocus
              onClick={() => setIosHelpOpen(false)}
              aria-label="Kapat"
              className="w-8 h-8 rounded-lg bg-slate-800/85 hover:bg-slate-700 text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-xs text-slate-300 leading-relaxed">
            Safari&apos;de alttaki Paylaş (□↑) simgesine dokunun → &apos;Ana Ekrana Ekle&apos; seçin →
            &apos;Ekle&apos;.
          </p>

          <div className="flex flex-col gap-2.5 text-xs text-slate-200">
            <div className="flex items-center gap-2.5 p-2.5 rounded-lg bg-slate-900/80 border border-white/10">
              <Share className="w-4 h-4 text-sky-400 shrink-0" />
              <span>1. Alt çubuktaki Paylaş (□↑) simgesine dokunun.</span>
            </div>
            <div className="flex items-center gap-2.5 p-2.5 rounded-lg bg-slate-900/80 border border-white/10">
              <PlusSquare className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>2. &quot;Ana Ekrana Ekle&quot; seçeneğine dokunup &quot;Ekle&quot; deyin.</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIosHelpOpen(false)}
            className="w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-xs tracking-wider transition-colors cursor-pointer"
          >
            TAMAM
          </button>
        </dialog>
      )}
    </>
  );
}
