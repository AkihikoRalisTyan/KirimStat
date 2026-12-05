import { useState } from 'react';
import {
  Activity,
  Calculator,
  FlaskConical,
  RotateCcw,
  Truck,
} from 'lucide-react';

export type TabId = 'simulator' | 'calculator' | 'lab';

interface HeaderProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  onResetDefault: () => void;
}

export function Header({
  activeTab,
  onTabChange,
  onResetDefault,
}: HeaderProps) {
  const [logoFailed, setLogoFailed] = useState(false);

  const tabs: Array<{
    id: TabId;
    label: string;
    shortLabel: string;
    icon: typeof Activity;
  }> = [
    {
      id: 'simulator',
      label: 'Simulasi Interaktif',
      shortLabel: 'Simulasi',
      icon: Activity,
    },
    {
      id: 'calculator',
      label: 'Kalkulator Data',
      shortLabel: 'Kalkulator',
      icon: Calculator,
    },
    {
      id: 'lab',
      label: 'Lab Teori Penduga',
      shortLabel: 'Lab Teori',
      icon: FlaskConical,
    },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-[#E4E4E7] bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
        {/* Brand */}
        <div className="flex items-center gap-2.5">
          {!logoFailed ? (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white">
              <img
                src="/logo.png"
                alt="Logo KirimStat"
                onError={() => setLogoFailed(true)}
                className="h-8 w-8 object-contain"
              />
            </div>
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F96B07] text-white">
              <Truck className="h-4 w-4" />
            </div>
          )}
          <div className="leading-tight">
            <div className="flex items-center gap-2">
              <h1 className="text-base font-extrabold tracking-tight text-[#18181B] sm:text-lg">
                KirimStat
              </h1>
              <span className="hidden rounded-full border border-[#FED7AA] bg-[#FFF7ED] px-2 py-0.5 text-[11px] font-semibold text-[#EA580C] sm:inline-flex">
                Pendugaan Parameter
              </span>
            </div>
            <p className="hidden text-xs text-[#71717A] md:block">
              Lab Interaktif Statistika Inferensial
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav
          className="flex items-center gap-1 rounded-xl border border-[#E4E4E7] bg-[#F9FAFB] p-1"
          aria-label="Tab Simulator"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:text-sm ${
                  isActive
                    ? 'bg-[#F96B07] text-white shadow-xs'
                    : 'text-[#52525B] hover:bg-white hover:text-[#18181B]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="hidden sm:inline">{tab.label}</span>
                <span className="sm:hidden">{tab.shortLabel}</span>
              </button>
            );
          })}
        </nav>

        {/* Reset Button */}
        <button
          type="button"
          onClick={onResetDefault}
          title="Reset semua pengaturan ke kasus default"
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E4E7] bg-white px-3 py-1.5 text-xs font-semibold text-[#52525B] transition hover:border-[#FED7AA] hover:bg-[#FFF7ED] hover:text-[#EA580C] sm:text-sm"
        >
          <RotateCcw className="h-3.5 w-3.5 text-[#F96B07]" />
          <span className="hidden sm:inline">Reset</span>
        </button>
      </div>
    </header>
  );
}
