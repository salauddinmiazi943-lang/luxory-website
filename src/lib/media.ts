export function isVideoMediaUrl(value: string) {
  try {
    const pathname = new URL(value).pathname;
    return /\/video\/upload\//i.test(pathname) || /\.(mp4|webm)$/i.test(pathname);
  } catch {
    return false;
  }
}
