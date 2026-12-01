import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const NAIROBI = [-1.286389, 36.817223];

const pinIcon = (emoji, size = 26) =>
    L.divIcon({
        html: `<div style="font-size:${size}px;line-height:1;filter:drop-shadow(0 1px 1px rgba(0,0,0,.35))">${emoji}</div>`,
        className: '',
        iconSize: [size, size],
        iconAnchor: [size / 2, size],
    });

/**
 * Read-only live-tracking map. Given a `route` breadcrumb (array of {lat,lng}) it
 * draws the travelled path and a 🚚 at the latest point; an optional `venue`
 * {lat,lng,label} drops a 📍 destination pin. Layers are updated in place as new
 * points arrive so the map doesn't flicker on each poll. Leaflet + OSM — no key.
 */
export default function LiveTrackMap({ route = [], venue = null, height = 320 }) {
    const containerRef = useRef(null);
    const mapRef = useRef(null);
    const layersRef = useRef({ line: null, truck: null, venue: null });

    // Create the map once.
    useEffect(() => {
        if (mapRef.current || !containerRef.current) return;
        const map = L.map(containerRef.current, { scrollWheelZoom: false }).setView(NAIROBI, 12);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; OpenStreetMap contributors',
            maxZoom: 19,
        }).addTo(map);
        mapRef.current = map;
        const t = setTimeout(() => map.invalidateSize(), 120);
        return () => { clearTimeout(t); map.remove(); mapRef.current = null; };
    }, []);

    // Redraw route + markers whenever the data changes.
    useEffect(() => {
        const map = mapRef.current;
        if (!map) return;
        const layers = layersRef.current;
        const pts = route.filter((p) => p && p.lat != null && p.lng != null).map((p) => [Number(p.lat), Number(p.lng)]);

        // Route polyline.
        if (layers.line) { map.removeLayer(layers.line); layers.line = null; }
        if (pts.length > 1) {
            layers.line = L.polyline(pts, { color: '#17ACE3', weight: 4, opacity: 0.85 }).addTo(map);
        }

        // Current position (last point).
        if (layers.truck) { map.removeLayer(layers.truck); layers.truck = null; }
        if (pts.length > 0) {
            layers.truck = L.marker(pts[pts.length - 1], { icon: pinIcon('🚚', 28) })
                .addTo(map).bindTooltip('Driver', { direction: 'top', offset: [0, -24] });
        }

        // Destination pin.
        if (layers.venue) { map.removeLayer(layers.venue); layers.venue = null; }
        if (venue && venue.lat != null && venue.lng != null) {
            layers.venue = L.marker([Number(venue.lat), Number(venue.lng)], { icon: pinIcon('📍', 30) })
                .addTo(map).bindTooltip(venue.label || 'Venue', { direction: 'top', offset: [0, -28] });
        }

        // Fit to whatever we have.
        const all = [...pts];
        if (venue && venue.lat != null) all.push([Number(venue.lat), Number(venue.lng)]);
        if (all.length === 1) {
            map.setView(all[0], 14);
        } else if (all.length > 1) {
            map.fitBounds(L.latLngBounds(all).pad(0.35));
        }
    }, [route, venue]);

    return <div ref={containerRef} className="w-full rounded-lg border border-gray-200 overflow-hidden" style={{ height, zIndex: 0 }} />;
}
