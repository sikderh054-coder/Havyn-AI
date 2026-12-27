import {
  Archive,
  BookOpen,
  Info,
  Languages,
  MessageSquare,
  Moon,
  Plus,
  Settings,
  Sun,
  Trash2,
  X,
} from "lucide-react";
import { AppTab, BRAND, Language, Theme, VaultRecord } from "../types/havyn";
import { getStrings } from "../utils/i18n";
import { HavynLogoMark } from "./HavynLogo";

interface NavigationDrawerProps {
  open: boolean;
  activeTab: AppTab;
  studyLabEnabled: boolean;
  language: Language;
  theme: Theme;
  history: VaultRecord[];
  activeSessionId: string;
  onClose: () => void;
  onSelectTab: (tab: AppTab) => void;
  onNewChat: () => void;
  onOpenRecord: (rec: VaultRecord) => void;
  onDeleteRecord: (id: string) => void;
  onToggleTheme: () => void;
  onToggleLanguage: () => void;
  onOpenSettings: () => void;
  onOpenBrand: () => void;
}

export function NavigationDrawer({
  open,
  activeTab,
  studyLabEnabled,
  language,
  theme,
  history,
  activeSessionId,
  onClose,
  onSelectTab,
  onNewChat,
  onOpenRecord,
  onDeleteRecord,
  onToggleTheme,
  onToggleLanguage,
  onOpenSettings,
  onOpenBrand,
}: NavigationDrawerProps) {
  if (!open) return null;
  const t = getStrings(language);

  const navItems: Array<{ id: AppTab; label: string; Icon: typeof MessageSquare }> = [
    { id: "chat", label: t.tabChat, Icon: MessageSquare },
    ...(studyLabEnabled ? [{ id: "study" as const, label: t.tabStudy, Icon: BookOpen }] : []),
    { id: "vault", label: t.tabVault, Icon: Archive },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex"
      role="dialog"
      aria-modal="true"
      aria-label={t.menuLabel}
    >
      {/* Dim backdrop */}
      <div
        className="absolute inset-0 bg-black/45 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-out Sidebar Panel */}
      <aside className="relative z-10 flex h-full w-[292px] max-w-[85vw] flex-col border-r border-slate-200/80 bg-white text-slate-900 shadow-2xl dark:border-white/[0.07] dark:bg-[#14161B] dark:text-slate-100">
        {/* Safe-area top bar */}
        <div className="flex items-center justify-between px-4 pb-3 pt-safe-header">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenBrand();
            }}
            className="inline-flex min-h-[40px] items-center gap-2.5 rounded-xl pr-2 text-left transition-opacity hover:opacity-80"
          >
            <HavynLogoMark size="sm" />
            <span className="text-[15px] font-semibold tracking-tight text-slate-950 dark:text-white whitespace-nowrap">
              {BRAND.name}
            </span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-900/6 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.08] dark:hover:text-white"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* New Chat Action */}
        <div className="px-3 pb-3">
          <button
            type="button"
            onClick={() => {
              onNewChat();
              onClose();
            }}
            className="flex min-h-[44px] w-full items-center gap-2.5 rounded-2xl bg-slate-900/[0.06] px-4 text-sm font-medium text-slate-900 transition-colors hover:bg-slate-900/[0.11] dark:bg-white/[0.07] dark:text-white dark:hover:bg-white/[0.12]"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>{t.newChat}</span>
          </button>
        </div>

        {/* Primary Destinations (Pro Chat, Study Lab, Saved Vault) */}
        <nav aria-label="Workspace sections" className="space-y-0.5 px-3 pb-3">
          {navItems.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  onSelectTab(id);
                  onClose();
                }}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? "bg-slate-900 text-white dark:bg-white/[0.12] dark:text-white"
                    : "text-slate-700 hover:bg-slate-900/[0.05] hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/[0.06] dark:hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" strokeWidth={active ? 2.2 : 1.8} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Scrollable Chat & Study History */}
        <div className="flex min-h-0 flex-1 flex-col border-t border-slate-200/80 pt-3 dark:border-white/[0.06]">
          <div className="px-4 pb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            {t.recentHistory}
          </div>

          <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-0.5 havyn-scroll">
            {history.length === 0 ? (
              <p className="px-2 py-4 text-xs text-slate-400 dark:text-slate-500">
                {t.noHistoryYet}
              </p>
            ) : (
              history.slice(0, 40).map((rec) => {
                const isCurrent = rec.id === activeSessionId;
                return (
                  <div
                    key={rec.id}
                    className={`group flex items-center gap-1 rounded-xl px-2.5 py-1 transition-colors ${
                      isCurrent
                        ? "bg-slate-900/[0.06] dark:bg-white/[0.08]"
                        : "hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.05]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onOpenRecord(rec);
                        onClose();
                      }}
                      className="flex min-h-[38px] min-w-0 flex-1 items-center gap-2.5 text-left text-[13px] text-slate-700 dark:text-slate-200"
                    >
                      {rec.kind === "study" ? (
                        <BookOpen className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      ) : (
                        <MessageSquare className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      )}
                      <span className="truncate">{rec.title}</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteRecord(rec.id);
                      }}
                      aria-label={t.vaultDelete}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 opacity-70 transition-opacity hover:bg-rose-500/10 hover:text-rose-500 hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Footer Controls: Theme, Language, Settings & Brand */}
        <div className="border-t border-slate-200/80 p-3 pb-safe dark:border-white/[0.06] space-y-1.5">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={onToggleTheme}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-slate-900/[0.04] px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-900/[0.08] dark:bg-white/[0.05] dark:text-slate-200 dark:hover:bg-white/[0.09] whitespace-nowrap"
            >
              {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              <span>{theme === "dark" ? "Light" : "Dark"}</span>
            </button>

            <button
              type="button"
              onClick={onToggleLanguage}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-slate-900/[0.04] px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-900/[0.08] dark:bg-white/[0.05] dark:text-slate-200 dark:hover:bg-white/[0.09] whitespace-nowrap"
            >
              <Languages className="h-3.5 w-3.5" />
              <span>{language === "en" ? "বাংলা" : "English"}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSettings();
              }}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-900/[0.05] hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-white whitespace-nowrap"
            >
              <Settings className="h-3.5 w-3.5" />
              <span>{t.settings}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenBrand();
              }}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-900/[0.05] hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-white whitespace-nowrap"
            >
              <Info className="h-3.5 w-3.5" />
              <span>{t.aboutBrand}</span>
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
