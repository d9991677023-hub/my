export const PHOTO_MAX_SIDE = 1600;
export const PHOTO_JPEG_QUALITY = 0.8;
export const THUMBNAIL_MAX_SIDE = 300;
export const THUMBNAIL_JPEG_QUALITY = 0.7;

export interface ImageDimensions {
  width: number;
  height: number;
}

export interface CompressedImageResult {
  blob: Blob;
  thumbnailBlob: Blob;
  mimeType: 'image/jpeg';
  size: number;
  width: number;
  height: number;
}

export function calculateTargetDimensions(
  width: number,
  height: number,
  maxSide: number,
): ImageDimensions {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    !Number.isFinite(maxSide) ||
    width <= 0 ||
    height <= 0 ||
    maxSide <= 0
  ) {
    throw new Error('Некорректные размеры изображения');
  }

  const longestSide = Math.max(width, height);
  if (longestSide <= maxSide) {
    return {
      width: Math.round(width),
      height: Math.round(height),
    };
  }

  const scale = maxSide / longestSide;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

async function renderCanvasToJpeg(
  source: CanvasImageSource,
  width: number,
  height: number,
  quality: number,
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  try {
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Не удалось инициализировать 2D-контекст canvas');
    }

    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, width, height);
    context.drawImage(source, 0, 0, width, height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) {
            resolve(result);
          } else {
            reject(new Error('Не удалось сжать изображение в JPEG'));
          }
        },
        'image/jpeg',
        quality,
      );
    });

    return blob;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

async function loadImageElement(file: Blob): Promise<HTMLImageElement> {
  const objectUrl = URL.createObjectURL(file);

  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () =>
        reject(new Error('Не удалось прочитать выбранное изображение'));
      img.src = objectUrl;
    });

    return image;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function compressImageFile(
  file: Blob,
): Promise<CompressedImageResult> {
  const image = await loadImageElement(file);
  const sourceWidth = image.naturalWidth || image.width;
  const sourceHeight = image.naturalHeight || image.height;

  const photoDims = calculateTargetDimensions(
    sourceWidth,
    sourceHeight,
    PHOTO_MAX_SIDE,
  );
  const thumbDims = calculateTargetDimensions(
    photoDims.width,
    photoDims.height,
    THUMBNAIL_MAX_SIDE,
  );

  const blob = await renderCanvasToJpeg(
    image,
    photoDims.width,
    photoDims.height,
    PHOTO_JPEG_QUALITY,
  );

  const thumbnailBlob = await renderCanvasToJpeg(
    image,
    thumbDims.width,
    thumbDims.height,
    THUMBNAIL_JPEG_QUALITY,
  );

  return {
    blob,
    thumbnailBlob,
    mimeType: 'image/jpeg',
    size: blob.size,
    width: photoDims.width,
    height: photoDims.height,
  };
}
