import React from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { LanguageCode } from "../types/api";
import { TRANSLATIONS } from "../i18n/translations";

interface DataIntegrityBannerProps {
  isVerified: boolean;
  disclaimer: string;
  language: LanguageCode;
}

export const DataIntegrityBanner: React.FC<DataIntegrityBannerProps> = ({
  isVerified,
  disclaimer,
  language,
}) => {
  const t = TRANSLATIONS[language];

  return (
    <div
      role="status"
      className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm ${
        isVerified
          ? "border-emerald-200 bg-emerald-50 text-emerald-900"
          : "border-amber-200 bg-amber-50 text-amber-950"
      }`}
    >
      {isVerified ? (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
      ) : (
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
      )}
      <div>
        <span className="font-bold mr-1.5">
          {isVerified ? t.verifiedBadge : t.sampleBadge}:
        </span>
        <span>{disclaimer}</span>
      </div>
    </div>
  );
};
