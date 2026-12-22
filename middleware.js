export const config = { matcher: "/" };

const ROOT_DOMAIN = ".factorybusinessautomation.com";

const STATIC_PREFIXES = ["/img/", "/data/", "/products/", "/divisions/", "/feeds/"];
const STATIC_FILES = new Set([
  "/styles.css",
  "/seo-pages.css",
  "/app.js",
  "/robots.txt",
  "/sitemap.xml",
  "/favicon.ico",
  "/favicon.svg",
  "/favicon-32x32.png",
  "/apple-touch-icon.png"
]);

const SUBDOMAIN_MAP = {
  "3d-print-farms": "3d-print-farms-au",
  "3d-print-farms-au": "3d-print-farms-au",
  "air-compressors": "air-compressors-au",
  "air-compressors-au": "air-compressors-au",
  "auto-detailing": "auto-detailing-au",
  "auto-detailing-au": "auto-detailing-au",
  "automated-pet-care-systems": "pet-automation-au",
  "cleanforce": "cleanforce",
  "cnc-laser-systems": "cnc-lasers-au",
  "cnc-lasers": "cnc-lasers-au",
  "cnc-lasers-au": "cnc-lasers-au",
  "commercial-aluminium-scaffolding": "scaffolding-au",
  "commercial-auto-detailing": "auto-detailing-au",
  "commercial-electric-utility-carts": "utility-carts-au",
  "commercial-floor-scrubbers": "cleanforce",
  "commercial-gate-automation": "gate-openers-au",
  "commercial-hydroponics": "hydroponics-au",
  "commercial-label-printers": "thermal-printers-au",
  "commercial-packaging-supply": "eco-packaging-au",
  "commercial-pos-hardware": "pos-hardware-au",
  "commercial-pressure-washers": "pressure-washers-au",
  "commercial-vacuum-packers": "vacuum-packers-au",
  "commercial-workstations": "standing-desks-au",
  "concrete-grinders": "concrete-grinders-au",
  "concrete-grinders-au": "concrete-grinders-au",
  "dust-extractors": "dust-extractors-au",
  "dust-extractors-au": "dust-extractors-au",
  "eco-packaging": "eco-packaging-au",
  "eco-packaging-au": "eco-packaging-au",
  "forklift-chargers": "forklift-chargers-au",
  "forklift-chargers-au": "forklift-chargers-au",
  "gate-openers": "gate-openers-au",
  "gate-openers-au": "gate-openers-au",
  "hydraulic-press": "hydraulic-press-au",
  "hydraulic-press-au": "hydraulic-press-au",
  "hydraulic-presses": "hydraulic-press-au",
  "hydroponics": "hydroponics-au",
  "hydroponics-au": "hydroponics-au",
  "industrial-dust-extractors": "dust-extractors-au",
  "industrial-moulding-supply": "silicone-molds-au",
  "industrial-process-chillers": "process-chillers-au",
  "industrial-thermal-imaging": "thermal-cameras-au",
  "laser-survey": "laser-survey-au",
  "laser-survey-au": "laser-survey-au",
  "laser-survey-equipment": "laser-survey-au",
  "pallet-racking": "pallet-racking-au",
  "pallet-racking-au": "pallet-racking-au",
  "pet-automation": "pet-automation-au",
  "pet-automation-au": "pet-automation-au",
  "pneumatic-tools": "pneumatic-tools-au",
  "pneumatic-tools-au": "pneumatic-tools-au",
  "pneumatic-trade-tools": "pneumatic-tools-au",
  "pos-hardware": "pos-hardware-au",
  "pos-hardware-au": "pos-hardware-au",
  "pressure-washers": "pressure-washers-au",
  "pressure-washers-au": "pressure-washers-au",
  "process-chillers": "process-chillers-au",
  "process-chillers-au": "process-chillers-au",
  "scaffolding": "scaffolding-au",
  "scaffolding-au": "scaffolding-au",
  "silicone-molds": "silicone-molds-au",
  "silicone-molds-au": "silicone-molds-au",
  "standing-desks": "standing-desks-au",
  "standing-desks-au": "standing-desks-au",
  "thermal-cameras": "thermal-cameras-au",
  "thermal-cameras-au": "thermal-cameras-au",
  "thermal-printers": "thermal-printers-au",
  "thermal-printers-au": "thermal-printers-au",
  "tool-cabinets": "tool-cabinets-au",
  "tool-cabinets-au": "tool-cabinets-au",
  "trailer-axles-parts": "trailer-parts-au",
  "trailer-parts": "trailer-parts-au",
  "trailer-parts-au": "trailer-parts-au",
  "ultrasonic-cleaners": "ultrasonic-cleaners-au",
  "ultrasonic-cleaners-au": "ultrasonic-cleaners-au",
  "ultrasonic-parts-cleaners": "ultrasonic-cleaners-au",
  "utility-carts": "utility-carts-au",
  "utility-carts-au": "utility-carts-au",
  "vacuum-packers": "vacuum-packers-au",
  "vacuum-packers-au": "vacuum-packers-au",
  "warehouse-pallet-racking": "pallet-racking-au",
  "workshop-tool-cabinets": "tool-cabinets-au"
};

const next = () => new Response(null, { headers: { "x-middleware-next": "1" } });

const isStaticAsset = pathname =>
  STATIC_FILES.has(pathname) ||
  STATIC_PREFIXES.some(prefix => pathname.startsWith(prefix)) ||
  /\.(?:css|js|mjs|json|png|jpe?g|webp|gif|svg|ico|xml|txt|woff2?)$/i.test(pathname);

export default function middleware(request) {
  const url = new URL(request.url);

  if (isStaticAsset(url.pathname)) {
    return next();
  }

  const host = (request.headers.get("host") || url.hostname).toLowerCase().split(":")[0];

  if (host.endsWith(ROOT_DOMAIN)) {
    const sub = host.slice(0, -ROOT_DOMAIN.length);
    const slug = Object.prototype.hasOwnProperty.call(SUBDOMAIN_MAP, sub)
      ? SUBDOMAIN_MAP[sub]
      : undefined;

    if (slug) {
      return new Response(null, {
        headers: {
          "x-middleware-rewrite": new URL(
            "/divisions/" + slug,
            url.origin
          ).toString(),
        },
      });
    }
  }

  return next();
}
