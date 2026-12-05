import { useState } from 'react';
import {
  Activity,
  Calculator,
  FlaskConical,
  RotateCcw,
  Sparkles,
  Truck,
} from 'lucide-react';
import { QUICK_PRESETS, type PresetItem, type SimulatorConfig } from '../lib/presets';

export type TabId = 'simulator' | 'calculator' | 'lab';

interface HeaderProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  config: SimulatorConfig;
  activePresetId: string | null;
  onApplyPreset: (preset: PresetItem) => void;
  onResetDefault: () => void;
}

export function Header({
  activeTab,
  onTabChange,
  config,
  activePresetId,
  onApplyPreset,
  onResetDefault,
}: HeaderProps) {
  const [logoFailed, setLogoFailed] = useState(false);

  const tabs: Array<{
    id: TabId;
    label: string;
    subtitle: string;
    icon: typeof Activity;
  }> = [
    {
      id: 'simulator',
      label: 'Simulasi Monte Carlo',
      subtitle: 'Demo Utama',
      icon: Activity,
    },
    {
      id: 'calculator',
      label: 'Kalkulator Data Sampel',
      subtitle: 'Data Mentah',
      icon: Calculator,
    },
    {
      id: 'lab',
      label: 'Lab Kriteria Penduga',
      subtitle: 'Bukti Teori',
      icon: FlaskConical,
    },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-[#E4E4E7] bg-white/95 backdrop-blur">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        {/* Top Row: Branding + Active Route + Reset Button */}
        <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
          <div className="flex items-center gap-3.5">
            {!logoFailed ? (
              <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white">
                <img
                  src="/logo.png"
                  alt="Logo KirimStat"
                  onError={() => setLogoFailed(true)}
                  className="h-10 w-10 object-contain"
                />
              </div>
            ) : (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F96B07] text-white">
                <Truck className="h-5 w-5" />
              </div>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-extrabold tracking-tight text-[#18181B] sm:text-xl">
                  KirimStat
                </h1>
                <span className="inline-flex items-center rounded-full border border-[#FED7AA] bg-[#FFF7ED] px-2.5 py-0.5 text-xs font-semibold text-[#EA580C]">
                  Pendugaan Parameter
                </span>
              </div>
              <p className="text-xs text-[#52525B] sm:text-sm">
                <span className="font-medium text-[#71717A]">
                  Lab Pendugaan Parameter Waktu Pengiriman
                </span>{' '}
                •{' '}
                <span className="font-semibold text-[#18181B]">
                  {config.routeLabel}
                </span>{' '}
                <span className="hidden font-mono text-xs text-[#71717A] tabular-nums md:inline">
                  (μ = {config.mu.toFixed(1)} jam, σ = {config.sigma.toFixed(1)}{' '}
                  jam, n = {config.n}, SK {config.confidenceLevel}% •{' '}
                  {config.varianceMode === 'unknown'
                    ? 'Distribusi t'
                    : 'Distribusi Z'}
                  )
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onResetDefault}
            className="inline-flex items-center gap-2 rounded-xl border border-[#E4E4E7] bg-white px-3.5 py-2 text-sm font-semibold text-[#18181B] transition hover:border-[#FED7AA] hover:bg-[#FFF7ED] hover:text-[#EA580C] active:scale-[0.98]"
          >
            <RotateCcw className="h-4 w-4 text-[#F96B07]" />
            Reset ke Kasus Default
          </button>
        </div>

        {/* Navigation Tabs & Quick Presets */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E4E7] py-2.5">
          <nav className="flex flex-wrap gap-1.5" aria-label="Tab Simulator">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onTabChange(tab.id)}
                  className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                    isActive
                      ? 'bg-[#F96B07] text-white'
                      : 'text-[#52525B] hover:bg-[#F9FAFB] hover:text-[#18181B]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{tab.label}</span>
                  <span
                    className={`hidden rounded-md px-1.5 py-0.5 text-[11px] font-medium sm:inline-block ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-[#F9FAFB] text-[#71717A]'
                    }`}
                  >
                    {tab.subtitle}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Quick Demo Presets */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-[#71717A]">
              <Sparkles className="h-3.5 w-3.5 text-[#F96B07]" />
              Preset:
            </span>
            {QUICK_PRESETS.map((preset) => {
              const isSelected = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onApplyPreset(preset)}
                  title={preset.shortDesc}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                    isSelected
                      ? 'bg-[#F96B07] text-white'
                      : 'border border-[#E4E4E7] bg-white text-[#52525B] hover:border-[#FED7AA] hover:bg-[#FFF7ED] hover:text-[#EA580C]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </header>
  );
}
