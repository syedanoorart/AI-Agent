import React from 'react';

export function SkillPilotLogoMark({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sp-plane-grad" x1="4" y1="34" x2="36" y2="6" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#14B8A6" />
          <stop offset="100%" stopColor="#22D3EE" />
        </linearGradient>
      </defs>
      <path
        d="M5.5 18.8L34.5 6.5C35.8 5.95 37.05 7.2 36.45 8.5L24.2 35.5C23.55 36.9 21.55 36.8 21.05 35.35L17.4 24.6L31.2 11.4L14.8 21.8L5.7 21.95C4.15 21.95 4.05 19.4 5.5 18.8Z"
        fill="url(#sp-plane-grad)"
      />
    </svg>
  );
}

export function SkillPilotMascotAvatar({ className = 'w-10 h-10' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="sp-av-bg" cx="50%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#14B8A6" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#0B1A2E" />
        </radialGradient>
        <linearGradient id="sp-av-shell" x1="16" y1="12" x2="48" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F1F5F9" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </linearGradient>
        <linearGradient id="sp-av-visor" x1="20" y1="22" x2="44" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#071322" />
          <stop offset="100%" stopColor="#132741" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill="url(#sp-av-bg)" stroke="#14B8A6" strokeOpacity="0.55" strokeWidth="1.5" />
      <rect x="11" y="24" width="6" height="13" rx="3" fill="#14B8A6" />
      <rect x="47" y="24" width="6" height="13" rx="3" fill="#14B8A6" />
      <rect x="15" y="15" width="34" height="27" rx="13" fill="url(#sp-av-shell)" />
      <rect x="19" y="20" width="26" height="17" rx="8.5" fill="url(#sp-av-visor)" />
      <ellipse cx="26.5" cy="27.5" rx="2.6" ry="3.2" fill="#22D3EE" />
      <ellipse cx="37.5" cy="27.5" rx="2.6" ry="3.2" fill="#22D3EE" />
      <path d="M28.5 32.8C29.8 34.4 34.2 34.4 35.5 32.8" stroke="#22D3EE" strokeWidth="2" strokeLinecap="round" />
      <path d="M18 52C18 46.5 23.5 43.5 32 43.5C40.5 43.5 46 46.5 46 52" fill="url(#sp-av-shell)" />
      <path d="M29 48L35 45.5L32.8 51.5L31.2 48.8L29 48Z" fill="#14B8A6" />
    </svg>
  );
}

export function SkillPilotMascotHero({ className = 'w-44 h-44 sm:w-52 sm:h-52' }: { className?: string }) {
  return (
    <div
      className={`relative rounded-[16px] overflow-hidden border border-[#1E3A5F] bg-[#0B1A2E] shadow-lg ${className}`}
    >
      <img
        src="/src/assets/images/ai_companion_pilot_1795856126661.jpg"
        alt="SkillPilot AI Career Companion"
        className="w-full h-full object-cover"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B1A2E]/60 via-transparent to-transparent"
      />
    </div>
  );
}

export function ProjectLaptopGraphic({ className = 'w-28 h-24' }: { className?: string }) {
  return (
    <div className={`rounded-[10px] overflow-hidden border border-[#1E3A5F] bg-[#0B1A2E] ${className}`}>
      <img
        src="/src/assets/images/engineering_lab_circuit_1795856127600.jpg"
        alt="Engineering lab circuit mission visual"
        className="w-full h-full object-cover"
      />
    </div>
  );
}

export function RisingBarsGraphic({ className = 'w-20 h-16' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 92 70"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sp-bar-grad" x1="0" y1="66" x2="88" y2="12" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#14B8A6" />
          <stop offset="100%" stopColor="#22D3EE" />
        </linearGradient>
      </defs>
      <rect x="14" y="48" width="11" height="16" rx="2.5" fill="url(#sp-bar-grad)" fillOpacity="0.5" />
      <rect x="31" y="39" width="11" height="25" rx="2.5" fill="url(#sp-bar-grad)" fillOpacity="0.7" />
      <rect x="48" y="29" width="11" height="35" rx="2.5" fill="url(#sp-bar-grad)" fillOpacity="0.88" />
      <rect x="65" y="18" width="11" height="46" rx="2.5" fill="url(#sp-bar-grad)" />
      <path
        d="M12 43C32 39 54 27 77 10M77 10H67M77 10V19"
        stroke="#F5B942"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
