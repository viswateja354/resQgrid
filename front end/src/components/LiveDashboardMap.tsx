import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { EMERGENCY_CLASSES, IncidentReport } from '../types/emergency';

interface LiveDashboardMapProps {
  incidents: IncidentReport[];
  selectedId: string | null;
  onSelectIncident: (id: string) => void;
}

function getCategoryHex(categoryId: IncidentReport['primaryCategory']): string {
  return EMERGENCY_CLASSES.find((c) => c.id === categoryId)?.hexColor ?? '#7C3AED';
}

export const LiveDashboardMap: React.FC<LiveDashboardMapProps> = ({
  incidents,
  selectedId,
  onSelectIncident,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelectIncident);

  useEffect(() => {
    onSelectRef.current = onSelectIncident;
  }, [onSelectIncident]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, { zoomControl: true }).setView([12.955, 77.61], 12);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 200);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    incidents.forEach((inc) => {
      const isSelected = inc.id === selectedId;
      const color = inc.status === 'Resolved' ? '#059669' : getCategoryHex(inc.primaryCategory);
      const size = isSelected ? 24 : 18;
      const ring = isSelected ? `0 0 0 6px ${color}44` : `0 0 0 3px ${color}33`;

      const icon = L.divIcon({
        className: '',
        html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:3px solid #ffffff;box-shadow:${ring},0 3px 8px rgba(0,0,0,0.35);cursor:pointer;"></div>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
      });

      const marker = L.marker([inc.lat, inc.lng], { icon }).addTo(group);
      marker.bindTooltip(`${inc.id} · ${inc.compositeLabel}`, {
        direction: 'top',
        offset: [0, -10],
      });
      marker.on('click', () => {
        onSelectRef.current(inc.id);
      });
    });

    const selected = incidents.find((i) => i.id === selectedId);
    if (selected) {
      map.flyTo([selected.lat, selected.lng], 14, { duration: 0.5 });
    }
  }, [incidents, selectedId]);

  return (
    <div className="relative w-full h-[360px] rounded-md overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-high">
      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
};
