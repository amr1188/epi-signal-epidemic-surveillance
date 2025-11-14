import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  TrendingUp, TrendingDown, Minus, Activity, Loader2,
  Shield, BookOpen, ChevronDown, ChevronUp, Beaker,
  Globe, AlertTriangle, Info,
} from 'lucide-react';
import { useOutbreakAnalysis } from '@/hooks/useEpiData';
import { formatNumber, getRiskColor } from '@/services/api';
import type { DiseaseAnalysis } from '@/services/api';

/* ── Risk Score Bar ─────────────────────────────── */
const ScoreBar = ({ points, max, color }: { points: number; max: number; color: string }) => (
  <div className="flex items-center gap-2">
    <div className="flex-1 h-2 rounded-full bg-muted/40 overflow-hidden">
      <motion.div
        className="h-full rounded-full"
        style={{ backgroundColor: color }}
        initial={{ width: 0 }}
        animate={{ width: `${(points / max) * 100}%` }}
        transition={{ duration: 0.6 }}
      />
    </div>
    <span className="text-xs font-mono text-muted-foreground w-16 text-right">
      {points}/{max}
    </span>
  </div>
);

/* ── Single Disease Analysis Card ────────────────── */
const DiseaseCard = ({ analysis, index }: { analysis: DiseaseAnalysis; index: number }) => {
  const [expanded, setExpanded] = useState(index === 0);
  const color = getRiskColor(analysis.riskBreakdown.level);

  const trendIcon = {
    rising: <TrendingUp className="w-4 h-4 text-red-400" />,
    stable: <Activity className="w-4 h-4 text-yellow-400" />,
    declining: <TrendingDown className="w-4 h-4 text-green-400" />,
  };

  const trendColor = {
    rising: 'text-red-400',
    stable: 'text-yellow-400',
    declining: 'text-green-400',
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      className="glass-card overflow-hidden"
    >
      {/* Header */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full p-4 flex items-center justify-between hover:bg-muted/10 transition-colors"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
            style={{ backgroundColor: `${color}20` }}
          >
            <Shield className="w-5 h-5" style={{ color }} />
          </div>
          <div className="text-left min-w-0">
            <h4 className="text-sm font-semibold text-foreground truncate">{analysis.disease}</h4>
            <p className="text-xs text-muted-foreground">
              {analysis.countriesAffected} countries • {formatNumber(analysis.currentCases)} cases
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center gap-1.5">
            {trendIcon[analysis.trendStatus]}
            <span className={`text-xs font-semibold uppercase ${trendColor[analysis.trendStatus]}`}>
              {analysis.trendStatus}
            </span>
          </div>
          <span
            className="text-lg font-mono font-bold"
            style={{ color }}
          >
            {analysis.riskBreakdown.total}
          </span>
          {expanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
        </div>
      </button>

      {/* Expanded content */}
      {expanded && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          transition={{ duration: 0.3 }}
          className="border-t border-border"
        >
          {/* Key Metrics Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-muted/5">
            <div className="text-center p-2 rounded-lg bg-background/50">
              <p className="text-lg font-mono font-bold text-foreground">{analysis.r0Estimate.toFixed(1)}</p>
              <p className="text-xs text-muted-foreground">R₀ Estimate</p>
              {analysis.r0Range && (
                <p className="text-xs text-primary font-mono">WHO: {analysis.r0Range}</p>
              )}
            </div>
            <div className="text-center p-2 rounded-lg bg-background/50">
              <p className="text-lg font-mono font-bold text-foreground">{formatNumber(analysis.predictedCases30d)}</p>
              <p className="text-xs text-muted-foreground">30-Day Forecast</p>
              {analysis.predictedCases30d > analysis.currentCases && (
                <p className="text-xs text-red-400 font-mono">
                  +{formatNumber(analysis.predictedCases30d - analysis.currentCases)}
                </p>
              )}
            </div>
            <div className="text-center p-2 rounded-lg bg-background/50">
              <p className="text-lg font-mono font-bold text-foreground">{analysis.cfr.toFixed(2)}%</p>
              <p className="text-xs text-muted-foreground">Case Fatality Rate</p>
            </div>
            <div className="text-center p-2 rounded-lg bg-background/50">
              <p className="text-lg font-mono font-bold text-foreground">{formatNumber(analysis.currentDeaths)}</p>
              <p className="text-xs text-muted-foreground">Total Deaths</p>
            </div>
          </div>

          {/* Risk Score Breakdown */}
          <div className="p-4 border-t border-border/50">
            <h5 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
              Risk Score Breakdown
            </h5>
            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-foreground">Case Scale</span>
                  <span className="text-muted-foreground font-mono">{analysis.riskBreakdown.breakdown.caseScale.method}</span>
                </div>
                <ScoreBar points={analysis.riskBreakdown.breakdown.caseScale.points} max={45} color="#ef4444" />
                <p className="text-xs text-muted-foreground mt-0.5">{analysis.riskBreakdown.breakdown.caseScale.description}</p>
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-foreground">CFR Impact</span>
                  <span className="text-muted-foreground font-mono">{analysis.riskBreakdown.breakdown.cfrImpact.method}</span>
                </div>
                <ScoreBar points={analysis.riskBreakdown.breakdown.cfrImpact.points} max={35} color="#f97316" />
                <p className="text-xs text-muted-foreground mt-0.5">{analysis.riskBreakdown.breakdown.cfrImpact.description}</p>
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-foreground">Growth Velocity</span>
                  <span className="text-muted-foreground font-mono">{analysis.riskBreakdown.breakdown.growthVelocity.method}</span>
                </div>
                <ScoreBar points={analysis.riskBreakdown.breakdown.growthVelocity.points} max={20} color="#eab308" />
                <p className="text-xs text-muted-foreground mt-0.5">{analysis.riskBreakdown.breakdown.growthVelocity.description}</p>
              </div>
            </div>
          </div>

          {/* Trend Reasoning */}
          <div className="p-4 border-t border-border/50">
            <h5 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
              Trend Analysis
            </h5>
            <div className={`p-3 rounded-lg border ${
              analysis.trendStatus === 'rising' ? 'border-red-500/20 bg-red-950/10' :
              analysis.trendStatus === 'declining' ? 'border-green-500/20 bg-green-950/10' :
              'border-yellow-500/20 bg-yellow-950/10'
            }`}>
              <div className="flex items-center gap-2 mb-1">
                {trendIcon[analysis.trendStatus]}
                <span className={`text-sm font-semibold uppercase ${trendColor[analysis.trendStatus]}`}>
                  {analysis.trendStatus}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">{analysis.trendReason}</p>
            </div>
          </div>

          {/* Methodology Steps */}
          <div className="p-4 border-t border-border/50">
            <h5 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <Beaker className="w-3.5 h-3.5" />
              Prediction Methodology
            </h5>
            <div className="space-y-2">
              {analysis.methodology.map((step, i) => (
                <div key={i} className="flex gap-2 text-xs">
                  <span className="text-primary font-mono shrink-0 mt-0.5">{i + 1}.</span>
                  <p className="text-muted-foreground">{step}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Top Affected Countries */}
          {analysis.topCountries.length > 0 && (
            <div className="p-4 border-t border-border/50">
              <h5 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5" />
                Most Affected Countries
              </h5>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {analysis.topCountries.map((c) => (
                  <div key={c.country} className="flex items-center justify-between p-2 rounded bg-muted/20 text-xs">
                    <span className="text-foreground">{c.country}</span>
                    <div className="flex gap-3 font-mono text-muted-foreground">
                      <span>{formatNumber(c.cases)} cases</span>
                      <span>{formatNumber(c.deaths)} deaths</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* R₀ Source */}
          <div className="p-3 border-t border-border/50 bg-muted/5">
            <p className="text-xs text-muted-foreground flex items-center gap-1.5">
              <Info className="w-3 h-3 shrink-0" />
              R₀ Source: {analysis.r0Source}
            </p>
          </div>
        </motion.div>
      )}
    </motion.div>
  );
};

/* ── Main Component ──────────────────────────────── */
const OutbreakAnalysis = () => {
  const { data, isLoading } = useOutbreakAnalysis();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-48 text-muted-foreground gap-2">
        <Loader2 className="w-5 h-5 animate-spin" />
        <span className="text-sm font-mono">Loading outbreak analysis…</span>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="glass-card p-8 text-center">
        <AlertTriangle className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
        <p className="text-sm text-muted-foreground">No analysis data available. Run the data pipeline first.</p>
      </div>
    );
  }

  const { analyses, systemMethodology } = data;

  return (
    <div className="space-y-6">
      {/* System Methodology Header */}
      <div className="glass-card p-5">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center">
            <BookOpen className="w-4 h-4 text-primary" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">{systemMethodology.title}</h3>
            <p className="text-xs text-muted-foreground">WHO-verified epidemiological analysis</p>
          </div>
        </div>
        <p className="text-xs text-muted-foreground leading-relaxed mb-4">
          {systemMethodology.description}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {systemMethodology.components.map((comp) => (
            <div key={comp.name} className="p-3 rounded-lg border border-border bg-muted/10">
              <h4 className="text-xs font-semibold text-primary mb-1">{comp.name}</h4>
              <p className="text-xs text-muted-foreground leading-relaxed">{comp.description}</p>
            </div>
          ))}
        </div>

        <div className="mt-4 pt-3 border-t border-border/50">
          <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Data Sources</h4>
          <div className="flex flex-wrap gap-2">
            {systemMethodology.dataSources.map((src) => (
              <span key={src} className="text-xs px-2 py-1 rounded bg-primary/10 text-primary font-mono">
                {src}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Outbreak Legend */}
      <div className="flex items-center gap-3 flex-wrap">
        <span className="text-xs text-muted-foreground font-mono">{analyses.length} diseases analyzed</span>
        <div className="flex gap-3">
          {(['critical', 'high', 'moderate', 'low'] as const).map((level) => (
            <div key={level} className="flex items-center gap-1">
              <div className="w-2 h-2 rounded-full" style={{ backgroundColor: getRiskColor(level) }} />
              <span className="text-xs text-muted-foreground capitalize">{level}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Disease Analysis Cards */}
      <div className="space-y-3">
        {analyses.map((analysis, index) => (
          <DiseaseCard key={analysis.disease} analysis={analysis} index={index} />
        ))}
      </div>
    </div>
  );
};

export default OutbreakAnalysis;
