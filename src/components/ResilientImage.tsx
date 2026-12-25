import { useState, useEffect } from 'react';
import { resolveImageUrl } from '../data/defaults';

interface ResilientImageProps {
  src?: string;
  fallbackSrc: string;
  alt: string;
  className?: string;
  loading?: 'lazy' | 'eager';
}

export function ResilientImage({
  src,
  fallbackSrc,
  alt,
  className = '',
  loading = 'lazy',
}: ResilientImageProps) {
  const [currentSrc, setCurrentSrc] = useState(() => resolveImageUrl(src, fallbackSrc));
  const [failedAll, setFailedAll] = useState(false);

  useEffect(() => {
    setCurrentSrc(resolveImageUrl(src, fallbackSrc));
    setFailedAll(false);
  }, [src, fallbackSrc]);

  if (failedAll) {
    return (
      <div
        className={`flex items-center justify-center bg-[#F5F5F5] dark:bg-[#1C1C1C] text-[#777777] dark:text-[#A0A0A0] ${className}`}
        aria-label={alt}
      >
        <span className="font-editorial text-sm italic px-4 text-center">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={currentSrc}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      className={className}
      onError={() => {
        if (currentSrc !== fallbackSrc) {
          setCurrentSrc(fallbackSrc);
        } else {
          setFailedAll(true);
        }
      }}
    />
  );
}
