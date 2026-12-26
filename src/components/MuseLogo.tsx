interface MuseLogoProps {
  className?: string;
}

export function MuseLogo({ className = 'w-6 h-6' }: MuseLogoProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="muse-grad-stroke" x1="2" y1="2" x2="30" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#22d3ee" />
          <stop offset="55%" stopColor="#60a5fa" />
          <stop offset="100%" stopColor="#a78bfa" />
        </linearGradient>
        <linearGradient id="muse-grad-fill" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#a78bfa" stopOpacity="0.16" />
        </linearGradient>
      </defs>
      <rect
        x="2.5"
        y="2.5"
        width="27"
        height="27"
        rx="8"
        fill="url(#muse-grad-fill)"
        stroke="url(#muse-grad-stroke)"
        strokeWidth="1.5"
      />
      <path
        d="M9 21.5V11L16 17.2L23 11V21.5"
        stroke="url(#muse-grad-stroke)"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="10.2" r="1.5" fill="#22d3ee" />
    </svg>
  );
}
