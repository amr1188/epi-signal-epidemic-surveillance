import { motion } from 'framer-motion';
import { useOutbreaks } from '@/hooks/useEpiData';
import { getRiskColor, formatNumber } from '@/services/api';
import { useSourceFilter } from '@/contexts/SourceFilterContext';
import { AlertTriangle, TrendingUp, TrendingDown, Minus, ShieldAlert, Loader2 } from 'lucide-react';

const RiskCards = () => {
  const { sourceParam } = useSourceFilter();
  const { data: outbreaks, isLoading } = useOutbreaks(sourceParam ? { source: sourceParam } : undefined);

  // Include both 'critical' and 'high' risk outbreaks for a meaningful list
  const highRiskOutbreaks = (outbreaks ?? [])
    .filter((o) => o.riskLevel === 'critical' || o.riskLevel === 'high')
    .sort((a, b) => b.riskScore - a.riskScore)
    .slice(0, 15); // cap at 15 for performance

  if (isLoading) {
    return (
      <div className="glass-card p-5 flex items-center justify-center h-48 text-muted-foreground gap-2">
        <Loader2 className="w-5 h-5 animate-spin" />
        <span className="text-sm font-mono">Loading risk data…</span>
      </div>
    );
  }

  if (highRiskOutbreaks.length === 0) {
    return (
      <div className="glass-card flex flex-col h-full overflow-hidden">
        <div className="flex items-center gap-2 p-4 border-b border-border/40 shrink-0">
          <ShieldAlert className="w-4 h-4 text-muted-foreground" />
          <h3 className="text-sm font-semibold text-foreground">Critical Risk Alerts</h3>
          <span className="ml-auto text-xs font-mono text-muted-foreground">0 active</span>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center gap-3 p-6 text-center">
          <ShieldAlert className="w-10 h-10 text-muted-foreground/30" />
          <p className="text-sm text-muted-foreground font-mono">No high-risk outbreaks detected</p>
          <p className="text-xs text-muted-foreground/60">Run the data pipeline to refresh outbreak data</p>
        </div>
      </div>
    );
  }

  return (
    <div className="glass-card flex flex-col h-full overflow-hidden">
      <div className="flex items-center gap-2 p-4 border-b border-border/40 shrink-0">
        <AlertTriangle className="w-4 h-4 text-red-400 animate-pulse" />
        <h3 className="text-sm font-semibold text-foreground">Critical Risk Alerts</h3>
        <span className="ml-auto text-xs font-mono text-muted-foreground">
          {highRiskOutbreaks.length} active
        </span>
      </div>
      <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-0">
        {highRiskOutbreaks.map((outbreak, index) => {
          const isCritical = outbreak.riskLevel === 'critical';
          const color = getRiskColor(outbreak.riskLevel);
          const trend = (outbreak as any).trendStatus;

          return (
            <motion.div
              key={outbreak.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.05 }}
              className={`p-3 rounded-lg border transition-colors ${isCritical
                  ? 'border-red-500/25 bg-red-950/20 hover:bg-red-950/30'
                  : 'border-orange-500/20 bg-orange-950/10 hover:bg-orange-950/20'
                }`}
            >
              <div className="flex items-start justify-between mb-1.5">
                <div className="flex-1 min-w-0 pr-2">
                  <h4 className="text-sm font-semibold text-foreground truncate">{outbreak.disease}</h4>
                  <p className="text-xs text-muted-foreground truncate">{outbreak.country}</p>
                </div>
                <div className="text-right shrink-0">
                  <div
                    className="text-base font-mono font-bold"
                    style={{ color }}
                  >
                    {outbreak.riskScore}
                  </div>
                  <span
                    className="text-xs font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded"
                    style={{ backgroundColor: `${color}22`, color }}
                  >
                    {outbreak.riskLevel}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3 text-xs text-muted-foreground mb-2">
                <span className="font-mono">{formatNumber(outbreak.cases)} cases</span>
                <span className="font-mono">{formatNumber(outbreak.deaths)} deaths</span>
                {typeof (outbreak as any).cfr === 'number' && (
                  <span className="font-mono ml-auto" style={{ color }}>
                    CFR {(outbreak as any).cfr.toFixed(1)}%
                  </span>
                )}
              </div>

              {/* Trend indicator row */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1 text-xs">
                  {trend === 'rising' && <><TrendingUp className="w-3 h-3 text-red-400" /><span className="text-red-400">Rising</span></>}
                  {trend === 'stable' && <><Minus className="w-3 h-3 text-yellow-400" /><span className="text-yellow-400">Stable</span></>}
                  {trend === 'declining' && <><TrendingDown className="w-3 h-3 text-green-400" /><span className="text-green-400">Declining</span></>}
                  {!trend && <span className="text-muted-foreground">—</span>}
                </div>
                {typeof (outbreak as any).r0Estimate === 'number' && (
                  <span className="text-xs font-mono text-muted-foreground">
                    R₀ ~{(outbreak as any).r0Estimate.toFixed(1)}
                  </span>
                )}
              </div>

              {/* Risk bar */}
              <div className="mt-2 h-1 rounded-full bg-secondary overflow-hidden">
                <motion.div
                  className="h-full rounded-full"
                  style={{ backgroundColor: color }}
                  initial={{ width: 0 }}
                  animate={{ width: `${outbreak.riskScore}%` }}
                  transition={{ delay: index * 0.05 + 0.2, duration: 0.6 }}
                />
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};

export default RiskCards;
