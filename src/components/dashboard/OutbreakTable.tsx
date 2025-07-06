import { useOutbreaks } from '@/hooks/useEpiData';
import { getRiskColor, formatNumber } from '@/services/api';
import { useSourceFilter } from '@/contexts/SourceFilterContext';
import { ArrowUpRight, Loader2 } from 'lucide-react';

const OutbreakTable = () => {
  const { sourceParam } = useSourceFilter();
  const { data: outbreaks, isLoading } = useOutbreaks(sourceParam ? { source: sourceParam } : undefined);

  const sorted = [...(outbreaks ?? [])].sort((a, b) => b.riskScore - a.riskScore);

  if (isLoading) {
    return (
      <div className="glass-card overflow-hidden flex items-center justify-center h-48 text-muted-foreground gap-2">
        <Loader2 className="w-5 h-5 animate-spin" />
        <span className="text-sm font-mono">Loading outbreak data…</span>
      </div>
    );
  }

  return (
    <div className="glass-card overflow-hidden">
      <div className="p-5 border-b border-border">
        <h3 className="text-sm font-semibold text-foreground">Active Outbreak Registry</h3>
        <p className="text-xs text-muted-foreground font-mono">
          {sorted.length} outbreaks tracked • Sorted by risk score
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/30">
              <th className="text-left p-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Disease</th>
              <th className="text-left p-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Country</th>
              <th className="text-right p-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Cases</th>
              <th className="text-right p-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Deaths</th>
              <th className="text-right p-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">CFR</th>
              <th className="text-right p-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Forecast (30d)</th>
              <th className="text-center p-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">R₀ Proxy</th>
              <th className="text-center p-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Risk</th>
              <th className="text-center p-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Source</th>
              <th className="text-center p-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Level</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((outbreak) => {
              const srcColor = outbreak.source === 'who' ? '#0ea5e9' : '#f97316';
              return (
                <tr
                  key={outbreak.id}
                  className="border-b border-border/50 hover:bg-muted/20 transition-colors"
                >
                  <td className="p-3 font-medium text-foreground">{outbreak.disease}</td>
                  <td className="p-3 text-muted-foreground">{outbreak.country}</td>
                  <td className="p-3 text-right font-mono text-foreground">{formatNumber(outbreak.cases)}</td>
                  <td className="p-3 text-right font-mono text-foreground">{formatNumber(outbreak.deaths)}</td>
                  <td className="p-3 text-right font-mono text-muted-foreground">
                    {outbreak.cfr?.toFixed(1) ?? '0.0'}%
                  </td>
                  <td className="p-3 text-right">
                    <span className={`inline-flex items-center gap-1 font-mono text-xs ${(outbreak.predictedCases30d ?? 0) > outbreak.cases ? 'text-risk-red font-bold' : 'text-muted-foreground'}`}>
                      {outbreak.trendStatus === 'rising' && <ArrowUpRight className="w-3 h-3" />}
                      {formatNumber(outbreak.predictedCases30d ?? outbreak.cases)}
                    </span>
                  </td>
                  <td className="p-3 text-center">
                    <span className="font-mono text-xs bg-muted/50 px-2 py-1 rounded text-muted-foreground">
                      {outbreak.r0Estimate?.toFixed(2) ?? '1.00'}
                    </span>
                  </td>
                  <td className="p-3 text-center">
                    <span
                      className="font-mono font-bold text-sm"
                      style={{ color: getRiskColor(outbreak.riskLevel) }}
                    >
                      {outbreak.riskScore}
                    </span>
                  </td>
                  <td className="p-3 text-center">
                    <span
                      className="inline-block px-2 py-0.5 rounded text-xs font-mono font-semibold uppercase"
                      style={{ backgroundColor: `${srcColor}20`, color: srcColor }}
                    >
                      {outbreak.source}
                    </span>
                  </td>
                  <td className="p-3 text-center">
                    <span
                      className="inline-block px-2.5 py-1 rounded-full text-xs font-semibold uppercase tracking-wider"
                      style={{
                        backgroundColor: `${getRiskColor(outbreak.riskLevel)}20`,
                        color: getRiskColor(outbreak.riskLevel),
                      }}
                    >
                      {outbreak.riskLevel}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default OutbreakTable;
