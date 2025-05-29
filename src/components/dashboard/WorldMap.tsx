import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useOutbreaks } from '@/hooks/useEpiData';
import { getRiskColor, formatNumber } from '@/services/api';
import { useSourceFilter } from '@/contexts/SourceFilterContext';
import { Loader2 } from 'lucide-react';

const WorldMap = () => {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const { sourceParam } = useSourceFilter();
  const { data: outbreaks, isLoading } = useOutbreaks(sourceParam ? { source: sourceParam } : undefined);

  // Initialize the map once
  useEffect(() => {
    if (!mapRef.current) return;

    // Don't re-create if already exists
    if (mapInstanceRef.current) return;

    const worldBounds = L.latLngBounds(
      L.latLng(-85, -180),
      L.latLng(85, 180),
    );

    const map = L.map(mapRef.current, {
      center: [15, 20],
      zoom: 2,
      minZoom: 2,
      maxZoom: 18,
      maxBounds: worldBounds,
      maxBoundsViscosity: 1.0,
      worldCopyJump: false,
      zoomControl: true,
      attributionControl: false,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);

    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Add/update markers when outbreaks data changes
  const markersRef = useRef<L.CircleMarker[]>([]);
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !outbreaks) return;

    // Clear existing markers
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    outbreaks.forEach((outbreak) => {
      const radius = Math.max(8, Math.min(25, outbreak.riskScore / 4));
      const color = getRiskColor(outbreak.riskLevel);

      const circle = L.circleMarker([outbreak.lat, outbreak.lng], {
        radius,
        fillColor: color,
        fillOpacity: 0.6,
        color,
        weight: 2,
        opacity: 0.8,
      }).addTo(map);

      circle.bindPopup(`
        <div style="min-width:220px">
          <h4 style="font-weight:bold;font-size:14px;margin-bottom:4px">${outbreak.disease}</h4>
          <p style="font-size:12px;color:#888;margin-bottom:8px">${outbreak.country} • ${outbreak.region}</p>
          <div style="font-size:12px;line-height:1.8">
            <div style="display:flex;justify-content:space-between"><span>Cases:</span><span style="font-family:monospace;font-weight:bold">${formatNumber(outbreak.cases)}</span></div>
            <div style="display:flex;justify-content:space-between"><span>Deaths:</span><span style="font-family:monospace;font-weight:bold">${formatNumber(outbreak.deaths)}</span></div>
            <div style="display:flex;justify-content:space-between"><span>Risk Score:</span><span style="font-family:monospace;font-weight:bold;color:${color}">${outbreak.riskScore}/100</span></div>
            ${outbreak.cfr ? `<div style="display:flex;justify-content:space-between"><span>CFR:</span><span style="font-family:monospace;font-weight:bold">${outbreak.cfr.toFixed(1)}%</span></div>` : ''}
            ${outbreak.r0Estimate ? `<div style="display:flex;justify-content:space-between"><span>R₀ Estimate:</span><span style="font-family:monospace;font-weight:bold">${outbreak.r0Estimate.toFixed(1)}</span></div>` : ''}
            ${outbreak.trendStatus ? `<div style="display:flex;justify-content:space-between"><span>Trend:</span><span style="font-family:monospace;font-weight:bold;color:${outbreak.trendStatus === 'rising' ? '#ef4444' : outbreak.trendStatus === 'declining' ? '#22c55e' : '#eab308'}">${outbreak.trendStatus.toUpperCase()}</span></div>` : ''}
            ${outbreak.predictedCases30d ? `<div style="display:flex;justify-content:space-between"><span>30d Forecast:</span><span style="font-family:monospace;font-weight:bold">${formatNumber(outbreak.predictedCases30d)}</span></div>` : ''}
          </div>
        </div>
      `);

      markersRef.current.push(circle);
    });
  }, [outbreaks]);

  return (
    <div className="glass-card overflow-hidden h-full relative">
      <div className="absolute top-0 left-0 right-0 z-[1000] p-3 md:p-4 bg-gradient-to-b from-card/95 to-transparent">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Global Outbreak Map</h3>
            <p className="text-xs text-muted-foreground font-mono hidden sm:block">Real-time epidemiological surveillance</p>
          </div>
          <div className="flex gap-2 md:gap-3">
            {(['critical', 'high', 'moderate', 'low'] as const).map((level) => (
              <div key={level} className="flex items-center gap-1">
                <div className="w-2 h-2 md:w-2.5 md:h-2.5 rounded-full" style={{ backgroundColor: getRiskColor(level) }} />
                <span className="text-[10px] md:text-xs text-muted-foreground capitalize">{level}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      {isLoading && (
        <div className="absolute inset-0 z-[1001] flex items-center justify-center bg-card/60 backdrop-blur-sm">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      )}
      <div ref={mapRef} className="h-full w-full" />
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-[999]">
        <div className="scan-line w-full h-full" />
      </div>
    </div>
  );
};

export default WorldMap;
