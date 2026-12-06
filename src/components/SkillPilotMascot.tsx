import { motion } from 'motion/react';

export type MascotState = 'idle' | 'executing' | 'awaiting_approval' | 'error';

interface SkillPilotMascotProps {
  state?: MascotState;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  sm: 'w-12 h-12',
  md: 'w-20 h-20',
  lg: 'w-28 h-28',
};

/**
 * Friendly animated AI robot interface companion for SkillPilot AI.
 * Strictly a visual UI element reflecting real backend workflow state —
 * all reasoning and tool execution are performed by the server-side Gemini Career Agent.
 */
export function SkillPilotMascot({
  state = 'idle',
  size = 'md',
  className = '',
}: SkillPilotMascotProps) {
  const accentColor =
    state === 'executing'
      ? '#22D3EE'
      : state === 'awaiting_approval'
        ? '#A78BFA'
        : state === 'error'
          ? '#F87171'
          : '#38BDF8';

  const haloGradient =
    state === 'executing'
      ? 'from-cyan-400/35 via-blue-500/25 to-violet-500/20'
      : state === 'awaiting_approval'
        ? 'from-violet-500/35 via-blue-500/20 to-cyan-400/15'
        : state === 'error'
          ? 'from-red-500/30 via-amber-500/15 to-transparent'
          : 'from-blue-500/30 via-cyan-400/20 to-violet-500/15';

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${SIZE_MAP[size]} ${className}`}
      role="img"
      aria-label={`SkillPilot AI companion — ${
        state === 'executing'
          ? 'backend agent executing tools'
          : state === 'awaiting_approval'
            ? 'awaiting student approval'
            : state === 'error'
              ? 'attention needed'
              : 'ready'
      }`}
    >
      {/* Ambient Soft Luminous Aura */}
      <motion.div
        aria-hidden="true"
        className={`absolute inset-1 rounded-full bg-gradient-to-tr ${haloGradient} blur-xl pointer-events-none`}
        animate={
          state === 'executing'
            ? { scale: [0.94, 1.12, 0.94], opacity: [0.65, 1, 0.65] }
            : { scale: [0.96, 1.04, 0.96], opacity: [0.55, 0.8, 0.55] }
        }
        transition={{
          duration: state === 'executing' ? 1.8 : 4.2,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      />

      {/* Floating Robot Companion SVG */}
      <motion.svg
        viewBox="0 0 120 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative z-10 w-full h-full drop-shadow-[0_10px_22px_rgba(37,99,235,0.4)]"
        animate={
          state === 'executing'
            ? { y: [-3.5, 2.5, -3.5], rotate: [-1.5, 1.5, -1.5] }
            : { y: [-2.5, 2.5, -2.5] }
        }
        transition={{
          duration: state === 'executing' ? 2.1 : 3.8,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      >
        <defs>
          <linearGradient id="spShellGrad" x1="20" y1="18" x2="100" y2="106" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F8FAFC" />
            <stop offset="55%" stopColor="#DCE8FF" />
            <stop offset="100%" stopColor="#A5C0F7" />
          </linearGradient>
          <linearGradient id="spVisorGrad" x1="30" y1="36" x2="90" y2="74" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#071226" />
            <stop offset="100%" stopColor="#12264A" />
          </linearGradient>
          <linearGradient id="spTrimGrad" x1="18" y1="30" x2="102" y2="90" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#22D3EE" />
            <stop offset="50%" stopColor="#3B82F6" />
            <stop offset="100%" stopColor="#8B5CF6" />
          </linearGradient>
          <linearGradient id="spBodyGrad" x1="36" y1="78" x2="84" y2="112" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1E3A8A" />
            <stop offset="100%" stopColor="#0F1D3A" />
          </linearGradient>
        </defs>

        {/* Ground Hover Shadow */}
        <ellipse cx="60" cy="112" rx="24" ry="4" fill="#22D3EE" fillOpacity="0.18" />

        {/* Antenna Stem & Glowing Beacon */}
        <path d="M60 15V26" stroke="url(#spTrimGrad)" strokeWidth="3.2" strokeLinecap="round" />
        <circle cx="60" cy="13" r="5" fill={accentColor} />
        <circle cx="60" cy="13" r="8.5" stroke={accentColor} strokeOpacity="0.38" strokeWidth="1.5" />

        {/* Side Acoustic Ear Pods */}
        <rect x="16" y="45" width="9" height="22" rx="4.5" fill="url(#spTrimGrad)" />
        <rect x="95" y="45" width="9" height="22" rx="4.5" fill="url(#spTrimGrad)" />

        {/* Sleek Hovering Torso */}
        <path
          d="M39 84C39 79.5817 42.5817 76 47 76H73C77.4183 76 81 79.5817 81 84V95C81 101.627 75.6274 107 69 107H51C44.3726 107 39 101.627 39 95V84Z"
          fill="url(#spBodyGrad)"
          stroke="url(#spTrimGrad)"
          strokeWidth="1.6"
        />
        {/* Chest Core Light */}
        <rect x="51" y="86" width="18" height="7" rx="3.5" fill="#071226" stroke={accentColor} strokeOpacity="0.55" strokeWidth="1.2" />
        <circle cx="56" cy="89.5" r="1.8" fill={accentColor} />
        <circle cx="64" cy="89.5" r="1.8" fill="#8B5CF6" />

        {/* Friendly Floating Arms */}
        <path
          d="M32 84C27.5 85.5 25 90 26.5 94.5"
          stroke="#93C5FD"
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        <path
          d="M88 84C92.5 85.5 95 90 93.5 94.5"
          stroke="#93C5FD"
          strokeWidth="4.2"
          strokeLinecap="round"
        />

        {/* Smooth Rounded Head Shell */}
        <rect
          x="23"
          y="25"
          width="74"
          height="55"
          rx="24"
          fill="url(#spShellGrad)"
          stroke="url(#spTrimGrad)"
          strokeWidth="2.2"
        />

        {/* Subtle Specular Brow Highlight */}
        <path
          d="M38 31.5H82"
          stroke="#FFFFFF"
          strokeOpacity="0.8"
          strokeWidth="2.4"
          strokeLinecap="round"
        />

        {/* Deep Midnight Curved Visor */}
        <rect
          x="31"
          y="37"
          width="58"
          height="34"
          rx="14"
          fill="url(#spVisorGrad)"
          stroke={accentColor}
          strokeOpacity="0.5"
          strokeWidth="1.4"
        />

        {/* Expressive Eyes & Smile */}
        {state === 'executing' ? (
          <g>
            {/* Active Processing Eyes + Data Wave */}
            <circle cx="47" cy="51" r="4.5" fill="#22D3EE" />
            <circle cx="73" cy="51" r="4.5" fill="#22D3EE" />
            <circle cx="48.5" cy="49.5" r="1.4" fill="#FFFFFF" />
            <circle cx="74.5" cy="49.5" r="1.4" fill="#FFFFFF" />
            <motion.path
              d="M46 62C50 59.5 54 64.5 60 62C66 59.5 70 64.5 74 62"
              stroke="#22D3EE"
              strokeWidth="2.4"
              strokeLinecap="round"
              animate={{ opacity: [0.45, 1, 0.45] }}
              transition={{ duration: 0.9, repeat: Infinity, ease: 'easeInOut' }}
            />
          </g>
        ) : (
          <g>
            <g className="mascot-eye-blink">
              <rect x="42.5" y="45.5" width="9" height="11" rx="4.5" fill={accentColor} />
              <circle cx="48.2" cy="48.6" r="1.8" fill="#FFFFFF" />
            </g>
            <g className="mascot-eye-blink">
              <rect x="68.5" y="45.5" width="9" height="11" rx="4.5" fill={accentColor} />
              <circle cx="74.2" cy="48.6" r="1.8" fill="#FFFFFF" />
            </g>
            {/* Friendly Smile Arc */}
            <path
              d={
                state === 'error'
                  ? 'M52 64.5C55.5 61.5 64.5 61.5 68 64.5'
                  : 'M51.5 61.5C54.8 65.2 65.2 65.2 68.5 61.5'
              }
              stroke={accentColor}
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </g>
        )}
      </motion.svg>
    </div>
  );
}
