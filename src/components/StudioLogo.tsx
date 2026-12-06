interface StudioLogoProps {
  accentColor?: string;
  size?: number;
}

export function StudioLogo({
  accentColor = '#1D4ED8',
  size = 26,
}: StudioLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect x="2" y="2" width="28" height="28" rx="7" fill={accentColor} />
      <rect x="7" y="8" width="8" height="7" rx="1.8" fill="#FFFFFF" />
      <rect x="17" y="8" width="8" height="7" rx="1.8" fill="#FFFFFF" fillOpacity="0.6" />
      <rect x="7" y="17" width="18" height="7" rx="1.8" fill="#FFFFFF" fillOpacity="0.9" />
    </svg>
  );
}
