import { useEffect, useRef, useState, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Nairobi centre + a nominal Silversky depot for the tracking preview.
const NAIROBI = [-1.286389, 36.817223];
const DEPOT = [-1.3205, 36.7560];
const NOMINATIM = 'https://nominatim.openstreetmap.org';

const pinIcon = (emoji, size = 26) =>
    L.divIcon({
        html: `<div style="font-size:${size}px;line-height:1;filter:drop-shadow(0 1px 1px rgba(0,0,0,.35))">${emoji}</div>`,
        className: '',
        iconSize: [size, size],
        iconAnchor: [size / 2, size],
    });

/**
 * Interactive delivery map for checkout — OpenStreetMap + Leaflet, no API key.
 *
 * Capturing the venue flexibly (brief):
 *  - fuzzy place search (OSM/Nominatim) with a results dropdown,
 *  - "use my current location" (browser geolocation + reverse geocode),
 *  - draggable pin for the exact spot, reverse-geocoded to a readable address.
 * It's a controlled component: it reports { lat, lng, label } up via onChange so the
 * checkout form can persist the coordinates (and prefill a saved location back onto it).
 * The "preview delivery tracking" animation is retained (visual only).
 */
export default function DeliveryMap({ value = null, onChange = () => {}, venueLabel = '' }) {
    const containerRef = useRef(null);
    const mapRef = useRef(null);
    const venueRef = useRef(null);
    const trackRef = useRef({ line: null, truck: null, raf: 0 });
    const onChangeRef = useRef(onChange);
    onChangeRef.current = onChange;

    const [tracking, setTracking] = useState(false);
    const [supported] = useState(() => typeof window !== 'undefined');
    const [query, setQuery] = useState('');
    const [results, setResults] = useState([]);
    const [searching, setSearching] = useState(false);
    const [locating, setLocating] = useState(false);
    const [status, setStatus] = useState('');
    const searchTimer = useRef(null);

    // Move the pin + recentre, and report the new position (and optional label) up.
    const place = useCallback((lat, lng, label, { fly = true } = {}) => {
        const map = mapRef.current;
        if (!map || lat == null || lng == null) return;
        venueRef.current?.setLatLng([lat, lng]);
        if (fly) map.setView([lat, lng], Math.max(map.getZoom(), 15));
        onChangeRef.current({ lat: Number(lat), lng: Number(lng), label: label ?? null });
    }, []);

    // Reverse-geocode a point to a readable address (best-effort).
    const reverse = useCallback(async (lat, lng) => {
        try {
            const r = await fetch(`${NOMINATIM}/reverse?format=jsonv2&lat=${lat}&lon=${lng}`, {
                headers: { 'Accept-Language': 'en' },
            });
            const d = await r.json();
            return d?.display_name || null;
        } catch {
            return null;
        }
    }, []);

    useEffect(() => {
        if (!supported || mapRef.current || !containerRef.current) return;

        const start = value?.lat != null ? [value.lat, value.lng] : NAIROBI;
        const map = L.map(containerRef.current, { scrollWheelZoom: false }).setView(start, value?.lat != null ? 15 : 12);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; OpenStreetMap contributors',
            maxZoom: 19,
        }).addTo(map);

        const marker = L.marker(start, { draggable: true, icon: pinIcon('📍', 30) })
            .addTo(map)
            .bindTooltip(venueLabel || 'Delivery venue', { direction: 'top', offset: [0, -28] });

        // Dragging the pin reports the new spot and fills in a resolved address.
        marker.on('dragend', async () => {
            const { lat, lng } = marker.getLatLng();
            onChangeRef.current({ lat: Number(lat), lng: Number(lng), label: null });
            const label = await reverse(lat, lng);
            if (label) onChangeRef.current({ lat: Number(lat), lng: Number(lng), label });
        });

        venueRef.current = marker;
        mapRef.current = map;

        const t = setTimeout(() => map.invalidateSize(), 120);

        return () => {
            clearTimeout(t);
            cancelAnimationFrame(trackRef.current.raf);
            map.remove();
            mapRef.current = null;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [supported]);

    // Keep the tooltip label in sync with the typed venue.
    useEffect(() => {
        if (venueRef.current) venueRef.current.setTooltipContent(venueLabel || 'Delivery venue');
    }, [venueLabel]);

    // Reflect an externally-set position (e.g. a chosen saved location) onto the map.
    useEffect(() => {
        if (value?.lat != null && value?.lng != null && venueRef.current && mapRef.current) {
            venueRef.current.setLatLng([value.lat, value.lng]);
            mapRef.current.setView([value.lat, value.lng], Math.max(mapRef.current.getZoom(), 14));
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [value?.lat, value?.lng]);

    // ── Fuzzy place search (debounced) ──
    const runSearch = useCallback(async (q) => {
        if (!q || q.trim().length < 3) { setResults([]); return; }
        setSearching(true);
        try {
            const r = await fetch(
                `${NOMINATIM}/search?format=jsonv2&limit=5&countrycodes=ke&q=${encodeURIComponent(q)}`,
                { headers: { 'Accept-Language': 'en' } },
            );
            const data = await r.json();
            setResults(Array.isArray(data) ? data.map((d) => ({ label: d.display_name, lat: +d.lat, lng: +d.lon })) : []);
        } catch {
            setResults([]);
            setStatus('Search is unavailable right now — drag the pin to your venue instead.');
        } finally {
            setSearching(false);
        }
    }, []);

    const onQueryChange = (q) => {
        setQuery(q);
        setStatus('');
        window.clearTimeout(searchTimer.current);
        searchTimer.current = window.setTimeout(() => runSearch(q), 450);
    };

    const chooseResult = (res) => {
        setResults([]);
        setQuery(res.label);
        place(res.lat, res.lng, res.label);
    };

    const useMyLocation = () => {
        if (!navigator.geolocation) { setStatus('Your browser can’t share location — drag the pin instead.'); return; }
        setLocating(true);
        setStatus('');
        navigator.geolocation.getCurrentPosition(
            async (pos) => {
                const { latitude, longitude } = pos.coords;
                place(latitude, longitude, null);
                const label = await reverse(latitude, longitude);
                if (label) { setQuery(label); place(latitude, longitude, label, { fly: false }); }
                setLocating(false);
            },
            () => { setLocating(false); setStatus('Couldn’t get your location — drag the pin to your venue instead.'); },
            { enableHighAccuracy: true, timeout: 10000 },
        );
    };

    const simulate = () => {
        const map = mapRef.current;
        if (!map || tracking) return;

        const prev = trackRef.current;
        if (prev.line) map.removeLayer(prev.line);
        if (prev.truck) map.removeLayer(prev.truck);

        const venue = venueRef.current.getLatLng();
        const pts = [
            L.latLng(DEPOT[0], DEPOT[1]),
            L.latLng((DEPOT[0] + venue.lat) / 2 + 0.015, (DEPOT[1] + venue.lng) / 2),
            L.latLng(venue.lat, venue.lng),
        ];

        const line = L.polyline(pts, { color: '#17ACE3', weight: 4, opacity: 0.85, dashArray: '6 8' }).addTo(map);
        const truck = L.marker(pts[0], { icon: pinIcon('🚚', 26) }).addTo(map);
        trackRef.current = { line, truck, raf: 0 };
        map.fitBounds(line.getBounds().pad(0.35));
        setTracking(true);

        let seg = 0;
        let t = 0;
        const speed = 0.012;
        const stepAlong = () => {
            t += speed;
            if (t >= 1) {
                t = 0;
                seg += 1;
                if (seg >= pts.length - 1) {
                    truck.setLatLng(pts[pts.length - 1]);
                    truck.bindTooltip('Delivered', { permanent: true, direction: 'top', offset: [0, -20] }).openTooltip();
                    setTracking(false);
                    return;
                }
            }
            const a = pts[seg];
            const b = pts[seg + 1];
            truck.setLatLng(L.latLng(a.lat + (b.lat - a.lat) * t, a.lng + (b.lng - a.lng) * t));
            trackRef.current.raf = requestAnimationFrame(stepAlong);
        };
        trackRef.current.raf = requestAnimationFrame(stepAlong);
    };

    if (!supported) return null;

    return (
        <div>
            {/* Search + current location */}
            <div className="mb-2 flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                    <input
                        type="text"
                        value={query}
                        onChange={(e) => onQueryChange(e.target.value)}
                        placeholder="Search for your venue, estate, town…"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[var(--brand-blue)] focus:border-transparent text-sm"
                    />
                    {(searching || results.length > 0) && (
                        <div className="absolute z-[1000] mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg overflow-hidden">
                            {searching && <div className="px-3 py-2 text-xs text-gray-400">Searching…</div>}
                            {results.map((res, i) => (
                                <button
                                    key={i}
                                    type="button"
                                    onClick={() => chooseResult(res)}
                                    className="block w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-[var(--brand-blue-pale)]"
                                >
                                    {res.label}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
                <button
                    type="button"
                    onClick={useMyLocation}
                    disabled={locating}
                    className="whitespace-nowrap px-3 py-2 text-sm font-medium border border-[var(--brand-blue)] text-[var(--brand-blue)] rounded-lg hover:bg-[var(--brand-blue-pale)] disabled:opacity-50"
                >
                    {locating ? 'Locating…' : '📍 Use my location'}
                </button>
            </div>

            <div ref={containerRef} className="h-64 w-full rounded-lg border border-gray-200 overflow-hidden" style={{ zIndex: 0 }} />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-gray-400">📍 Search, use your location, or drag the pin to your exact venue.</p>
                <button
                    type="button"
                    onClick={simulate}
                    disabled={tracking}
                    className="text-sm font-medium text-[var(--brand-blue)] hover:text-[var(--brand-blue-dark)] disabled:opacity-50"
                >
                    {tracking ? 'Tracking…' : '🚚 Preview delivery tracking'}
                </button>
            </div>
            {status && <p className="mt-1 text-xs text-amber-600">{status}</p>}
        </div>
    );
}
