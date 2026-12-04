export type HeroSlide = {
  id: string;
  desktopImage: string;
  mobileImage: string;
  mediaType?: "image" | "video";
  alt: string;
  categoryUrl: string;
  title?: { en: string; bn?: string };
  subtitle?: { en: string; bn?: string };
  buttonText?: { en?: string; bn?: string };
};

export const HERO_AUTOPLAY_MS = 10_000;
export const HERO_TRANSITION_MS = 1_400;
export const HERO_SWIPE_THRESHOLD = 45;