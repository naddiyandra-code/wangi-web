import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import type { ActiveTab, LangCode, ThemeMode } from "../types";
import type { PeriodRange } from "../lib/format";
import { WangiLogo } from "./WangiLogo";
import { IconCalendar, IconEye, IconEyeOff, IconGear } from "./WangiIcons";

interface HeaderBarProps {
  activeTab: ActiveTab;
  language: LangCode;
  hideBalances: boolean;
  theme: ThemeMode;
  period: PeriodRange;
  showPeriodBar: boolean;
  onToggleLang: () => void;
  onToggleHide: () => void;
  onCycleTheme: () => void;
  onOpenSettings: () => void;
  onBackFromSettings: () => void;
  onHome: () => void;
  onPrevPeriod: () => void;
  onNextPeriod: () => void;
  onResetPeriod: () => void;
}

export function HeaderBar({
  activeTab,
  language,
  hideBalances,
  theme,
  period,
  showPeriodBar,
  onToggleLang,
  onToggleHide,
  onCycleTheme,
  onOpenSettings,
  onBackFromSettings,
  onHome,
  onPrevPeriod,
  onNextPeriod,
  onResetPeriod,
}: HeaderBarProps) {
  return (
    <div className="sticky top-0 z-30 bg-[var(--w-bg)]/95 backdrop-blur-md">
      {/* Top Bar */}
      <header className="mx-auto flex h-14 max-w-[760px] items-center justify-between px-4">
        <button
          type="button"
          onClick={onHome}
          className="flex items-center transition-opacity hover:opacity-90"
          aria-label="Ke beranda WangI"
        >
          <WangiLogo className="h-9 w-auto" />
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2.5">
          <button
            type="button"
            onClick={onToggleLang}
            title="Ganti bahasa ID / EN"
            className="rounded-lg px-2 py-1.5 text-[13px] font-medium tracking-wide text-[var(--w-mint)] transition-colors hover:bg-[var(--w-surface-2)]"
          >
            {language === "id" ? "EN" : "ID"}
          </button>

          <button
            type="button"
            onClick={onToggleHide}
            aria-label={hideBalances ? "Tampilkan saldo" : "Sembunyikan saldo"}
            title={hideBalances ? "Tampilkan saldo" : "Sembunyikan saldo"}
            className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--w-text)] transition-colors hover:bg-[var(--w-surface-2)]"
          >
            {hideBalances ? (
              <IconEyeOff className="h-[22px] w-[22px]" />
            ) : (
              <IconEye className="h-[22px] w-[22px]" />
            )}
          </button>

          <button
            type="button"
            onClick={onCycleTheme}
            aria-label={`Tema: ${theme}`}
            title={`Tema saat ini: ${theme === "auto" ? "Otomatis" : theme === "dark" ? "Gelap" : "Terang"}`}
            className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--w-text)] transition-colors hover:bg-[var(--w-surface-2)]"
          >
            {/* Exact Material brightness_auto solid 8-point starburst with bold letter */}
            <svg
              viewBox="0 0 24 24"
              className="h-[22px] w-[22px]"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M20 8.69V4h-4.69L12 .69 8.69 4H4v4.69L.69 12 4 15.31V20h4.69L12 23.31 15.31 20H20v-4.69L23.31 12 20 8.69Z" />
              <text
                x="12"
                y="15.5"
                textAnchor="middle"
                fontSize="10"
                fontWeight="800"
                fill="var(--w-bg)"
              >
                {theme === "auto" ? "A" : theme === "dark" ? "D" : "L"}
              </text>
            </svg>
          </button>

          <button
            type="button"
            onClick={activeTab === "settings" ? onBackFromSettings : onOpenSettings}
            aria-label="Pengaturan"
            title="Pengaturan"
            className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
              activeTab === "settings"
                ? "bg-[var(--w-mint-soft)] text-[var(--w-mint)]"
                : "text-[var(--w-text)] hover:bg-[var(--w-surface-2)]"
            }`}
          >
            <IconGear className="h-[22px] w-[22px]" />
          </button>
        </div>
      </header>

      {/* Secondary Row: Period Bar or Back to Settings Title */}
      {activeTab === "settings" ? (
        <div className="border-y border-[var(--w-border-soft)] bg-[var(--w-bg)]">
          <div className="mx-auto flex h-12 max-w-[760px] items-center gap-3 px-4">
            <button
              type="button"
              onClick={onBackFromSettings}
              aria-label="Kembali"
              className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--w-text)] transition-colors hover:bg-[var(--w-surface-2)]"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <h1 className="text-base font-medium text-[var(--w-text)]">
              {language === "id" ? "Pengaturan" : "Settings"}
            </h1>
          </div>
        </div>
      ) : (
        showPeriodBar && (
          <div className="border-y border-[var(--w-border-soft)] bg-[var(--w-bg)]">
            <div className="mx-auto flex h-11 max-w-[760px] items-center justify-between px-3">
              <button
                type="button"
                onClick={onPrevPeriod}
                aria-label="Periode sebelumnya"
                className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--w-text)] transition-colors hover:bg-[var(--w-surface-2)]"
              >
                <ChevronLeft className="h-4.5 w-4.5" strokeWidth={2.3} />
              </button>

              <button
                type="button"
                onClick={onResetPeriod}
                title="Klik untuk kembali ke periode aktif"
                className="inline-flex items-center gap-2 rounded-lg px-3 py-1 text-sm font-medium text-[var(--w-text)] transition-colors hover:bg-[var(--w-surface-2)]"
              >
                <IconCalendar className="h-4 w-4 text-[var(--w-mint)]" />
                <span className="tabular-nums whitespace-nowrap">{period.label}</span>
                <ChevronDown className="h-3.5 w-3.5 text-[var(--w-muted)]" />
              </button>

              <button
                type="button"
                onClick={onNextPeriod}
                aria-label="Periode berikutnya"
                className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--w-text)] transition-colors hover:bg-[var(--w-surface-2)]"
              >
                <ChevronRight className="h-4.5 w-4.5" strokeWidth={2.3} />
              </button>
            </div>
          </div>
        )
      )}
    </div>
  );
}
