"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";

type Props = {
  files: File[];
  onCancel: () => void;
  onComplete: (files: File[]) => void;
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function ImageCropStep({
  file,
  position,
  total,
  onCancel,
  onComplete,
}: {
  file: File;
  position: number;
  total: number;
  onCancel: () => void;
  onComplete: (file: File) => void;
}) {
  const [bitmap, setBitmap] = useState<ImageBitmap | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [error, setError] = useState("");
  const [processing, setProcessing] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const cropSize = bitmap ? Math.min(bitmap.width, bitmap.height) / zoom : 0;
  const maxX = bitmap ? Math.max(0, bitmap.width - cropSize) : 0;
  const maxY = bitmap ? Math.max(0, bitmap.height - cropSize) : 0;

  useEffect(() => {
    let active = true;
    let loadedBitmap: ImageBitmap | null = null;
    createImageBitmap(file).then((result) => {
      loadedBitmap = result;
      if (!active) {
        result.close();
        return;
      }
      const side = Math.min(result.width, result.height);
      setBitmap(result);
      setCrop({ x: (result.width - side) / 2, y: (result.height - side) / 2 });
      setZoom(1);
      setError("");
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : "Could not open this image for cropping.");
    });
    return () => {
      active = false;
      loadedBitmap?.close();
    };
  }, [file]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context || !bitmap || !cropSize) return;
    canvas.width = 480;
    canvas.height = 480;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, crop.x, crop.y, cropSize, cropSize, 0, 0, canvas.width, canvas.height);
  }, [bitmap, crop.x, crop.y, cropSize]);

  function setZoomLevel(nextZoom: number) {
    if (!bitmap) return;
    const nextCropSize = Math.min(bitmap.width, bitmap.height) / nextZoom;
    setCrop((current) => ({
      x: clamp(current.x + cropSize / 2 - nextCropSize / 2, 0, bitmap.width - nextCropSize),
      y: clamp(current.y + cropSize / 2 - nextCropSize / 2, 0, bitmap.height - nextCropSize),
    }));
    setZoom(nextZoom);
  }

  function onPointerDown(event: PointerEvent<HTMLCanvasElement>) {
    if (!bitmap) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
  }

  function onPointerMove(event: PointerEvent<HTMLCanvasElement>) {
    const drag = dragRef.current;
    const canvas = canvasRef.current;
    if (!drag || drag.pointerId !== event.pointerId || !bitmap || !canvas) return;
    const bounds = canvas.getBoundingClientRect();
    const sourceUnitsPerPixel = cropSize / bounds.width;
    const dx = (event.clientX - drag.x) * sourceUnitsPerPixel;
    const dy = (event.clientY - drag.y) * sourceUnitsPerPixel;
    setCrop((current) => ({
      x: clamp(current.x - dx, 0, maxX),
      y: clamp(current.y - dy, 0, maxY),
    }));
    dragRef.current = { ...drag, x: event.clientX, y: event.clientY };
  }

  function onPointerUp(event: PointerEvent<HTMLCanvasElement>) {
    if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null;
  }

  async function applyCrop() {
    if (!bitmap || !cropSize) return;
    setProcessing(true);
    setError("");
    try {
      const outputSize = Math.max(1, Math.min(1600, Math.floor(cropSize)));
      const canvas = document.createElement("canvas");
      canvas.width = outputSize;
      canvas.height = outputSize;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("The browser could not prepare the cropped image.");
      context.drawImage(bitmap, crop.x, crop.y, cropSize, cropSize, 0, 0, outputSize, outputSize);
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((result) => result ? resolve(result) : reject(new Error("The browser could not create the cropped image.")), "image/webp", 0.9);
      });
      const extension = blob.type === "image/webp" ? "webp" : "png";
      const name = file.name.replace(/\.[^.]+$/, "") || "product-image";
      onComplete(new File([blob], `${name}-square.${extension}`, { type: blob.type || "image/png", lastModified: file.lastModified }));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not crop this image.");
    } finally {
      setProcessing(false);
    }
  }

  return <div className="product-image-crop-backdrop" role="presentation">
    <section className="product-image-crop-dialog" role="dialog" aria-modal="true" aria-labelledby="product-image-crop-title">
      <header>
        <div>
          <p className="eyebrow">PRODUCT IMAGE</p>
          <h2 id="product-image-crop-title">Square crop · {position} of {total}</h2>
        </div>
      </header>
      <p className="subtle">Drag the image to position it. Use the zoom slider to keep the full product inside the square.</p>
      <div className="product-image-crop-preview">
        <canvas
          ref={canvasRef}
          aria-label={`Square crop preview for ${file.name}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        />
        {!bitmap && !error && <span>Preparing image…</span>}
      </div>
      <label className="product-image-crop-zoom">
        Zoom
        <input type="range" min="1" max="3" step="0.01" value={zoom} disabled={!bitmap || processing} onChange={(event) => setZoomLevel(Number(event.target.value))} />
      </label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="product-image-crop-actions">
        <button type="button" className="button-secondary" disabled={processing} onClick={onCancel}>Cancel upload</button>
        <button type="button" className="button-secondary" disabled={processing} onClick={() => onComplete(file)}>Use original</button>
        <button type="button" className="button-primary" disabled={!bitmap || processing} onClick={() => void applyCrop()}>{processing ? "Preparing…" : "Use square crop"}</button>
      </div>
    </section>
  </div>;
}

export function ProductImageCropQueue({ files, onCancel, onComplete }: Props) {
  const [index, setIndex] = useState(0);
  const [croppedFiles, setCroppedFiles] = useState<File[]>([]);
  const file = files[index];
  if (!file) return null;

  function completeCurrent(croppedFile: File) {
    const nextFiles = [...croppedFiles, croppedFile];
    if (index + 1 >= files.length) {
      onComplete(nextFiles);
      return;
    }
    setCroppedFiles(nextFiles);
    setIndex((current) => current + 1);
  }

  return <ImageCropStep
    key={`${index}-${file.name}-${file.lastModified}`}
    file={file}
    position={index + 1}
    total={files.length}
    onCancel={onCancel}
    onComplete={completeCurrent}
  />;
}
