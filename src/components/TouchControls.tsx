import { ArrowLeft, ArrowRight, Flame } from 'lucide-react';
import { TouchInputState } from '../game/core/InputManager';

interface TouchControlsProps {
  onControlChange: <K extends keyof TouchInputState>(key: K, pressed: boolean) => void;
}

export function TouchControls({ onControlChange }: TouchControlsProps) {
  const bindHold = (key: keyof TouchInputState) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      onControlChange(key, true);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      onControlChange(key, false);
    },
    onPointerCancel: () => onControlChange(key, false),
    onLostPointerCapture: () => onControlChange(key, false),
  });

  return (
    <div className="fixed inset-x-0 bottom-4 [@media(max-height:440px)]:bottom-2 z-20 pointer-events-none px-4 [@media(max-height:440px)]:px-3 safe-area-inset flex items-end justify-between">
      {/* Left-side Steering Pads + Horn & High-Beam Flash */}
      <div className="pointer-events-auto flex flex-col gap-2 [@media(max-height:440px)]:gap-1.5">
        <div className="flex items-center gap-2 [@media(max-height:440px)]:gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Horn / Korna"
            {...bindHold('horn')}
            className="px-3.5 h-10 [@media(max-height:440px)]:px-2.5 [@media(max-height:440px)]:h-8 rounded-xl bg-[#0b0e14]/85 active:bg-amber-500 active:text-slate-950 border border-white/20 text-amber-300 font-display font-bold text-[11px] [@media(max-height:440px)]:text-[10px] tracking-wider shadow-lg touch-none"
          >
            KORNA
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="High-Beam Flash / Selektör"
            {...bindHold('flash')}
            className="px-3.5 h-10 [@media(max-height:440px)]:px-2.5 [@media(max-height:440px)]:h-8 rounded-xl bg-[#0b0e14]/85 active:bg-sky-400 active:text-slate-950 border border-white/20 text-sky-300 font-mono-telemetry font-bold text-xs [@media(max-height:440px)]:text-[10px] shadow-lg touch-none"
          >
            ≡D SELEKTÖR
          </button>
        </div>

        <div className="flex items-center gap-3 [@media(max-height:440px)]:gap-2">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Steer Left"
            {...bindHold('left')}
            className="w-16 h-16 [@media(max-height:440px)]:w-14 [@media(max-height:440px)]:h-14 rounded-xl bg-[#0b0e14]/85 active:bg-amber-500 active:text-slate-950 border border-white/20 text-white flex items-center justify-center shadow-lg touch-none"
          >
            <ArrowLeft className="w-7 h-7 [@media(max-height:440px)]:w-6 [@media(max-height:440px)]:h-6" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Steer Right"
            {...bindHold('right')}
            className="w-16 h-16 [@media(max-height:440px)]:w-14 [@media(max-height:440px)]:h-14 rounded-xl bg-[#0b0e14]/85 active:bg-amber-500 active:text-slate-950 border border-white/20 text-white flex items-center justify-center shadow-lg touch-none"
          >
            <ArrowRight className="w-7 h-7 [@media(max-height:440px)]:w-6 [@media(max-height:440px)]:h-6" />
          </button>
        </div>
      </div>

      {/* Right-side Nitro, Drift, Brake & Gas Pedals */}
      <div className="pointer-events-auto flex items-end gap-2.5 [@media(max-height:440px)]:gap-2">
        <div className="flex flex-col gap-2 [@media(max-height:440px)]:gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Nitro Boost"
            {...bindHold('nitro')}
            className="w-14 h-12 [@media(max-height:440px)]:w-12 [@media(max-height:440px)]:h-10 rounded-xl bg-sky-600/90 active:bg-sky-400 text-white border border-sky-300/35 flex items-center justify-center font-display font-bold text-xs shadow-lg touch-none"
          >
            <Flame className="w-5 h-5 [@media(max-height:440px)]:w-4 [@media(max-height:440px)]:h-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Handbrake Drift"
            {...bindHold('drift')}
            className="w-14 h-12 [@media(max-height:440px)]:w-12 [@media(max-height:440px)]:h-10 rounded-xl bg-[#0b0e14]/85 active:bg-amber-500 active:text-slate-950 border border-white/20 text-slate-100 font-display font-bold text-xs [@media(max-height:440px)]:text-[10px] shadow-lg touch-none"
          >
            DRIFT
          </button>
        </div>

        <button
          type="button"
          tabIndex={-1}
          aria-label="Brake and Reverse"
          {...bindHold('brake')}
          className="w-16 h-20 [@media(max-height:440px)]:w-14 [@media(max-height:440px)]:h-16 rounded-xl bg-rose-700/90 active:bg-rose-500 border border-rose-300/35 text-white font-display font-bold text-xs [@media(max-height:440px)]:text-[11px] shadow-lg touch-none"
        >
          BRAKE
        </button>
        <button
          type="button"
          tabIndex={-1}
          aria-label="Accelerate"
          {...bindHold('gas')}
          className="w-16 h-24 [@media(max-height:440px)]:w-14 [@media(max-height:440px)]:h-20 rounded-xl bg-emerald-600/90 active:bg-emerald-400 active:text-slate-950 border border-emerald-300/35 text-white font-display font-bold text-sm [@media(max-height:440px)]:text-xs shadow-lg touch-none"
        >
          GAS
        </button>
      </div>
    </div>
  );
}
