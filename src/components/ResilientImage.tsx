import { useState } from 'react';

interface ResilientImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export function ResilientImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackTitle,
}: ResilientImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#F2ECE3] via-[#EAE0D5] to-[#E2D4C5] text-[#6B584E] p-6 text-center"
      >
        <img
          src="/assets/aistudio/Ray_Empire_Beauty_Salon_Logo_fe196b1b.png"
          alt=""
          className="h-12 w-auto object-contain mb-2 opacity-85"
        />
        <span className="font-serif-display text-lg text-[#2C201B] tracking-wide">
          {fallbackTitle || 'Ray Empire'}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
