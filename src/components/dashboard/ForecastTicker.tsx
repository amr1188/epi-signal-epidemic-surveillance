import React from 'react';
import { useForecast } from '@/hooks/useEpiData';
import { AlertTriangle, TrendingUp, TrendingDown, Minus, Activity } from 'lucide-react';
import { formatNumber } from '@/services/api';

export const ForecastTicker: React.FC = () => {
    const { data: forecastAlerts, isLoading } = useForecast();

    if (isLoading || !forecastAlerts || forecastAlerts.length === 0) {
        return null;
    }

    const items = [...forecastAlerts, ...forecastAlerts]; // duplicate for seamless loop

    return (
        <div className="w-full bg-red-950/20 border-b border-red-800/30 overflow-hidden relative flex items-center"
            style={{ height: '40px' }}>

            {/* Left label */}
            <div className="absolute left-0 z-10 flex items-center gap-2 px-3 h-full bg-gradient-to-r from-background via-background to-transparent pr-8 shrink-0">
                <AlertTriangle className="w-3.5 h-3.5 text-red-400 animate-pulse" />
                <span className="text-xs font-bold uppercase tracking-widest text-red-400 whitespace-nowrap">
                    Epi-Math Projections
                </span>
                <div className="w-px h-4 bg-red-800/50 ml-1" />
            </div>

            {/* Right fade */}
            <div className="absolute right-0 z-10 w-16 h-full bg-gradient-to-l from-background to-transparent pointer-events-none" />

            {/* Scrolling ticker content */}
            <div className="flex" style={{ paddingLeft: '200px' }}>
                <div className="flex items-center gap-8 whitespace-nowrap animate-marquee">
                    {items.map((alert, idx) => (
                        <span key={idx} className="inline-flex items-center gap-2 text-sm">
                            {/* Separator dot */}
                            <span className="text-red-600 font-bold text-lg leading-none">·</span>

                            <span className="font-semibold text-white/90">{alert.disease}</span>
                            <span className="text-white/50 text-xs">in</span>
                            <span className="text-white/70 text-xs">{alert.country}</span>

                            <span className="text-red-300 font-medium text-xs px-2 py-0.5 bg-red-900/40 rounded-full border border-red-700/30">
                                ↗ {formatNumber(alert.predictedCases30d)} projected (30d)
                            </span>

                            <span className="text-xs text-white/40 font-mono">
                                R₀ ~{typeof alert.r0Estimate === 'number' ? alert.r0Estimate.toFixed(1) : '1.0'}
                            </span>

                            {alert.trendStatus === 'rising' && (
                                <TrendingUp className="w-3 h-3 text-red-400" />
                            )}
                            {alert.trendStatus === 'stable' && (
                                <Activity className="w-3 h-3 text-yellow-400" />
                            )}
                            {alert.trendStatus === 'declining' && (
                                <TrendingDown className="w-3 h-3 text-green-400" />
                            )}
                        </span>
                    ))}
                </div>
            </div>
        </div>
    );
};
