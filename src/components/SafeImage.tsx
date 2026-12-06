import { useEffect, useState } from 'react';
import { Layers } from 'lucide-react';

interface SafeImageProps {
  src: string;
  alt: string;
  title: string;
  category?: string;
  className?: string;
  onRecoveredError?: (failedSrc: string) => void;
}

export function SafeImage({
  src,
  alt,
  title,
  category,
  className = 'w-full h-full object-cover',
  onRecoveredError,
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 via-slate-50 to-slate-200/70 p-4 text-center select-none"
      >
        <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-600 mb-2">
          <Layers className="w-4 h-4" />
        </div>
        <span className="text-xs font-medium text-slate-800 line-clamp-1">{title}</span>
        {category ? (
          <span className="text-[11px] text-slate-500 mt-0.5">{category} · Auto Fallback</span>
        ) : null}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      className={className}
      onError={() => {
        setFailed(true);
        onRecoveredError?.(src);
      }}
    />
  );
}
