const CLOUDINARY_HOST = "res.cloudinary.com";
const IMAGE_UPLOAD_PATH = "/image/upload/";

export function productImageUrl(source: string, width = 1200) {
  let imageUrl: URL;
  try {
    imageUrl = new URL(source);
  } catch {
    return source;
  }

  if (imageUrl.protocol !== "https:" || imageUrl.hostname !== CLOUDINARY_HOST) return source;
  const uploadIndex = imageUrl.pathname.indexOf(IMAGE_UPLOAD_PATH);
  if (uploadIndex < 0) return source;

  const requestedWidth = Number.isFinite(width) ? Math.round(width) : 1200;
  const safeWidth = Math.min(1200, Math.max(1, requestedWidth));
  const transform = `f_webp,q_80,w_${safeWidth},c_limit/`;
  const insertAt = uploadIndex + IMAGE_UPLOAD_PATH.length;
  imageUrl.pathname = `${imageUrl.pathname.slice(0, insertAt)}${transform}${imageUrl.pathname.slice(insertAt)}`;
  return imageUrl.toString();
}
