import { createHash } from "node:crypto";

type AddressForGeocoding = {
  address: string;
  area?: string;
  union?: string;
  upazila?: string;
  district?: string;
  division?: string;
};

type GeocodedLocation = { latitude: number; longitude: number };

const locationCache = new Map<string, GeocodedLocation>();
let geocodeQueue: Promise<void> = Promise.resolve();
let lastGeocodeStartedAt = 0;

function wait(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export async function geocodeDeliveryAddress(address: AddressForGeocoding): Promise<GeocodedLocation | null> {
  const query = [address.address, address.area, address.union, address.upazila, address.district, address.division, "Bangladesh"]
    .filter((part): part is string => Boolean(part?.trim()))
    .join(", ");
  const cacheKey = createHash("sha256").update(query.toLowerCase()).digest("hex");
  const cached = locationCache.get(cacheKey);
  if (cached) return cached;

  const request = geocodeQueue.then(async () => {
    const delay = Math.max(0, 1000 - (Date.now() - lastGeocodeStartedAt));
    if (delay) await wait(delay);
    lastGeocodeStartedAt = Date.now();

    const url = new URL("https://nominatim.openstreetmap.org/search");
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("limit", "1");
    url.searchParams.set("countrycodes", "bd");
    url.searchParams.set("q", query);
    const response = await fetch(url, {
      headers: { "User-Agent": "LuxoraGlobalTrade/1.0", "Accept-Language": "en" },
      signal: AbortSignal.timeout(4000),
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`Nominatim returned HTTP ${response.status}`);
    const result: unknown = await response.json();
    if (!Array.isArray(result) || !result.length || typeof result[0] !== "object" || result[0] === null) return null;

    const latitude = Number("lat" in result[0] ? result[0].lat : Number.NaN);
    const longitude = Number("lon" in result[0] ? result[0].lon : Number.NaN);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      throw new Error("Nominatim returned invalid coordinates");
    }
    return { latitude, longitude };
  });
  geocodeQueue = request.then(() => undefined, () => undefined);

  try {
    const location = await request;
    if (location) {
      if (locationCache.size >= 500) {
        const oldestKey = locationCache.keys().next().value;
        if (oldestKey) locationCache.delete(oldestKey);
      }
      locationCache.set(cacheKey, location);
    }
    return location;
  } catch (error) {
    console.warn("Could not geocode a delivery address; checkout will continue without address coordinates.", error);
    return null;
  }
}
