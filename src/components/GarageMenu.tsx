import { useEffect, useId, useRef } from 'react';
import { Check, Palette, X } from 'lucide-react';
import { getVehicleById, VEHICLES, VehicleSpec } from '../game/config/vehicles';

interface GarageMenuProps {
  selectedVehicleId: string;
  selectedPaints: Record<string, string>;
  onSelectVehicle: (vehicleId: string) => void;
  onSelectPaint: (vehicleId: string, paintHex: string) => void;
  onClose: () => void;
}

function StatBar({ label, value, colorClass = 'bg-amber-400' }: { label: string; value: number; colorClass?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-slate-400">{label}</span>
        <span className="font-mono-telemetry font-semibold text-slate-100">{value}</span>
      </div>
      <div className="h-1.5 w-full rounded-sm bg-slate-800 overflow-hidden">
        <div className={`h-full ${colorClass} transition-all duration-200`} style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

/**
 * Left-docked Live 3D Showroom Garage Overlay.
 * Keeps the right two-thirds of the viewport completely clear so the player can inspect
 * all 4 iconic Turkish vehicles rotating live on the Aslanapa Center asphalt while switching paints.
 */
export function GarageMenu({
  selectedVehicleId,
  selectedPaints,
  onSelectVehicle,
  onSelectPaint,
  onClose,
}: GarageMenuProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }, []);

  const activeVehicle: VehicleSpec = getVehicleById(selectedVehicleId);
  const activePaintHex = selectedPaints[activeVehicle.id] || activeVehicle.primaryColor;
  const activePaintPreset =
    activeVehicle.paintPresets.find((p) => p.hex.toLowerCase() === activePaintHex.toLowerCase()) ??
    activeVehicle.paintPresets[0];

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      className="m-0 max-w-none max-h-none w-full h-full bg-transparent border-0 p-3 sm:p-4 [@media(max-height:540px)]:p-2 safe-area-inset text-slate-100 backdrop:bg-transparent overflow-hidden pointer-events-none open:flex items-stretch justify-between"
    >
      {/* Left Docked Showroom Control Panel */}
      <div className="pointer-events-auto w-full max-w-[430px] [@media(max-height:540px)]:max-w-[330px] max-h-full flex flex-col rounded-xl bg-[#0b1018]/94 border border-white/15 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-2.5 [@media(max-height:540px)]:px-3 [@media(max-height:540px)]:py-1.5 border-b border-white/10">
          <div>
            <h1 id={titleId} className="font-display font-bold text-lg sm:text-xl [@media(max-height:540px)]:text-base tracking-wide text-white">
              ASLANAPA GARAGE
            </h1>
            <p className="text-[11px] [@media(max-height:540px)]:hidden text-slate-400">
              Live 3D Showroom · {VEHICLES.length} Authentic Vehicles & Emblems
            </p>
          </div>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            aria-label="Close Garage"
            className="w-8 h-8 [@media(max-height:540px)]:w-7 [@media(max-height:540px)]:h-7 rounded-lg bg-slate-800/85 hover:bg-slate-700 text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Fleet List + Active Vehicle Specs & Live Paint Swatches */}
        <div className="flex-1 overflow-y-auto modal-scroll p-3.5 [@media(max-height:540px)]:p-2.5 flex flex-col gap-3 [@media(max-height:540px)]:gap-2">
          {/* Iconic Vehicle Selector Grid */}
          <div className="grid grid-cols-1 gap-1.5 [@media(max-height:540px)]:gap-1">
            {VEHICLES.map((v) => {
              const isSelected = v.id === activeVehicle.id;
              const vPaint = selectedPaints[v.id] || v.primaryColor;
              return (
                <button
                  key={v.id}
                  type="button"
                  data-testid={`garage-vehicle-${v.id}`}
                  onClick={() => onSelectVehicle(v.id)}
                  className={`w-full text-left px-3 py-2 [@media(max-height:540px)]:px-2.5 [@media(max-height:540px)]:py-1.5 rounded-lg border transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                    isSelected
                      ? 'bg-slate-800/95 border-amber-400'
                      : 'bg-slate-900/75 border-white/10 hover:border-white/25 hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-4 h-4 rounded-sm border border-white/30 shrink-0"
                      style={{ backgroundColor: vPaint }}
                    />
                    <div className="min-w-0">
                      <div className="font-display font-bold text-sm text-white truncate">
                        {v.name}
                      </div>
                      <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                        <span className="truncate">{v.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-telemetry text-slate-300 shrink-0">
                          TR {v.plate}
                        </span>
                      </div>
                    </div>
                  </div>
                  {isSelected && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-400 shrink-0">
                      <Check className="w-3.5 h-3.5" />
                      Selected
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Active Vehicle Details, Live Paint Swatches & Performance Stats */}
          <div className="rounded-lg bg-slate-900/80 border border-white/10 p-3.5 flex flex-col gap-2.5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display font-bold text-base sm:text-lg text-white">
                  {activeVehicle.name}
                </h2>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-400/30 font-mono-telemetry text-[10px] font-bold text-sky-300">
                    {activeVehicle.physics.isDieselTractor
                      ? 'DIESEL TORQUE'
                      : activeVehicle.physics.isAwd
                        ? 'AWD / 4x4'
                        : 'RWD'}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-950 border border-white/15 font-mono-telemetry text-[11px] font-semibold text-slate-200">
                    TR {activeVehicle.plate}
                  </span>
                </div>
              </div>
              <p className="text-xs text-slate-300 mt-1 leading-snug">
                {activeVehicle.tagline}
              </p>
            </div>

            {/* Live 3D Paint Color Picker */}
            <div className="pt-2.5 border-t border-white/10">
              <div className="flex items-center justify-between mb-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-slate-400">
                  <Palette className="w-3.5 h-3.5 text-amber-400" />
                  BOYA / PAINT
                </span>
                <span className="text-xs font-medium text-amber-300">
                  {activePaintPreset?.name}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {activeVehicle.paintPresets.map((preset) => {
                  const isActivePaint =
                    preset.hex.toLowerCase() === activePaintHex.toLowerCase();
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      title={preset.name}
                      aria-label={`Paint ${preset.name}`}
                      data-testid={`paint-${preset.id}`}
                      onClick={() => onSelectPaint(activeVehicle.id, preset.hex)}
                      className={`w-8 h-8 rounded-md border-2 transition-transform cursor-pointer flex items-center justify-center ${
                        isActivePaint
                          ? 'border-amber-400 scale-110 shadow-md'
                          : 'border-white/25 hover:scale-105 hover:border-white/60'
                      }`}
                      style={{ backgroundColor: preset.hex }}
                    >
                      {isActivePaint && (
                        <Check
                          className={`w-4 h-4 ${
                            preset.hex.toLowerCase() === '#ffffff' ||
                            preset.hex.toLowerCase() === '#f8fafc' ||
                            preset.hex.toLowerCase() === '#f1f5f9' ||
                            preset.hex.toLowerCase() === '#f3f4f6' ||
                            preset.hex.toLowerCase() === '#fef3c7' ||
                            preset.hex.toLowerCase() === '#d6c7b2' ||
                            preset.hex.toLowerCase() === '#c9b89e'
                              ? 'text-slate-900'
                              : 'text-white'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4 Performance Stat Bars */}
            <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 pt-2.5 border-t border-white/10">
              <StatBar label="Speed" value={activeVehicle.stats.speed} />
              <StatBar label="Torque / Accel" value={activeVehicle.stats.torque} colorClass="bg-sky-400" />
              <StatBar label="Drift / Handling" value={activeVehicle.stats.handling} colorClass="bg-emerald-400" />
              <StatBar label="Off-Road" value={activeVehicle.stats.offRoad} colorClass="bg-orange-400" />
            </div>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="flex items-center justify-between px-4 py-3 [@media(max-height:540px)]:px-3 [@media(max-height:540px)]:py-2 border-t border-white/10 bg-[#080c12]">
          <span className="text-[11px] text-slate-400 [@media(max-height:540px)]:text-[10px]">
            360° Live View · Aslanapa Center
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 [@media(max-height:540px)]:px-3 [@media(max-height:540px)]:py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs tracking-wider transition-colors cursor-pointer whitespace-nowrap"
          >
            CONFIRM VEHICLE
          </button>
        </div>
      </div>

      {/* Subtle Floating Plate Caption in Bottom-Right Open Showroom Area */}
      <div className="hidden lg:flex flex-col items-end justify-end pb-2 pr-2 select-none">
        <div className="text-right telemetry-stroke">
          <div className="font-display font-bold text-2xl tracking-wide text-white">
            {activeVehicle.name}
          </div>
          <div className="text-xs font-mono-telemetry text-amber-300 mt-0.5">
            {activePaintPreset?.name} · TR {activeVehicle.plate}
          </div>
        </div>
      </div>
    </dialog>
  );
}
