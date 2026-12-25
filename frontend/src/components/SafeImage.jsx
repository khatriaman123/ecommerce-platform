import { useState } from 'react';

function SafeImage({ src, alt, className = '', priority = false }) {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div
        className={`safe-image-fallback ${className}`}
        role="img"
        aria-label={alt ? `${alt} image unavailable` : 'Decorative image unavailable'}
      >
        <span>Image unavailable</span>
      </div>
    );
  }

  return (
    <img
      className={className}
      src={src}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => setHasError(true)}
    />
  );
}

export default SafeImage;
