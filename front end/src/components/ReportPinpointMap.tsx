import React, { useEffect, useRef } from 'react';
import L from 'leaflet';

interface ReportPinpointMapProps {
  lat: number;
  lng: number;
  accuracyMeters: number;
  zoomHint?: number;
  onPinMove: (lat: number, lng: number) => void;
}

export const ReportPinpointMap: React.FC<ReportPinpointMapProps> = ({
  lat,
  lng,
  accuracyMeters,
  zoomHint,
  onPinMove,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const circleRef = useRef<L.Circle | null>(null);
  const onPinMoveRef = useRef(onPinMove);

  useEffect(() => {
    onPinMoveRef.current = onPinMove;
  }, [onPinMove]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, { zoomControl: true }).setView([lat, lng], 15);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    const pinColor = '#7C3AED';
    const icon = L.divIcon({
      className: '',
      html: `<div style="width:22px;height:22px;border-radius:9999px;background:${pinColor};border:3px solid #ffffff;box-shadow:0 0 0 4px ${pinColor}55,0 4px 10px rgba(0,0,0,0.4);cursor:grab;"></div>`,
      iconSize: [22, 22],
      iconAnchor: [11, 11],
    });

    const marker = L.marker([lat, lng], { icon, draggable: true }).addTo(map);
    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      onPinMoveRef.current(pos.lat, pos.lng);
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      onPinMoveRef.current(e.latlng.lat, e.latlng.lng);
    });

    mapRef.current = map;
    markerRef.current = marker;

    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 200);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      circleRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker) return;

    marker.setLatLng([lat, lng]);

    if (accuracyMeters > 10) {
      if (circleRef.current) {
        circleRef.current.setLatLng([lat, lng]);
        circleRef.current.setRadius(accuracyMeters);
      } else {
        circleRef.current = L.circle([lat, lng], {
          radius: accuracyMeters,
          color: '#0D9488',
          fillColor: '#0D9488',
          fillOpacity: 0.14,
          weight: 2,
        }).addTo(map);
      }
    } else if (circleRef.current) {
      circleRef.current.remove();
      circleRef.current = null;
    }

    const targetZoom = zoomHint || (accuracyMeters > 300 ? 14 : 17);
    map.flyTo([lat, lng], targetZoom, { duration: 0.6 });
  }, [lat, lng, accuracyMeters, zoomHint]);

  return (
    <div
      id="report-map"
      className="relative w-full h-[320px] rounded-md overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-high"
    >
      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
};
