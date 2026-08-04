import React, { useState } from 'react';
import { cn } from '../../lib/utils';
import { SkeletonBase } from './skeletons';
import { ImageOff } from 'lucide-react';

interface LazyImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src?: string;
  alt: string;
  fallbackText?: string;
  className?: string;
  containerClassName?: string;
}

export function LazyImage({
  src,
  alt,
  fallbackText,
  className,
  containerClassName,
  ...props
}: LazyImageProps) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);

  if (!src || hasError) {
    return (
      <div
        className={cn(
          'flex flex-col items-center justify-center bg-slate-100 text-slate-400 p-4 rounded-xl text-xs font-medium border border-slate-200/60',
          containerClassName || className
        )}
      >
        <ImageOff className="w-5 h-5 mb-1 text-slate-400" />
        <span>{fallbackText || alt || 'Image unavailable'}</span>
      </div>
    );
  }

  return (
    <div className={cn('relative overflow-hidden inline-block', containerClassName)}>
      {!isLoaded && (
        <SkeletonBase className={cn('absolute inset-0 w-full h-full rounded-inherit', className)} />
      )}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onLoad={() => setIsLoaded(true)}
        onError={() => setHasError(true)}
        className={cn(
          'transition-opacity duration-300 ease-in-out',
          isLoaded ? 'opacity-100' : 'opacity-0',
          className
        )}
        {...props}
      />
    </div>
  );
}
