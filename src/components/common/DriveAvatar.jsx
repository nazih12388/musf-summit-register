import React, { useState, useEffect } from 'react';
import {
  resolveDriveImageUrl,
  getDriveImageFallbackUrl
} from '../../services/driveUploadService';

/**
 * Shared resilient avatar component that stores Drive URLs untouched in state/Firestore
 * while rendering https://drive.google.com/thumbnail?id=<ID>&sz=w400 -> fallback
 * https://lh3.googleusercontent.com/d/<ID>=w400 -> initial letter circle.
 */
const SIZE_CLASSES = {
  xs: 'w-7 h-7 text-xs',
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-14 h-14 text-base',
  '76': 'w-[76px] h-[76px] text-xl'
};

export const DriveAvatar = ({
  src = '',
  name = '',
  alt = '',
  size = null,
  className = '',
  imgClassName = 'w-full h-full object-cover object-top',
  style = undefined,
  fallbackNode = null,
  onStatusChange = null
}) => {
  const primarySrc = resolveDriveImageUrl(src);
  const fallbackSrc = getDriveImageFallbackUrl(src);
  const [activeSrc, setActiveSrc] = useState(primarySrc);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setActiveSrc(primarySrc);
    setFailed(false);
    if (!primarySrc) {
      onStatusChange?.('empty');
    } else {
      onStatusChange?.('loading');
    }
  }, [primarySrc, onStatusChange]);

  const initial = (String(name || alt || '?').trim().charAt(0) || '?').toUpperCase();
  const sizeCls = size && SIZE_CLASSES[String(size)] ? SIZE_CLASSES[String(size)] : '';
  const hasExplicitDims = /\bw-/.test(className) && /\bh-/.test(className);
  const resolvedDims = sizeCls || (hasExplicitDims ? '' : 'w-10 h-10 text-sm');
  const baseClass = `rounded-full bg-[#0F2A4A] text-white flex items-center justify-center font-medium overflow-hidden shrink-0 ${resolvedDims} ${className}`.trim();

  return (
    <div className={baseClass} style={style}>
      {activeSrc && !failed ? (
        <img
          src={activeSrc}
          alt={alt || name || 'Photo'}
          referrerPolicy="no-referrer"
          className={imgClassName}
          onLoad={() => onStatusChange?.('loaded')}
          onError={() => {
            if (fallbackSrc && activeSrc !== fallbackSrc) {
              setActiveSrc(fallbackSrc);
            } else {
              setFailed(true);
              onStatusChange?.('error');
            }
          }}
        />
      ) : (
        fallbackNode || <span>{initial}</span>
      )}
    </div>
  );
};

export default DriveAvatar;
