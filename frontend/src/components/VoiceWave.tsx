import React from "react";

interface VoiceWaveProps {
  active: boolean;
}

export const VoiceWave: React.FC<VoiceWaveProps> = ({ active }) => {
  return (
    <div className="flex h-12 items-center justify-center gap-1.5" aria-hidden="true">
      {[0, 1, 2, 3, 4].map((idx) => (
        <span
          key={idx}
          className={`w-2 rounded-full bg-brand-green-bright transition-all ${
            active ? "h-10 voice-wave-bar" : "h-3 opacity-40"
          }`}
        />
      ))}
    </div>
  );
};
