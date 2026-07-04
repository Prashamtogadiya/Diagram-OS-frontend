/**
 * Tiny image loader hook for Konva image elements.
 */
import { useEffect, useState } from 'react';

export const useImage = (src: string | undefined): HTMLImageElement | null => {
  const [image, setImage] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!src) return;
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.src = src;
    img.onload = () => setImage(img);
    return () => setImage(null);
  }, [src]);

  return image;
};
