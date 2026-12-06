type City = [name: string, lat: number, lng: number, aliases?: string[]];

const CITIES: City[] = [
  ["New Delhi", 28.6139, 77.209, ["delhi"]],
  ["Mumbai", 19.076, 72.8777, ["bombay"]],
  ["Bengaluru", 12.9716, 77.5946, ["bangalore"]],
  ["Kolkata", 22.5726, 88.3639, ["calcutta"]],
  ["Chennai", 13.0827, 80.2707, ["madras"]],
  ["Hyderabad", 17.385, 78.4867],
  ["Pune", 18.5204, 73.8567],
  ["Ahmedabad", 23.0225, 72.5714],
  ["Imphal", 24.817, 93.9368],
  ["Guwahati", 26.1445, 91.7362],
  ["Shillong", 25.5788, 91.8933],
  ["Kohima", 25.6751, 94.1086],
  ["Kathmandu", 27.7172, 85.324],
  ["Dhaka", 23.8103, 90.4125],
  ["Colombo", 6.9271, 79.8612],
  ["Karachi", 24.8607, 67.0011],
  ["London", 51.5074, -0.1278],
  ["Manchester", 53.4808, -2.2426],
  ["Dublin", 53.3498, -6.2603],
  ["Paris", 48.8566, 2.3522],
  ["Berlin", 52.52, 13.405],
  ["Amsterdam", 52.3676, 4.9041],
  ["Madrid", 40.4168, -3.7038],
  ["Rome", 41.9028, 12.4964],
  ["Zurich", 47.3769, 8.5417],
  ["Stockholm", 59.3293, 18.0686],
  ["Istanbul", 41.0082, 28.9784],
  ["Dubai", 25.2048, 55.2708],
  ["Doha", 25.2854, 51.531],
  ["Cairo", 30.0444, 31.2357],
  ["Nairobi", -1.2921, 36.8219],
  ["Lagos", 6.5244, 3.3792],
  ["Johannesburg", -26.2041, 28.0473],
  ["Singapore", 1.3521, 103.8198],
  ["Kuala Lumpur", 3.139, 101.6869],
  ["Bangkok", 13.7563, 100.5018],
  ["Hong Kong", 22.3193, 114.1694, ["hk"]],
  ["Shanghai", 31.2304, 121.4737],
  ["Beijing", 39.9042, 116.4074],
  ["Seoul", 37.5665, 126.978],
  ["Tokyo", 35.6762, 139.6503],
  ["Sydney", -33.8688, 151.2093],
  ["Melbourne", -37.8136, 144.9631],
  ["Auckland", -36.8485, 174.7633],
  ["New York", 40.7128, -74.006, ["nyc", "new york city"]],
  ["Boston", 42.3601, -71.0589],
  ["Washington DC", 38.9072, -77.0369, ["washington", "dc"]],
  ["Chicago", 41.8781, -87.6298],
  ["Toronto", 43.6532, -79.3832],
  ["San Francisco", 37.7749, -122.4194, ["sf"]],
  ["Los Angeles", 34.0522, -118.2437, ["la"]],
  ["Seattle", 47.6062, -122.3321],
  ["Vancouver", 49.2827, -123.1207],
  ["Mexico City", 19.4326, -99.1332],
  ["São Paulo", -23.5505, -46.6333, ["sao paulo"]],
];

export const CITY_NAMES = CITIES.map((c) => c[0]);

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

export function findCity(query: string): City | null {
  const q = norm(query);
  if (!q) return null;
  return (
    CITIES.find(
      (c) => norm(c[0]) === q || c[3]?.some((alias) => norm(alias) === q),
    ) ?? null
  );
}

export function haversineKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Great-circle distance between two known cities, rounded to the nearest 10 km. */
export function distanceBetween(cityA: string, cityB: string): number | null {
  const a = findCity(cityA);
  const b = findCity(cityB);
  if (!a || !b) return null;
  const km = haversineKm({ lat: a[1], lng: a[2] }, { lat: b[1], lng: b[2] });
  return Math.round(km / 10) * 10;
}
