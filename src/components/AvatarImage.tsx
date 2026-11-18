/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Resilient Avatar Image Component with Automatic /api/avatars Proxy Fallback & Clean Initials Fallback
 */

import React, { useState, useEffect } from 'react';
import { resolveAvatarFallbackUrl } from '../utils/avatarUpload.ts';

interface AvatarImageProps {
  src?: string | null;
  alt: string;
  initials?: string;
  imgClassName?: string;
  fallbackClassName?: string;
  fallbackIcon?: React.ReactNode;
  onStatusChange?: (failed: boolean) => void;
}

export const AvatarImage: React.FC<AvatarImageProps> = ({
  src,
  alt,
  initials,
  imgClassName = 'w-full h-full object-cover bg-white',
  fallbackClassName = 'w-full h-full flex items-center justify-center font-bold text-white',
  fallbackIcon,
  onStatusChange
}) => {
  const [activeSrc, setActiveSrc] = useState<string>(src ? src.trim() : '');
  const [exhausted, setExhausted] = useState<boolean>(!src || !src.trim());

  useEffect(() => {
    const clean = (src || '').trim();
    setActiveSrc(clean);
    setExhausted(!clean);
    onStatusChange?.(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);

  const handleError = () => {
    const proxyUrl = resolveAvatarFallbackUrl(activeSrc);
    if (proxyUrl && proxyUrl !== activeSrc) {
      setActiveSrc(proxyUrl);
      return;
    }
    setExhausted(true);
    onStatusChange?.(true);
  };

  if (exhausted || !activeSrc) {
    return (
      <span className={fallbackClassName}>
        {fallbackIcon || initials || alt.slice(0, 2) || 'U'}
      </span>
    );
  }

  return (
    <img
      src={activeSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={handleError}
      className={imgClassName}
    />
  );
};
