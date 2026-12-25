export type ImageOptimizationSettings = {
  maxWidth: string;
  maxHeight: string;
  targetKilobytes: string;
};

export type ImageOptimizationResult = {
  file: File;
  message: string;
};

export const DEFAULT_IMAGE_OPTIMIZATION_SETTINGS: ImageOptimizationSettings = {
  maxWidth: "",
  maxHeight: "",
  targetKilobytes: "",
};

export const DEFAULT_PRODUCT_IMAGE_OPTIMIZATION_SETTINGS: ImageOptimizationSettings = {
  maxWidth: "1200",
  maxHeight: "",
  targetKilobytes: "",
};

export const DEFAULT_MEDIA_IMAGE_OPTIMIZATION_SETTINGS: ImageOptimizationSettings = {
  maxWidth: "1600",
  maxHeight: "1600",
  targetKilobytes: "500",
};

function readPositiveNumber(value: string) {
  if (!value.trim()) return { value: undefined, error: false };
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return { value: undefined, error: true };
  return { value: parsed, error: false };
}

function canvasBlob(canvas: HTMLCanvasElement, quality: number) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("The browser could not create an optimized image."));
    }, "image/webp", quality);
  });
}

export function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export async function optimizeImage(
  file: File,
  settings: ImageOptimizationSettings,
  outputQuality = 0.86,
): Promise<ImageOptimizationResult> {
  const widthSetting = readPositiveNumber(settings.maxWidth);
  const heightSetting = readPositiveNumber(settings.maxHeight);
  const targetSetting = readPositiveNumber(settings.targetKilobytes);
  if (widthSetting.error || heightSetting.error || targetSetting.error) {
    return { file, message: "Invalid size setting; the original file will be uploaded." };
  }

  const maxWidth = widthSetting.value;
  const maxHeight = heightSetting.value;
  const targetBytes = targetSetting.value ? targetSetting.value * 1024 : undefined;
  if (!maxWidth && !maxHeight && !targetBytes) {
    return { file, message: "No resize or compression settings entered; the original file will be uploaded." };
  }

  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    return { file, message: "This format is not optimized; the original file will be uploaded." };
  }
  if (typeof createImageBitmap !== "function") {
    return { file, message: "Image optimization is unavailable in this browser; the original file will be uploaded." };
  }

  const bitmap = await createImageBitmap(file);
  try {
    if (!bitmap.width || !bitmap.height) {
      return { file, message: "The image could not be resized; the original file will be uploaded." };
    }

    const scale = Math.min(
      1,
      maxWidth ? maxWidth / bitmap.width : 1,
      maxHeight ? maxHeight / bitmap.height : 1,
    );
    let outputWidth = Math.max(1, Math.round(bitmap.width * scale));
    let outputHeight = Math.max(1, Math.round(bitmap.height * scale));
    const dimensionsChanged = outputWidth !== bitmap.width || outputHeight !== bitmap.height;

    if (!dimensionsChanged && targetBytes && file.size <= targetBytes) {
      return { file, message: "The original file is already within the target size." };
    }

    const canvas = document.createElement("canvas");
    let quality = outputQuality;
    let blob: Blob | null = null;
    for (let attempt = 0; attempt < 28; attempt++) {
      canvas.width = outputWidth;
      canvas.height = outputHeight;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("The browser could not prepare the image for optimization.");
      context.drawImage(bitmap, 0, 0, outputWidth, outputHeight);
      blob = await canvasBlob(canvas, quality);

      if (!targetBytes || blob.size <= targetBytes || Math.max(outputWidth, outputHeight) <= 64) break;
      if (quality > 0.46) {
        quality = Math.max(0.46, quality - 0.1);
      } else {
        const nextWidth = Math.max(1, Math.round(outputWidth * 0.85));
        const nextHeight = Math.max(1, Math.round(outputHeight * 0.85));
        if (nextWidth === outputWidth && nextHeight === outputHeight) break;
        outputWidth = nextWidth;
        outputHeight = nextHeight;
        quality = 0.76;
      }
    }

    if (!blob) throw new Error("The browser could not create an optimized image.");
    const targetReached = !targetBytes || blob.size <= targetBytes;
    if (blob.size >= file.size && targetBytes && !targetReached) {
      return { file, message: "The target could not be reached without making the file larger; the original will be uploaded." };
    }
    if (blob.size >= file.size && !targetBytes && !dimensionsChanged) {
      return { file, message: "The optimized copy was not smaller; the original file will be uploaded." };
    }

    const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
    const optimizedFile = new File([blob], `${baseName}.webp`, {
      type: "image/webp",
      lastModified: file.lastModified,
    });
    return {
      file: optimizedFile,
      message: targetReached ? "Optimization applied." : "Target size could not be reached; the best smaller result will be uploaded.",
    };
  } finally {
    bitmap.close();
  }
}
