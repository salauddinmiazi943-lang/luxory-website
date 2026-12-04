"use client";

import type { ImageOptimizationSettings } from "@/lib/image-optimization";

export function ImageUploadSettings({
  idPrefix,
  value,
  onChange,
  disabled = false,
}: {
  idPrefix: string;
  value: ImageOptimizationSettings;
  onChange: (value: ImageOptimizationSettings) => void;
  disabled?: boolean;
}) {
  const update = (key: keyof ImageOptimizationSettings, next: string) =>
    onChange({ ...value, [key]: next });

  return <fieldset className="image-upload-settings">
    <legend>Optional image resize / compression</legend>
    <p>Set a maximum width/height in pixels and/or a target file size in KB. Leave blank to upload the original. JPG, PNG, and WebP are optimized; other formats and videos stay unchanged. Upload is never blocked if the target cannot be met.</p>
    <div className="image-upload-settings-grid">
      <label htmlFor={`${idPrefix}-width`}>Max width (px)
        <input id={`${idPrefix}-width`} type="text" inputMode="numeric" value={value.maxWidth} disabled={disabled} onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} onChange={(event) => update("maxWidth", event.target.value)} />
      </label>
      <label htmlFor={`${idPrefix}-height`}>Max height (px)
        <input id={`${idPrefix}-height`} type="text" inputMode="numeric" value={value.maxHeight} disabled={disabled} onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} onChange={(event) => update("maxHeight", event.target.value)} />
      </label>
      <label htmlFor={`${idPrefix}-target`}>Target size (KB)
        <input id={`${idPrefix}-target`} type="text" inputMode="decimal" value={value.targetKilobytes} disabled={disabled} onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} onChange={(event) => update("targetKilobytes", event.target.value)} />
      </label>
    </div>
  </fieldset>;
}
