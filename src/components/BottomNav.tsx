import { Plus } from "lucide-react";
import type { ActiveTab, LangCode } from "../types";
import {
  IconCalendar,
  IconHandshake,
  IconHome,
  IconPiggy,
  IconReceipt,
  IconWallet,
} from "./WangiIcons";

interface BottomNavProps {
  activeTab: ActiveTab;
  language: LangCode;
  showFab: boolean;
  onNavigate: (tab: ActiveTab) => void;
  onOpenRecordSheet: () => void;
}

const ITEMS: Array<{
  id: Exclude<ActiveTab, "settings">;
  labelId: string;
  labelEn: string;
  icon: typeof IconHome;
}> = [
  { id: "home", labelId: "Home", labelEn: "Home", icon: IconHome },
  { id: "dompet", labelId: "Dompet", labelEn: "Wallets", icon: IconWallet },
  { id: "catat", labelId: "Catat", labelEn: "Log", icon: IconReceipt },
  { id: "tagihan", labelId: "Tagihan", labelEn: "Bills", icon: IconCalendar },
  { id: "nabung", labelId: "Nabung", labelEn: "Savings", icon: IconPiggy },
  { id: "piutang", labelId: "Piutang", labelEn: "Loans", icon: IconHandshake },
];

export function BottomNav({
  activeTab,
  language,
  showFab,
  onNavigate,
  onOpenRecordSheet,
}: BottomNavProps) {
  return (
    <>
      {showFab && (
        <button
          type="button"
          onClick={onOpenRecordSheet}
          aria-label="Catat transaksi baru"
          className="fixed bottom-[82px] right-4 z-30 flex h-14 w-14 items-center justify-center rounded-[18px] bg-[var(--w-mint-btn)] text-[var(--w-mint-btn-text)] shadow-lg shadow-black/25 transition-transform duration-150 hover:scale-[1.04] active:scale-95 md:right-[max(1rem,calc(50%-364px))]"
        >
          <Plus className="h-6 w-6" strokeWidth={2.4} />
        </button>
      )}

      <nav
        aria-label="Navigasi utama WangI"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--w-border-soft)] bg-[var(--w-bg)]/95 backdrop-blur-md"
      >
        <div className="mx-auto grid h-[68px] max-w-[760px] grid-cols-6 items-center px-1">
          {ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className="flex flex-col items-center justify-center gap-1 py-1.5 transition-colors"
              >
                <span
                  className={`flex h-8 w-14 items-center justify-center rounded-full transition-colors ${
                    isActive
                      ? "bg-[var(--w-mint-soft)] text-[var(--w-mint)]"
                      : "text-[var(--w-muted)]"
                  }`}
                >
                  <Icon className="h-[22px] w-[22px]" />
                </span>
                <span
                  className={`text-[10.5px] leading-none whitespace-nowrap ${
                    isActive
                      ? "font-medium text-[var(--w-mint)]"
                      : "text-[var(--w-muted)]"
                  }`}
                >
                  {language === "id" ? item.labelId : item.labelEn}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
