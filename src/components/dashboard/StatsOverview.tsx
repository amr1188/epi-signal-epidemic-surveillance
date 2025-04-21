import { Skull, Heart, Activity, Globe, Loader2 } from 'lucide-react';
import { useGlobalStats } from '@/hooks/useEpiData';
import { formatNumber } from '@/services/api';
import { useSourceFilter } from '@/contexts/SourceFilterContext';

const StatsOverview = () => {
  const { sourceParam } = useSourceFilter();
  const { data: globalStats, isLoading, isError } = useGlobalStats(sourceParam);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-32 text-muted-foreground gap-2">
        <Loader2 className="w-5 h-5 animate-spin" />
        <span className="text-sm font-mono">Loading statistics…</span>
      </div>
    );
  }

  if (isError || !globalStats) {
    return (
      <div className="flex items-center justify-center h-32 text-destructive text-sm font-mono">
        Failed to load stats – check that the backend is running.
      </div>
    );
  }

  const stats = [
    {
      label: 'Total Cases',
      value: globalStats.totalCases,
      icon: Activity,
      change: 'Tracked',
      colorClass: 'risk-red',
      bgClass: 'bg-alert-red/10',
      borderClass: 'border-alert-red/20',
    },
    {
      label: 'Total Deaths',
      value: globalStats.totalDeaths,
      icon: Skull,
      change: 'Monitored',
      colorClass: 'risk-orange',
      bgClass: 'bg-alert-orange/10',
      borderClass: 'border-alert-orange/20',
    },
    {
      label: 'Recovered',
      value: globalStats.totalRecovered,
      icon: Heart,
      change: 'Reported',
      colorClass: 'risk-green',
      bgClass: 'bg-alert-green/10',
      borderClass: 'border-alert-green/20',
    },
    {
      label: 'Active Outbreaks',
      value: globalStats.activeOutbreaks,
      icon: Globe,
      change: `${globalStats.countriesAffected} countries`,
      colorClass: 'risk-yellow',
      bgClass: 'bg-alert-yellow/10',
      borderClass: 'border-alert-yellow/20',
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {stats.map((stat, index) => {
        const Icon = stat.icon;
        return (
          <div
            key={stat.label}
            className={`glass-card p-5 border ${stat.borderClass}`}
          >
            <div className="flex items-start justify-between mb-3">
              <div className={`p-2.5 rounded-lg ${stat.bgClass}`}>
                <Icon className={`w-5 h-5 ${stat.colorClass}`} />
              </div>
              <div className={`flex items-center gap-1 text-xs font-mono ${stat.colorClass}`}>
                <Activity className="w-3 h-3" />
                {stat.change}
              </div>
            </div>
            <p className={`stat-value ${stat.colorClass}`}>
              {formatNumber(stat.value)}
            </p>
            <p className="text-sm text-muted-foreground mt-1">{stat.label}</p>
          </div>
        );
      })}
    </div>
  );
};

export default StatsOverview;
