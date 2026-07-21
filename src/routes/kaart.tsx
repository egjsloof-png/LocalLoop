import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { z } from "zod";
import { AuthNavButton } from "@/components/auth-nav-button";
import { MobileNav } from "@/components/mobile-nav";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import {
  MapContainer,
  TileLayer,
  Marker,
  Circle,
  useMap,
  useMapEvents,
} from "react-leaflet";
import Supercluster from "supercluster";
import type { PointFeature } from "supercluster";
import {
  getListingsInBbox,
  getListingPreview,
  getCategories,
  type MapPin,
  type ListingPreview,
  type Category,
} from "@/lib/listings-map.functions";
import {
  IconLoop,
  IconWrench,
  IconLadder,
  IconLeaf,
  IconShield,
} from "@/components/icons";

export const searchSchema = z.object({
  t: fallback(z.string(), "beide").default("beide"), // type
  cat: fallback(z.string(), "").default(""), // category id
  max: fallback(z.number(), 0).default(0), // max price EUR (0 = onbeperkt)
  nb: fallback(z.number(), 0).default(0), // 1 = hide bieden
  r: fallback(z.number(), 0).default(0), // radius km (0 = ∞)
  clat: fallback(z.number(), 0).default(0),
  clng: fallback(z.number(), 0).default(0),
  clabel: fallback(z.string(), "").default(""),
  style: fallback(z.string(), "licht").default("licht"),
});

export const Route = createFileRoute("/kaart")({
  ssr: false,
  validateSearch: zodValidator(searchSchema),
  component: KaartPage,
  head: () => ({
    meta: [
      { title: "Kaart · LocalLoop" },
      {
        name: "description",
        content:
          "Ontdek klusjes en verhuur in de buurt op een privacy-vriendelijke kaart. Filter op afstand, categorie en prijs.",
      },
      { property: "og:title", content: "Kaart · LocalLoop" },
      {
        property: "og:description",
        content:
          "Bekijk klusjes en verhuur bij jou om de hoek op de buurt-kaart.",
      },
    ],
  }),
  errorComponent: ({ error }) => (
    <div className="mx-auto max-w-2xl p-10 text-center">
      <h1 className="font-serif text-3xl">Er ging iets mis</h1>
      <p className="mt-2 text-muted-foreground">{error.message}</p>
    </div>
  ),
  notFoundComponent: () => (
    <div className="mx-auto max-w-2xl p-10 text-center">
      <h1 className="font-serif text-3xl">Niet gevonden</h1>
    </div>
  ),
});

type FilterType = "beide" | "klus" | "verhuur";
type Center = { lat: number; lng: number; label: string } | null;

const DEFAULT_CENTER: [number, number] = [52.1326, 5.2913];
const DEFAULT_ZOOM = 8;
const RADIUS_OPTIONS = [1, 2, 5, 10, 25] as const; // km
const PRICE_STEPS = [10, 25, 50, 100, 250, 500, 1000] as const; // €

function KaartPage() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/kaart" });

  // Hydrate center from localStorage on mount if URL has none.
  const initialCenter: Center = useMemo(() => {
    if (search.clat && search.clng) {
      return { lat: search.clat, lng: search.clng, label: search.clabel || "Gekozen locatie" };
    }
    if (typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem("localloop:center");
        if (raw) return JSON.parse(raw) as Center;
      } catch {}
    }
    return null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [type, setType] = useState<FilterType>(
    (search.t === "klus" || search.t === "verhuur" ? search.t : "beide") as FilterType,
  );
  const [categoryId, setCategoryId] = useState<string | null>(search.cat || null);
  const [maxPriceEur, setMaxPriceEur] = useState<number | null>(search.max || null);
  const [hideBieden, setHideBieden] = useState<boolean>(search.nb === 1);
  const [radiusKm, setRadiusKm] = useState<number | null>(search.r || null);
  const [center, setCenter] = useState<Center>(initialCenter);
  const [tileStyle, setTileStyle] = useState<"licht" | "donker">(
    search.style === "donker" ? "donker" : "licht",
  );
  const [panelOpen, setPanelOpen] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);

  const [pins, setPins] = useState<MapPin[]>([]);
  const [loading, setLoading] = useState(false);
  const [bounds, setBounds] = useState<L.LatLngBounds | null>(null);
  const [zoom, setZoom] = useState<number>(DEFAULT_ZOOM);
  const [dirty, setDirty] = useState(false);
  const [preview, setPreview] = useState<ListingPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    getCategories().then(setCategories).catch(() => {});
  }, []);

  // Sync filters back to URL (shareable deep-link) and persist center.
  useEffect(() => {
    navigate({
      search: {
        t: type,
        cat: categoryId ?? "",
        max: maxPriceEur ?? 0,
        nb: hideBieden ? 1 : 0,
        r: radiusKm ?? 0,
        clat: center?.lat ?? 0,
        clng: center?.lng ?? 0,
        clabel: center?.label ?? "",
        style: tileStyle,
      },
      replace: true,
    });
    if (typeof window !== "undefined") {
      try {
        if (center) {
          window.localStorage.setItem("localloop:center", JSON.stringify(center));
        }
      } catch {}
    }
  }, [type, categoryId, maxPriceEur, hideBieden, radiusKm, center, tileStyle, navigate]);


  const fetchPins = useCallback(
    async (b: L.LatLngBounds) => {
      setLoading(true);
      try {
        const rows = await getListingsInBbox({
          data: {
            minLng: b.getWest(),
            minLat: b.getSouth(),
            maxLng: b.getEast(),
            maxLat: b.getNorth(),
            type,
            categoryId: categoryId ?? undefined,
            maxPriceCents:
              maxPriceEur != null ? Math.round(maxPriceEur * 100) : undefined,
            hideBieden,
          },
        });
        setPins(rows);
      } finally {
        setLoading(false);
        setDirty(false);
      }
    },
    [type, categoryId, maxPriceEur, hideBieden],
  );

  // Refetch when filters change.
  useEffect(() => {
    if (bounds) void fetchPins(bounds);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, categoryId, maxPriceEur, hideBieden]);

  // Client-side radius clip (bbox already narrows the server query).
  const visiblePins = useMemo(() => {
    if (!center || !radiusKm) return pins;
    return pins.filter(
      (p) => haversineKm(center.lat, center.lng, p.lat, p.lng) <= radiusKm,
    );
  }, [pins, center, radiusKm]);

  const openPreview = useCallback(async (id: string) => {
    setPreviewLoading(true);
    setPreview(null);
    try {
      const p = await getListingPreview({ data: { id } });
      setPreview(p);
    } finally {
      setPreviewLoading(false);
    }
  }, []);

  const activeFilterCount =
    (categoryId ? 1 : 0) +
    (maxPriceEur != null ? 1 : 0) +
    (hideBieden ? 1 : 0) +
    (radiusKm && center ? 1 : 0);

  // Frame the radius circle on the map when center/radius changes.
  useEffect(() => {
    if (!mapRef.current || !center || !radiusKm) return;
    const c = L.latLng(center.lat, center.lng);
    const b = c.toBounds(radiusKm * 2000); // meters diameter
    mapRef.current.flyToBounds(b, { padding: [40, 40], duration: 0.6 });
  }, [center, radiusKm]);

  const useMyLocation = useCallback(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCenter({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          label: "Mijn locatie",
        });
        if (radiusKm == null) setRadiusKm(5);
      },
      () => {},
      { enableHighAccuracy: false, timeout: 8000 },
    );
  }, [radiusKm]);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <KaartNav />

      <div className="relative flex-1">
        {/* Top bar: type toggle + filter button */}
        <div className="pointer-events-none absolute left-0 right-0 top-4 z-[1000] flex justify-center px-4">
          <div className="pointer-events-auto flex w-full max-w-lg items-center gap-2">
            <div className="flex flex-1 items-center gap-1 rounded-full border border-border bg-card/95 p-1 shadow-soft backdrop-blur">
              {(
                [
                  { id: "beide", label: "Alles", icon: <IconLoop size={14} /> },
                  { id: "klus", label: "Klusjes", icon: <IconWrench size={14} /> },
                  {
                    id: "verhuur",
                    label: "Verhuur",
                    icon: <IconLadder size={14} />,
                  },
                ] as const
              ).map((t) => {
                const active = type === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setType(t.id)}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-2 text-sm transition ${
                      active
                        ? "bg-primary text-primary-foreground shadow-soft"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                    aria-pressed={active}
                  >
                    {t.icon}
                    <span className="hidden sm:inline">{t.label}</span>
                  </button>
                );
              })}
            </div>
            <button
              onClick={() => setPanelOpen((v) => !v)}
              className={`relative inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm shadow-soft backdrop-blur transition ${
                panelOpen
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card/95 text-foreground hover:border-primary/50"
              }`}
              aria-expanded={panelOpen}
            >
              <IconFilter size={14} />
              <span className="hidden sm:inline">Filters</span>
              {activeFilterCount > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-background/90 px-1.5 text-[11px] font-semibold text-primary">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Style toggle + loading pill */}
        <div className="pointer-events-none absolute right-4 top-20 z-[1000] flex flex-col items-end gap-2">
          <button
            onClick={() => setTileStyle((s) => (s === "licht" ? "donker" : "licht"))}
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-border bg-card/95 px-3 py-1.5 text-xs text-foreground shadow-soft backdrop-blur transition hover:border-primary/50"
            aria-label={`Kaartstijl: ${tileStyle === "licht" ? "licht" : "donker"}`}
            title="Kaartstijl wisselen"
          >
            {tileStyle === "licht" ? <IconMoon size={12} /> : <IconSun size={12} />}
            {tileStyle === "licht" ? "Donker" : "Licht"}
          </button>
          {loading && (
            <div className="rounded-full bg-card/95 px-3 py-1.5 text-xs text-muted-foreground shadow-soft backdrop-blur">
              Aanbod laden…
            </div>
          )}
        </div>


        {/* Filter panel */}
        {panelOpen && (
          <FilterPanel
            categories={categories}
            categoryId={categoryId}
            setCategoryId={setCategoryId}
            maxPriceEur={maxPriceEur}
            setMaxPriceEur={setMaxPriceEur}
            hideBieden={hideBieden}
            setHideBieden={setHideBieden}
            radiusKm={radiusKm}
            setRadiusKm={setRadiusKm}
            center={center}
            setCenter={setCenter}
            onUseMyLocation={useMyLocation}
            onReset={() => {
              setCategoryId(null);
              setMaxPriceEur(null);
              setHideBieden(false);
              setRadiusKm(null);
              setCenter(null);
            }}
            onClose={() => setPanelOpen(false)}
          />
        )}

        {/* "Zoek in dit gebied" */}
        {dirty && !loading && bounds && (
          <button
            onClick={() => void fetchPins(bounds)}
            className="absolute bottom-6 left-1/2 z-[1000] -translate-x-1/2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground shadow-soft transition hover:opacity-90"
          >
            Zoek in dit gebied
          </button>
        )}

        <MapContainer
          center={DEFAULT_CENTER}
          zoom={DEFAULT_ZOOM}
          zoomControl={false}
          scrollWheelZoom
          className="h-[calc(100vh-64px)] w-full"
          style={{ background: "hsl(var(--muted, 40 40% 96%))" }}
        >
          <TileLayer
            key={tileStyle}
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · &copy; <a href="https://carto.com/attributions">CARTO</a>'
            url={
              tileStyle === "donker"
                ? "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
                : "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
            }
          />
          <ZoomControlBottomRight />
          <MapRefCapture mapRef={mapRef} />
          <MapController
            onReady={(b, z) => {
              setBounds(b);
              setZoom(z);
              void fetchPins(b);
            }}
            onMove={(b, z) => {
              setBounds(b);
              setZoom(z);
              setDirty(true);
            }}
          />
          {center && radiusKm && (
            <>
              <Circle
                center={[center.lat, center.lng]}
                radius={radiusKm * 1000}
                pathOptions={{
                  color: "hsl(15 65% 52%)",
                  weight: 1.5,
                  fillColor: "hsl(15 65% 52%)",
                  fillOpacity: 0.06,
                }}
              />
              <Marker
                position={[center.lat, center.lng]}
                icon={centerIcon}
                interactive={false}
              />
            </>
          )}
          <ClusteredMarkers
            pins={visiblePins}
            bounds={bounds}
            zoom={zoom}
            onSelect={openPreview}
          />
        </MapContainer>
      </div>

      <PreviewSheet
        preview={preview}
        loading={previewLoading}
        onClose={() => setPreview(null)}
      />
    </div>
  );
}

/* --------------------------------- Map bits ------------------------------- */

function MapRefCapture({ mapRef }: { mapRef: React.MutableRefObject<L.Map | null> }) {
  const map = useMap();
  useEffect(() => {
    mapRef.current = map;
  }, [map, mapRef]);
  return null;
}

function ZoomControlBottomRight() {
  const map = useMap();
  useEffect(() => {
    const control = L.control.zoom({ position: "bottomright" });
    control.addTo(map);
    return () => {
      control.remove();
    };
  }, [map]);
  return null;
}

function MapController({
  onReady,
  onMove,
}: {
  onReady: (b: L.LatLngBounds, z: number) => void;
  onMove: (b: L.LatLngBounds, z: number) => void;
}) {
  const map = useMap();
  const readyRef = useRef(false);

  useEffect(() => {
    if (readyRef.current) return;
    readyRef.current = true;
    onReady(map.getBounds(), map.getZoom());
  }, [map, onReady]);

  useMapEvents({
    moveend: () => onMove(map.getBounds(), map.getZoom()),
    zoomend: () => onMove(map.getBounds(), map.getZoom()),
  });
  return null;
}

/* ------------------------------ Filter panel ------------------------------ */

function FilterPanel({
  categories,
  categoryId,
  setCategoryId,
  maxPriceEur,
  setMaxPriceEur,
  hideBieden,
  setHideBieden,
  radiusKm,
  setRadiusKm,
  center,
  setCenter,
  onUseMyLocation,
  onReset,
  onClose,
}: {
  categories: Category[];
  categoryId: string | null;
  setCategoryId: (v: string | null) => void;
  maxPriceEur: number | null;
  setMaxPriceEur: (v: number | null) => void;
  hideBieden: boolean;
  setHideBieden: (v: boolean) => void;
  radiusKm: number | null;
  setRadiusKm: (v: number | null) => void;
  center: Center;
  setCenter: (v: Center) => void;
  onUseMyLocation: () => void;
  onReset: () => void;
  onClose: () => void;
}) {
  const [postcode, setPostcode] = useState("");
  const [geocoding, setGeocoding] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  const lookupPostcode = useCallback(async () => {
    const pc = postcode.trim().replace(/\s+/g, "").toUpperCase();
    if (!/^[0-9]{4}[A-Z]{2}$/.test(pc)) {
      setGeoError("Voer een geldige postcode in (bv. 2411AB)");
      return;
    }
    setGeoError(null);
    setGeocoding(true);
    try {
      // PDOK Locatieserver — free, no API key, Dutch coverage.
      const res = await fetch(
        `https://api.pdok.nl/bzk/locatieserver/search/v3_1/free?fq=type:postcode&rows=1&q=${encodeURIComponent(pc)}`,
      );
      const json = (await res.json()) as {
        response?: { docs?: Array<{ centroide_ll?: string; woonplaatsnaam?: string }> };
      };
      const doc = json.response?.docs?.[0];
      if (!doc?.centroide_ll) {
        setGeoError("Postcode niet gevonden");
        return;
      }
      // Format: "POINT(5.1234 52.1234)"
      const m = doc.centroide_ll.match(/POINT\(([-\d.]+)\s+([-\d.]+)\)/);
      if (!m) {
        setGeoError("Kon locatie niet lezen");
        return;
      }
      const lng = parseFloat(m[1]);
      const lat = parseFloat(m[2]);
      setCenter({
        lat,
        lng,
        label: `${pc}${doc.woonplaatsnaam ? " · " + doc.woonplaatsnaam : ""}`,
      });
      if (radiusKm == null) setRadiusKm(5);
    } catch {
      setGeoError("Kon postcode niet opzoeken");
    } finally {
      setGeocoding(false);
    }
  }, [postcode, radiusKm, setCenter, setRadiusKm]);

  return (
    <div className="pointer-events-auto absolute left-1/2 top-20 z-[1200] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2">
      <div className="max-h-[calc(100vh-8rem)] overflow-y-auto rounded-3xl border border-border bg-card/98 p-5 shadow-2xl backdrop-blur">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-lg">Filters</h2>
          <div className="flex items-center gap-2">
            <button
              onClick={onReset}
              className="text-xs text-muted-foreground underline-offset-2 hover:underline"
            >
              Reset
            </button>
            <button
              onClick={onClose}
              aria-label="Sluiten"
              className="rounded-full p-1.5 text-muted-foreground hover:bg-muted"
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </button>
          </div>
        </div>

        {/* Radius */}
        <section className="mt-5">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium">Afstand</label>
            {center && (
              <button
                onClick={() => setCenter(null)}
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                Middelpunt wissen
              </button>
            )}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {center ? `Rond ${center.label}` : "Kies eerst een middelpunt"}
          </p>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              onClick={onUseMyLocation}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5 text-xs hover:border-primary/50"
            >
              <IconTarget size={12} />
              Mijn locatie
            </button>
            <div className="flex flex-1 items-center gap-1 rounded-full border border-border bg-background px-1">
              <input
                value={postcode}
                onChange={(e) => setPostcode(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void lookupPostcode();
                }}
                placeholder="Postcode (bv. 2411AB)"
                inputMode="text"
                maxLength={7}
                className="flex-1 bg-transparent px-3 py-1.5 text-xs outline-none placeholder:text-muted-foreground/70"
              />
              <button
                onClick={() => void lookupPostcode()}
                disabled={geocoding}
                className="rounded-full bg-primary px-3 py-1 text-xs text-primary-foreground hover:opacity-90 disabled:opacity-50"
              >
                {geocoding ? "…" : "Zoek"}
              </button>
            </div>
          </div>
          {geoError && (
            <p className="mt-2 text-xs text-primary">{geoError}</p>
          )}

          <div className="mt-4">
            <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
              <span>Radius</span>
              <span className="font-medium text-foreground">
                {radiusKm ? `${radiusKm} km` : "onbeperkt"}
              </span>
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {RADIUS_OPTIONS.map((km) => {
                const active = radiusKm === km;
                return (
                  <button
                    key={km}
                    onClick={() => setRadiusKm(km)}
                    disabled={!center}
                    className={`rounded-full px-2 py-1.5 text-xs transition ${
                      active
                        ? "bg-primary text-primary-foreground"
                        : "border border-border bg-background text-muted-foreground hover:text-foreground disabled:opacity-40"
                    }`}
                  >
                    {km}
                  </button>
                );
              })}
              <button
                onClick={() => setRadiusKm(null)}
                className={`rounded-full px-2 py-1.5 text-xs transition ${
                  !radiusKm
                    ? "bg-foreground text-background"
                    : "border border-border bg-background text-muted-foreground hover:text-foreground"
                }`}
              >
                ∞
              </button>
            </div>
          </div>
        </section>

        {/* Categorie */}
        <section className="mt-6">
          <label className="text-sm font-medium">Categorie</label>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <button
              onClick={() => setCategoryId(null)}
              className={`rounded-full px-3 py-1.5 text-xs transition ${
                !categoryId
                  ? "bg-foreground text-background"
                  : "border border-border bg-background text-muted-foreground hover:text-foreground"
              }`}
            >
              Alle
            </button>
            {categories.map((c) => {
              const active = categoryId === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => setCategoryId(active ? null : c.id)}
                  className={`rounded-full px-3 py-1.5 text-xs transition ${
                    active
                      ? "bg-primary text-primary-foreground"
                      : "border border-border bg-background text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* Prijs */}
        <section className="mt-6">
          <div className="mb-2 flex items-center justify-between">
            <label className="text-sm font-medium">Max. prijs</label>
            <span className="text-xs font-medium text-foreground">
              {maxPriceEur != null ? `tot € ${maxPriceEur}` : "onbeperkt"}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PRICE_STEPS.map((p) => {
              const active = maxPriceEur === p;
              return (
                <button
                  key={p}
                  onClick={() => setMaxPriceEur(active ? null : p)}
                  className={`rounded-full px-3 py-1.5 text-xs transition ${
                    active
                      ? "bg-primary text-primary-foreground"
                      : "border border-border bg-background text-muted-foreground hover:text-foreground"
                  }`}
                >
                  € {p}
                </button>
              );
            })}
          </div>

          <label className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={hideBieden}
              onChange={(e) => setHideBieden(e.target.checked)}
              className="h-4 w-4 rounded border-border accent-primary"
            />
            Verberg advertenties zonder vaste prijs ("bieden")
          </label>
        </section>

        <div className="mt-6 flex justify-end">
          <button
            onClick={onClose}
            className="rounded-full bg-primary px-5 py-2 text-sm font-medium text-primary-foreground shadow-soft hover:opacity-90"
          >
            Toon resultaten
          </button>
        </div>
      </div>
    </div>
  );
}

/* --------------------------- Icons (SVG divIcons) ------------------------- */

function svgDivIcon(svg: string, size = 36) {
  return L.divIcon({
    html: svg,
    className: "localloop-marker",
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size],
  });
}

const NEW_BADGE = `<g transform="translate(24 4)">
    <circle cx="6" cy="6" r="6" fill="hsl(150 55% 42%)" stroke="#fff" stroke-width="1.5"/>
    <circle cx="6" cy="6" r="2.2" fill="#fff"/>
  </g>`;

function klusSvg(withBadge: boolean) {
  return `
  <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
    <defs>
      <filter id="s" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="1" stdDeviation="1.2" flood-color="#000" flood-opacity="0.25"/>
      </filter>
    </defs>
    <path filter="url(#s)" d="M18 2c-6.6 0-12 5.2-12 11.7 0 8.4 10.7 19.3 11.2 19.8.4.4 1.1.4 1.5 0C19.3 33 30 22.1 30 13.7 30 7.2 24.6 2 18 2z" fill="hsl(15 65% 52%)"/>
    <circle cx="18" cy="14" r="7" fill="#fff"/>
    <g stroke="hsl(15 65% 52%)" stroke-width="1.8" stroke-linecap="round" fill="none">
      <path d="M14.5 17.5l3-3"/>
      <path d="M17.5 14.5l3-3 2 2-3 3z"/>
      <path d="M20.5 11.5l1.3-1.3"/>
    </g>
    ${withBadge ? NEW_BADGE : ""}
  </svg>`;
}

function verhuurSvg(withBadge: boolean) {
  return `
  <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
    <defs>
      <filter id="s2" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="1" stdDeviation="1.2" flood-color="#000" flood-opacity="0.25"/>
      </filter>
    </defs>
    <path filter="url(#s2)" d="M18 2c-6.6 0-12 5.2-12 11.7 0 8.4 10.7 19.3 11.2 19.8.4.4 1.1.4 1.5 0C19.3 33 30 22.1 30 13.7 30 7.2 24.6 2 18 2z" fill="hsl(150 32% 38%)"/>
    <circle cx="18" cy="14" r="7" fill="#fff"/>
    <g stroke="hsl(150 32% 38%)" stroke-width="1.8" stroke-linecap="round" fill="none">
      <path d="M14 10.5v7"/>
      <path d="M22 10.5v7"/>
      <path d="M14 12h8"/>
      <path d="M14 14h8"/>
      <path d="M14 16h8"/>
    </g>
    ${withBadge ? NEW_BADGE : ""}
  </svg>`;
}

function urgentSvg() {
  return `
  <svg xmlns="http://www.w3.org/2000/svg" width="42" height="42" viewBox="0 0 42 42" aria-hidden="true">
    <defs>
      <filter id="su" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="1.5" stdDeviation="1.6" flood-color="#000" flood-opacity="0.35"/>
      </filter>
      <radialGradient id="fg" cx="50%" cy="60%" r="60%">
        <stop offset="0%" stop-color="#ffd166"/>
        <stop offset="55%" stop-color="#f97316"/>
        <stop offset="100%" stop-color="#dc2626"/>
      </radialGradient>
    </defs>
    <path filter="url(#su)" d="M21 2c-7.7 0-14 6.1-14 13.6 0 9.8 12.5 22.6 13.1 23.2.5.4 1.3.4 1.8 0C22.5 38.2 35 25.4 35 15.6 35 8.1 28.7 2 21 2z" fill="url(#fg)"/>
    <circle cx="21" cy="16" r="7.5" fill="#fff"/>
    <g fill="none" stroke="url(#fg)" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">
      <path d="M21 10.5c1.2 1.6 2.6 2.7 2.6 4.5 0 1.4-1.2 2.5-2.6 2.5s-2.6-1.1-2.6-2.5c0-1.1.5-1.7 1.2-2.4-.2 1.2.6 1.9 1.4 1.9-.2-1.5.4-2.7 0-4z" fill="url(#fg)"/>
    </g>
    <g transform="translate(28 4)">
      <rect x="0" y="0" width="14" height="8" rx="4" fill="#dc2626" stroke="#fff" stroke-width="1"/>
      <text x="7" y="6" text-anchor="middle" font-family="Inter,system-ui" font-size="6" font-weight="700" fill="#fff">NU</text>
    </g>
  </svg>`;
}

const klusIcon = svgDivIcon(klusSvg(false));
const klusIconNew = svgDivIcon(klusSvg(true));
const verhuurIcon = svgDivIcon(verhuurSvg(false));
const verhuurIconNew = svgDivIcon(verhuurSvg(true));
const urgentIcon = L.divIcon({
  html: urgentSvg(),
  className: "localloop-pin localloop-pin-urgent",
  iconSize: [42, 42],
  iconAnchor: [21, 40],
});

function isNewPin(iso: string): boolean {
  const t = new Date(iso).getTime();
  return Number.isFinite(t) && Date.now() - t < 24 * 60 * 60 * 1000;
}

function pinIcon(pin: MapPin): L.DivIcon {
  if (pin.is_urgent) return urgentIcon;
  const fresh = isNewPin(pin.created_at);
  if (pin.type === "klus") return fresh ? klusIconNew : klusIcon;
  return fresh ? verhuurIconNew : verhuurIcon;
}


const centerIcon = L.divIcon({
  html: `
    <div style="position:relative;width:22px;height:22px;">
      <div style="position:absolute;inset:0;border-radius:9999px;background:hsl(15 65% 52%);opacity:.25;animation:llpulse 1.8s ease-out infinite;"></div>
      <div style="position:absolute;inset:6px;border-radius:9999px;background:hsl(15 65% 52%);border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.25);"></div>
    </div>
    <style>@keyframes llpulse{0%{transform:scale(.6);opacity:.5}100%{transform:scale(1.6);opacity:0}}</style>
  `,
  className: "localloop-center",
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

function clusterIcon(count: number) {
  const size = count < 10 ? 36 : count < 100 ? 44 : 52;
  return L.divIcon({
    html: `
      <div style="
        width:${size}px;height:${size}px;
        display:flex;align-items:center;justify-content:center;
        border-radius:9999px;
        background:hsl(15 65% 52% / 0.92);
        color:#fff;font-weight:600;font-size:${size < 44 ? 13 : 15}px;
        border:3px solid #fff;
        box-shadow:0 4px 12px rgba(0,0,0,.18);
        font-family:Inter,ui-sans-serif,system-ui;
      ">${count}</div>`,
    className: "localloop-cluster",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

/* ------------------------------- Clustering ------------------------------- */

type PinProps = { pin: MapPin };

function ClusteredMarkers({
  pins,
  bounds,
  zoom,
  onSelect,
}: {
  pins: MapPin[];
  bounds: L.LatLngBounds | null;
  zoom: number;
  onSelect: (id: string) => void;
}) {
  const map = useMap();

  const index = useMemo(() => {
    const idx = new Supercluster<PinProps>({
      radius: 60,
      maxZoom: 16,
      minPoints: 3,
    });
    idx.load(
      pins.map<PointFeature<PinProps>>((p) => ({
        type: "Feature",
        properties: { pin: p },
        geometry: { type: "Point", coordinates: [p.lng, p.lat] },
      })),
    );
    return idx;
  }, [pins]);

  const clusters = useMemo(() => {
    if (!bounds) return [];
    const west = bounds.getWest();
    const south = bounds.getSouth();
    const east = bounds.getEast();
    const north = bounds.getNorth();
    return index.getClusters([west, south, east, north], Math.round(zoom));
  }, [index, bounds, zoom]);

  return (
    <>
      {clusters.map((c) => {
        const [lng, lat] = c.geometry.coordinates;
        const isCluster = (c.properties as { cluster?: boolean }).cluster;
        if (isCluster) {
          const count = (c.properties as { point_count: number }).point_count;
          const clusterId = c.id as number;
          return (
            <Marker
              key={`cluster-${clusterId}`}
              position={[lat, lng]}
              icon={clusterIcon(count)}
              eventHandlers={{
                click: () => {
                  const expansionZoom = Math.min(
                    index.getClusterExpansionZoom(clusterId),
                    16,
                  );
                  map.flyTo([lat, lng], expansionZoom, { duration: 0.4 });
                },
              }}
            />
          );
        }
        const pin = (c.properties as PinProps).pin;
        return (
          <Marker
            key={pin.id}
            position={[lat, lng]}
            icon={pinIcon(pin)}
            zIndexOffset={pin.is_urgent ? 1000 : 0}
            eventHandlers={{
              click: () => onSelect(pin.id),
            }}
          />
        );
      })}
    </>
  );
}

/* --------------------------- Preview bottom sheet ------------------------- */

function PreviewSheet({
  preview,
  loading,
  onClose,
}: {
  preview: ListingPreview | null;
  loading: boolean;
  onClose: () => void;
}) {
  const open = loading || preview !== null;
  return (
    <>
      {open && (
        <button
          aria-label="Sluiten"
          onClick={onClose}
          className="fixed inset-0 z-[1500] bg-black/20"
        />
      )}
      <div
        className={`fixed inset-x-0 bottom-0 z-[1600] transition-transform duration-300 ${
          open ? "translate-y-0" : "translate-y-full"
        }`}
      >
        <div className="mx-auto max-w-xl rounded-t-3xl border border-b-0 border-border bg-card p-6 shadow-2xl">
          <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-border" />
          {loading && (
            <div className="space-y-3">
              <div className="h-4 w-24 animate-pulse rounded bg-muted" />
              <div className="h-6 w-3/4 animate-pulse rounded bg-muted" />
              <div className="h-4 w-full animate-pulse rounded bg-muted" />
            </div>
          )}
          {!loading && preview && (
            <article>
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                      preview.type === "klus"
                        ? "bg-primary/10 text-primary"
                        : "bg-secondary/15 text-secondary-foreground"
                    }`}
                  >
                    {preview.type === "klus" ? (
                      <IconWrench size={12} />
                    ) : (
                      <IconLadder size={12} />
                    )}
                    {preview.type === "klus" ? "Klus" : "Verhuur"}
                  </span>
                  {preview.is_urgent ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-400 to-orange-600 px-2.5 py-1 text-xs font-semibold text-white shadow-sm">
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <path d="M12 2c1.5 2.5 4 4 4 7a4 4 0 1 1-8 0c0-1.8.8-2.8 2-4-.3 2 1 3 2.2 3-.3-2.4.5-4.3-.2-6z"/>
                      </svg>
                      Noodklus
                      {preview.urgent_until ? (
                        <span className="opacity-90">
                          · t/m {new Date(preview.urgent_until).toLocaleDateString("nl-NL", { day: "numeric", month: "short" })}
                        </span>
                      ) : null}
                    </span>
                  ) : null}
                </div>
                <button
                  onClick={onClose}
                  className="rounded-full p-1.5 text-muted-foreground hover:bg-muted"
                  aria-label="Sluiten"
                >
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <path d="M4 4l8 8M12 4l-8 8" />
                  </svg>
                </button>
              </div>

              {preview.cover_image ? (
                <div className="mt-4 aspect-[16/10] w-full overflow-hidden rounded-2xl bg-muted">
                  <img
                    src={preview.cover_image}
                    alt={preview.title}
                    className="h-full w-full object-cover"
                  />
                </div>
              ) : null}

              <h2 className="mt-3 font-serif text-2xl leading-tight text-balance">
                {preview.title}
              </h2>
              <p className="mt-2 line-clamp-4 text-sm leading-relaxed text-muted-foreground">
                {preview.description}
              </p>

              <div className="mt-5 flex items-end justify-between border-t border-border/60 pt-4">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <IconLeaf size={12} />
                  {preview.neighborhood
                    ? `${preview.neighborhood} · ${preview.postcode_area}`
                    : `Postcodegebied ${preview.postcode_area}`}
                </div>
                <div className="text-right">
                  <div className="font-serif text-lg text-foreground">
                    {formatPrice(preview.price_cents, preview.price_unit)}
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    {formatUnit(preview.price_unit)}
                  </div>
                </div>
              </div>

              <Link
                to="/advertentie/$id"
                params={{ id: preview.id }}
                className="mt-4 block rounded-full bg-primary px-4 py-2.5 text-center text-sm font-medium text-primary-foreground shadow-soft hover:opacity-90"
              >
                Bekijk advertentie
              </Link>

              <div className="mt-4 flex items-start gap-2 rounded-2xl bg-muted/60 p-3 text-[11px] leading-relaxed text-muted-foreground">
                <IconShield size={12} />
                <span>
                  Locatie is bewust vaag getoond ter bescherming van de
                  adverteerder. Het precieze adres wordt pas gedeeld na
                  wederzijdse boeking.
                </span>
              </div>
            </article>

          )}
        </div>
      </div>
    </>
  );
}

/* --------------------------------- Chrome --------------------------------- */

function KaartNav() {
  return (
    <header className="z-50 border-b border-border/60 bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Link to="/" className="flex items-center gap-2">
          <span
            aria-hidden
            className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary"
          >
            <IconLoop size={18} />
          </span>
          <span className="font-serif text-xl font-semibold tracking-tight">
            LocalLoop
          </span>
        </Link>
        <nav className="hidden gap-8 text-sm text-muted-foreground md:flex">
          <Link to="/" className="hover:text-foreground">
            Home
          </Link>
          <Link to="/buurt" className="hover:text-foreground">
            In de buurt
          </Link>
          <Link to="/kaart" className="text-foreground">
            Kaart
          </Link>
        </nav>
        <div className="flex items-center gap-2">
          <AuthNavButton />
          <MobileNav showAuthShortcuts />
        </div>

      </div>
    </header>
  );
}

/* ------------------------------ Inline icons ------------------------------ */

function IconFilter({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M2 4h12M4 8h8M6 12h4" />
    </svg>
  );
}

function IconTarget({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden>
      <circle cx="8" cy="8" r="6" />
      <circle cx="8" cy="8" r="2.2" fill="currentColor" stroke="none" />
      <path d="M8 1v2M8 13v2M1 8h2M13 8h2" />
    </svg>
  );
}

function IconSun({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden>
      <circle cx="8" cy="8" r="3" />
      <path d="M8 1v1.5M8 13.5V15M1 8h1.5M13.5 8H15M3 3l1 1M12 12l1 1M13 3l-1 1M4 12l-1 1" />
    </svg>
  );
}

function IconMoon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M13.5 9.5A5.5 5.5 0 116.5 2.5a4.5 4.5 0 007 7z" />
    </svg>
  );
}


/* --------------------------------- Utils ---------------------------------- */

function formatPrice(cents: number | null, unit: MapPin["price_unit"]) {
  if (unit === "bieden" || cents == null) return "In overleg";
  return (cents / 100).toLocaleString("nl-NL", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  });
}

function formatUnit(unit: MapPin["price_unit"]) {
  switch (unit) {
    case "vast":
      return "vaste prijs";
    case "per_uur":
      return "per uur";
    case "per_dag":
      return "per dag";
    case "per_week":
      return "per week";
    case "bieden":
      return "bieden";
  }
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
