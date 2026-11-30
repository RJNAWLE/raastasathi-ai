import React from "react";
import { Bus, Home, Map, Mic, Navigation, Settings } from "lucide-react";
import { AppScreen, LanguageCode } from "../types/api";
import { TRANSLATIONS } from "../i18n/translations";

interface NavbarProps {
  currentScreen: AppScreen;
  language: LanguageCode;
  onNavigate: (screen: AppScreen) => void;
  onLanguageChange: (lang: LanguageCode) => void;
  hasResults: boolean;
  hasGuidance: boolean;
}

const LANG_OPTIONS: { code: LanguageCode; short: string }[] = [
  { code: "mr-IN", short: "मराठी" },
  { code: "hi-IN", short: "हिन्दी" },
  { code: "en-IN", short: "EN" },
];

export const Navbar: React.FC<NavbarProps> = ({
  currentScreen,
  language,
  onNavigate,
  onLanguageChange,
  hasResults,
  hasGuidance,
}) => {
  const t = TRANSLATIONS[language];

  const navItems: { id: AppScreen; label: string; icon: React.ReactNode; disabled?: boolean }[] = [
    { id: "home", label: t.navHome, icon: <Home className="h-5 w-5" /> },
    { id: "voice", label: t.navVoice, icon: <Mic className="h-5 w-5" /> },
    { id: "results", label: t.navResults, icon: <Map className="h-5 w-5" />, disabled: !hasResults },
    { id: "guidance", label: t.navGuidance, icon: <Navigation className="h-5 w-5" />, disabled: !hasGuidance },
    { id: "settings", label: t.navSettings, icon: <Settings className="h-5 w-5" /> },
  ];

  return (
    <>
      <header className="sticky top-0 z-30 bg-brand-blue text-white shadow-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <button
            type="button"
            onClick={() => onNavigate("home")}
            className="flex shrink-0 items-center gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80 rounded-lg p-1"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-green-bright text-white shadow">
              <Bus className="h-6 w-6" />
            </div>
            <div>
              <span className="block whitespace-nowrap text-lg font-bold leading-tight">{t.appName}</span>
            </div>
          </button>

          {/* Desktop minimal nav */}
          <nav aria-label="Primary" className="hidden md:flex items-center gap-1 shrink-0">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                disabled={item.disabled}
                onClick={() => onNavigate(item.id)}
                className={`flex whitespace-nowrap items-center gap-1.5 rounded-lg px-2.5 lg:px-3 py-2 text-sm font-medium transition ${
                  currentScreen === item.id
                    ? "bg-white text-brand-blue shadow-sm"
                    : item.disabled
                      ? "opacity-40 cursor-not-allowed text-blue-100"
                      : "text-blue-100 hover:bg-brand-blue-light"
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </nav>

          {/* Quick language switcher */}
          <div
            role="group"
            aria-label={t.languageLabel}
            className="flex shrink-0 items-center rounded-xl bg-brand-blue-dark p-1 border border-blue-400/30"
          >
            {LANG_OPTIONS.map((opt) => (
              <button
                key={opt.code}
                type="button"
                onClick={() => onLanguageChange(opt.code)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  language === opt.code
                    ? "bg-brand-green-bright text-white shadow"
                    : "text-blue-100 hover:text-white"
                }`}
              >
                {opt.short}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Mobile bottom minimal navigation */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur md:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-5">
          {navItems.map((item) => {
            const active = currentScreen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={item.disabled}
                onClick={() => onNavigate(item.id)}
                className={`flex flex-col items-center justify-center py-2.5 text-[11px] font-medium transition ${
                  active
                    ? "text-brand-blue font-bold"
                    : item.disabled
                      ? "text-slate-300 cursor-not-allowed"
                      : "text-slate-600 hover:text-brand-blue"
                }`}
              >
                <span className={active ? "text-brand-green" : ""}>{item.icon}</span>
                <span className="mt-1 truncate max-w-[64px]">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
