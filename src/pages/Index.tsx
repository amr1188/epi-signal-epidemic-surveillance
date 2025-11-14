import { useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Menu, RefreshCw, CheckCircle, XCircle } from 'lucide-react';
import DashboardSidebar from '@/components/dashboard/DashboardSidebar';
import StatsOverview from '@/components/dashboard/StatsOverview';
import WorldMap from '@/components/dashboard/WorldMap';
import TrendChart from '@/components/dashboard/TrendChart';
import VelocityChart from '@/components/dashboard/VelocityChart';
import RiskCards from '@/components/dashboard/RiskCards';
import OutbreakTable from '@/components/dashboard/OutbreakTable';
import DiseaseBreakdown from '@/components/dashboard/DiseaseBreakdown';
import DataPipeline from '@/components/dashboard/DataPipeline';
import OutbreakAnalysis from '@/components/dashboard/OutbreakAnalysis';
import { ForecastTicker } from '@/components/dashboard/ForecastTicker';
import { useOutbreaks } from '@/hooks/useEpiData';
import { api, getRiskColor } from '@/services/api';
import { useQueryClient } from '@tanstack/react-query';
import { useSourceFilter, type DataSource } from '@/contexts/SourceFilterContext';

const SOURCE_OPTIONS: { value: DataSource; label: string; color: string }[] = [
  { value: 'all', label: 'All Sources', color: 'hsl(var(--primary))' },
  { value: 'who', label: 'WHO', color: '#0ea5e9' },
  { value: 'kaggle', label: 'Kaggle', color: '#f97316' },
];

const Index = () => {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { source, setSource, sourceParam } = useSourceFilter();
  const { data: outbreaks } = useOutbreaks(sourceParam ? { source: sourceParam } : undefined);
  const queryClient = useQueryClient();

  // Fetch-data button state
  const [isFetching, setIsFetching] = useState(false);
  const [fetchStatus, setFetchStatus] = useState<'idle' | 'success' | 'error'>('idle');

  const handleFetchData = useCallback(async () => {
    if (isFetching) return;
    setIsFetching(true);
    setFetchStatus('idle');
    try {
      await api.runPipeline();
      setFetchStatus('success');
      queryClient.invalidateQueries();
      setTimeout(() => setFetchStatus('idle'), 4000);
    } catch {
      setFetchStatus('error');
      setTimeout(() => setFetchStatus('idle'), 4000);
    } finally {
      setIsFetching(false);
    }
  }, [isFetching, queryClient]);

  const tabTitles: Record<string, string> = {
    dashboard: 'Command Center',
    map: 'Global Surveillance Map',
    analytics: 'Analytics & Trends',
    outbreaks: 'Outbreak Registry',
    analysis: 'Outbreak Analysis',
    risk: 'Predictive Risk Engine',
    pipeline: 'Data Ingestion Pipeline',
  };

  const allOutbreaks = outbreaks ?? [];
  const criticalOutbreaks = allOutbreaks.filter(
    (o) => o.riskLevel === 'critical' || o.riskLevel === 'high'
  );

  const lastUpdated = allOutbreaks.length > 0
    ? new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZoneName: 'short' })
    : 'No data yet';

  return (
    <div className="min-h-screen bg-background">
      <DashboardSidebar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        isOpen={sidebarOpen}
        onToggle={() => setSidebarOpen(!sidebarOpen)}
      />

      {/* Main Content */}
      <main className="lg:ml-64 min-h-screen">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 border-b border-border bg-background/80 backdrop-blur-xl">
          <div className="flex items-center justify-between px-4 md:px-6 py-3 gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden flex-shrink-0 p-2 rounded-lg hover:bg-muted transition-colors"
              >
                <Menu className="w-5 h-5 text-foreground" />
              </button>
              <div className="min-w-0">
                <h2 className="text-base md:text-lg font-semibold text-foreground truncate">
                  {tabTitles[activeTab]}
                </h2>
                <p className="text-xs text-muted-foreground font-mono hidden sm:block">
                  Last updated: {lastUpdated}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {/* ──── Source Filter Toggle ──── */}
              <div className="hidden sm:flex items-center rounded-lg border border-border bg-muted/30 p-0.5">
                {SOURCE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setSource(opt.value)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all duration-200
                      ${source === opt.value
                        ? 'bg-background shadow-sm text-foreground'
                        : 'text-muted-foreground hover:text-foreground'
                      }`}
                    style={source === opt.value ? { borderBottom: `2px solid ${opt.color}` } : {}}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {/* ──── Fetch Data Button ──── */}
              <button
                onClick={handleFetchData}
                disabled={isFetching}
                className="flex items-center gap-2 px-4 py-2 rounded-lg
                  bg-primary text-primary-foreground
                  hover:bg-primary/90 active:scale-[0.97]
                  disabled:opacity-60 disabled:cursor-not-allowed
                  transition-all duration-200 text-sm font-medium shadow-md"
              >
                {fetchStatus === 'success' ? (
                  <CheckCircle className="w-4 h-4 text-green-300" />
                ) : fetchStatus === 'error' ? (
                  <XCircle className="w-4 h-4 text-red-300" />
                ) : (
                  <RefreshCw className={`w-4 h-4 ${isFetching ? 'animate-spin' : ''}`} />
                )}
                {isFetching ? 'Fetching…' : fetchStatus === 'success' ? 'Updated!' : fetchStatus === 'error' ? 'Failed' : 'Fetch Data'}
              </button>
            </div>
          </div>
        </header>

        {/* Forecast Ticker — always visible below the header, full width */}
        <ForecastTicker />

        {/* Content Area */}
        <div className="p-4 md:p-6">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
          >
            {/* Dashboard — Command Center */}
            {activeTab === 'dashboard' && (
              <div className="space-y-4">
                <StatsOverview />
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                  <div className="lg:col-span-8 flex flex-col h-[500px] lg:h-[600px]">
                    <WorldMap />
                  </div>
                  <div className="lg:col-span-4 flex flex-col h-[500px] lg:h-[600px]">
                    <RiskCards />
                  </div>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <TrendChart />
                  <VelocityChart />
                </div>
              </div>
            )}

            {/* Map */}
            {activeTab === 'map' && (
              <div className="h-[calc(100vh-8rem)]">
                <WorldMap />
              </div>
            )}

            {/* Analytics */}
            {activeTab === 'analytics' && (
              <div className="space-y-4 md:space-y-6">
                <TrendChart />
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 md:gap-6">
                  <VelocityChart />
                  <DiseaseBreakdown />
                </div>
              </div>
            )}

            {/* Outbreaks */}
            {activeTab === 'outbreaks' && (
              <div className="space-y-4 md:space-y-6">
                <div className="flex items-center gap-4 flex-wrap">
                  <div className="glass-card px-4 py-2.5 flex items-center gap-3">
                    <span className="text-2xl font-mono font-bold text-foreground">{allOutbreaks.length}</span>
                    <span className="text-sm text-muted-foreground">Active Outbreaks Tracked</span>
                  </div>
                  <div className="glass-card px-4 py-2.5 flex items-center gap-3">
                    <span className="text-2xl font-mono font-bold text-destructive">{criticalOutbreaks.length}</span>
                    <span className="text-sm text-muted-foreground">Critical / High Risk</span>
                  </div>
                  {source !== 'all' && (
                    <div className="glass-card px-4 py-2.5 flex items-center gap-3">
                      <span className="text-sm font-mono font-semibold" style={{ color: source === 'who' ? '#0ea5e9' : '#f97316' }}>
                        {source.toUpperCase()}
                      </span>
                      <span className="text-sm text-muted-foreground">Filter Active</span>
                    </div>
                  )}
                </div>
                <OutbreakTable />
              </div>
            )}

            {/* Outbreak Analysis */}
            {activeTab === 'analysis' && (
              <div className="space-y-4 md:space-y-6">
                <OutbreakAnalysis />
              </div>
            )}

            {/* Risk Engine */}
            {activeTab === 'risk' && (
              <div className="space-y-4 md:space-y-6">
                <RiskCards />
                <div className="glass-card overflow-hidden">
                  <div className="p-5 border-b border-border">
                    <h3 className="text-sm font-semibold text-foreground">Critical & High Risk Outbreaks</h3>
                    <p className="text-xs text-muted-foreground font-mono">
                      {criticalOutbreaks.length} outbreaks requiring immediate attention
                    </p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border bg-muted/30">
                          <th className="text-left p-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Disease</th>
                          <th className="text-left p-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Country</th>
                          <th className="text-right p-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Cases</th>
                          <th className="text-right p-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Growth</th>
                          <th className="text-center p-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Risk Score</th>
                          <th className="text-center p-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Source</th>
                          <th className="text-center p-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Level</th>
                        </tr>
                      </thead>
                      <tbody>
                        {criticalOutbreaks
                          .sort((a, b) => b.riskScore - a.riskScore)
                          .map((outbreak) => {
                            const color = outbreak.riskLevel === 'critical' ? 'hsl(var(--alert-red))' : 'hsl(var(--alert-orange))';
                            const srcColor = outbreak.source === 'who' ? '#0ea5e9' : '#f97316';
                            return (
                              <tr key={outbreak.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                                <td className="p-3 font-medium text-foreground">{outbreak.disease}</td>
                                <td className="p-3 text-muted-foreground">{outbreak.country}</td>
                                <td className="p-3 text-right font-mono text-foreground">{outbreak.cases.toLocaleString()}</td>
                                <td className="p-3 text-right font-mono text-xs" style={{ color }}>
                                  +{outbreak.growthRate}%
                                </td>
                                <td className="p-3 text-center font-mono font-bold" style={{ color }}>
                                  {outbreak.riskScore}
                                </td>
                                <td className="p-3 text-center">
                                  <span
                                    className="inline-block px-2 py-0.5 rounded text-xs font-mono uppercase"
                                    style={{ backgroundColor: `${srcColor}20`, color: srcColor }}
                                  >
                                    {outbreak.source}
                                  </span>
                                </td>
                                <td className="p-3 text-center">
                                  <span
                                    className="inline-block px-2.5 py-1 rounded-full text-xs font-semibold uppercase tracking-wider"
                                    style={{ backgroundColor: `${color}20`, color }}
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
              </div>
            )}

            {/* Pipeline */}
            {activeTab === 'pipeline' && (
              <div className="space-y-4 md:space-y-6">
                <DataPipeline />
              </div>
            )}
          </motion.div>
        </div>
      </main>
    </div>
  );
};

export default Index;
