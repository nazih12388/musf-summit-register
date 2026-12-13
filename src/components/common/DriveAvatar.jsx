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
export const DriveAvatar = ({
  src = '',
  name = '',
  alt = '',
  className = 'w-10 h-10 rounded-full bg-[#0F2A4A] text-white flex items-center justify-center text-sm font-medium overflow-hidden shrink-0',
  imgClassName = 'w-full h-full object-cover',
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

  return (
    <div className={className} style={style}>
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
