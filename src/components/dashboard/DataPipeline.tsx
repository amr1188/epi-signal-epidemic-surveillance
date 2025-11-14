import { useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Database, RefreshCw, CheckCircle, Clock, XCircle, Loader2,
  Globe, ExternalLink, Server, FileDown,
} from 'lucide-react';
import { usePipelineStatus } from '@/hooks/useEpiData';
import { api } from '@/services/api';
import { useQueryClient } from '@tanstack/react-query';

/* ── API Source Info ──────────────────────────────────────── */
const DATA_SOURCES = [
  {
    name: 'WHO – Disease Outbreak News (DON)',
    type: 'REST API (JSON)',
    url: 'https://www.who.int/api/hubs/diseaseoutbreaknews',
    icon: Globe,
    color: '#0ea5e9',
    description: 'Real-time disease outbreak news feed from WHO.',
  },
  {
    name: 'WHO – Global Health Observatory (GHO)',
    type: 'OData API',
    url: 'https://ghoapi.azureedge.net/api/{INDICATOR_CODE}',
    icon: Server,
    color: '#22c55e',
    description: 'Cholera, Measles, Tuberculosis, Malaria indicators.',
  },
  {
    name: 'Kaggle – COVID-19 Global Data',
    type: 'CSV (GitHub fallback)',
    url: 'https://raw.githubusercontent.com/datasets/covid-19/main/data/countries-aggregated.csv',
    icon: FileDown,
    color: '#f97316',
    description: 'Country-level aggregated COVID-19 cases and deaths.',
  },
];

const DataPipeline = () => {
  const { data: pipelineSteps, isLoading } = usePipelineStatus();
  const [isRunning, setIsRunning] = useState(false);
  const [runResult, setRunResult] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const runPipeline = useCallback(async () => {
    if (isRunning) return;
    setIsRunning(true);
    setRunResult(null);

    try {
      const result = await api.runPipeline();
      setRunResult(`✓ ${result.message} – ${result.timestamp}`);
      queryClient.invalidateQueries();
    } catch (err: any) {
      setRunResult(`✗ Pipeline failed: ${err.message}`);
    } finally {
      setIsRunning(false);
    }
  }, [isRunning, queryClient]);

  const steps = pipelineSteps ?? [];
  const completedCount = steps.filter((s) => s.status === 'complete').length;
  const totalProcessed = steps.reduce((sum, s) => sum + s.recordsProcessed, 0);

  const statusIcon = (status: string) => {
    switch (status) {
      case 'complete': return <CheckCircle className="w-5 h-5 risk-green" />;
      case 'running': return <RefreshCw className="w-5 h-5 text-primary animate-spin" />;
      case 'failed': return <XCircle className="w-5 h-5 risk-red" />;
      default: return <Clock className="w-5 h-5 text-muted-foreground" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* ── API Sources Info ── */}
      <div className="glass-card p-5">
        <div className="flex items-center gap-2 mb-4">
          <Globe className="w-4 h-4 text-primary" />
          <h3 className="text-sm font-semibold text-foreground">Data Sources & API Endpoints</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {DATA_SOURCES.map((src) => {
            const Icon = src.icon;
            return (
              <div
                key={src.name}
                className="p-4 rounded-lg border border-border bg-muted/20 hover:bg-muted/40 transition-colors"
              >
                <div className="flex items-center gap-2 mb-2">
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center"
                    style={{ backgroundColor: `${src.color}20` }}
                  >
                    <Icon className="w-4 h-4" style={{ color: src.color }} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-foreground truncate">{src.name}</p>
                    <p className="text-xs text-muted-foreground">{src.type}</p>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground mb-3">{src.description}</p>
                <div className="flex items-center gap-1 p-2 rounded bg-background/50 border border-border/50">
                  <code className="text-xs font-mono text-primary truncate flex-1">{src.url}</code>
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-shrink-0 text-muted-foreground hover:text-primary transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Pipeline Status ── */}
      <div className="glass-card p-5">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-primary" />
            <h3 className="text-sm font-semibold text-foreground">Ingestion Pipeline Runs</h3>
          </div>
          <button
            onClick={runPipeline}
            disabled={isRunning}
            className="flex items-center gap-1.5 text-xs text-primary hover:text-primary/80 transition-colors font-mono disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRunning ? 'animate-spin' : ''}`} />
            {isRunning ? 'Running…' : 'Re-run Pipeline'}
          </button>
        </div>

        {runResult && (
          <div className={`mb-4 p-3 rounded-lg text-xs font-mono ${runResult.startsWith('✓') ? 'bg-alert-green/10 text-alert-green' : 'bg-alert-red/10 text-alert-red'}`}>
            {runResult}
          </div>
        )}

        {isLoading ? (
          <div className="flex items-center justify-center h-32 text-muted-foreground gap-2">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span className="text-sm font-mono">Loading pipeline status…</span>
          </div>
        ) : steps.length === 0 ? (
          <div className="text-center text-sm text-muted-foreground py-8 font-mono">
            No pipeline runs yet. Click "Re-run Pipeline" to ingest data from WHO &amp; Kaggle.
          </div>
        ) : (
          <div className="space-y-3">
            {steps.map((step, index) => (
              <motion.div
                key={step.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.05 }}
                className={`flex items-center gap-4 p-3 rounded-lg border transition-colors
                  ${step.status === 'complete' ? 'border-alert-green/20 bg-alert-green/5' : ''}
                  ${step.status === 'running' ? 'border-primary/30 bg-primary/5 glow-border' : ''}
                  ${step.status === 'failed' ? 'border-alert-red/20 bg-alert-red/5' : ''}
                  ${step.status === 'pending' ? 'border-border bg-muted/20' : ''}
                `}
              >
                <div className="flex-shrink-0">
                  {statusIcon(step.status)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-foreground">{step.stepName}</p>
                    <span className={`text-xs px-1.5 py-0.5 rounded font-mono uppercase
                      ${step.source === 'who' ? 'bg-sky-500/20 text-sky-400' : 'bg-orange-500/20 text-orange-400'}`}>
                      {step.source}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground font-mono">
                    {step.recordsProcessed.toLocaleString()} records
                    {step.error && <span className="text-alert-red ml-2">• {step.error}</span>}
                  </p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-xs text-muted-foreground">
                    {step.finishedAt ? new Date(step.finishedAt).toLocaleTimeString() : step.status}
                  </p>
                  <p className="text-xs font-mono text-muted-foreground">
                    {step.durationSeconds ? `${step.durationSeconds}s` : '—'}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>
        )}

        {/* Pipeline Stats */}
        <div className="mt-6 grid grid-cols-3 gap-3">
          <div className="p-3 rounded-lg bg-muted/30 text-center">
            <p className="text-lg font-mono font-bold text-primary">
              {totalProcessed >= 1000000
                ? (totalProcessed / 1000000).toFixed(1) + 'M'
                : totalProcessed >= 1000
                  ? (totalProcessed / 1000).toFixed(1) + 'K'
                  : totalProcessed}
            </p>
            <p className="text-xs text-muted-foreground">Records Processed</p>
          </div>
          <div className="p-3 rounded-lg bg-muted/30 text-center">
            <p className="text-lg font-mono font-bold text-alert-green">
              {steps.length > 0 ? Math.round((completedCount / steps.length) * 100) : 0}%
            </p>
            <p className="text-xs text-muted-foreground">Success Rate</p>
          </div>
          <div className="p-3 rounded-lg bg-muted/30 text-center">
            <p className="text-lg font-mono font-bold text-alert-yellow">{steps.length}</p>
            <p className="text-xs text-muted-foreground">Pipeline Runs</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DataPipeline;
