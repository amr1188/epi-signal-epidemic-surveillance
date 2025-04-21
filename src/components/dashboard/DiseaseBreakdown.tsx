import { Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
} from 'chart.js';
import { useDiseaseDistribution } from '@/hooks/useEpiData';
import { formatNumber } from '@/services/api';
import { Loader2 } from 'lucide-react';

ChartJS.register(ArcElement, Tooltip, Legend);

const DiseaseBreakdown = () => {
  const { data: diseaseDistribution, isLoading } = useDiseaseDistribution();
  const distData = diseaseDistribution ?? [];

  const data = {
    labels: distData.map((d) => d.name),
    datasets: [
      {
        data: distData.map((d) => d.value),
        backgroundColor: distData.map((d) => d.color + 'cc'),
        borderColor: distData.map((d) => d.color),
        borderWidth: 2,
        hoverOffset: 8,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '65%',
    plugins: {
      legend: {
        display: false,
      },
      tooltip: {
        backgroundColor: 'hsl(220, 18%, 10%)',
        borderColor: 'hsl(220, 14%, 18%)',
        borderWidth: 1,
        titleFont: { family: 'Inter', size: 13 },
        bodyFont: { family: 'JetBrains Mono', size: 12 },
        padding: 12,
        cornerRadius: 8,
        callbacks: {
          label: (ctx: any) => ` ${formatNumber(ctx.raw)} cases`,
        },
      },
    },
  };

  const total = distData.reduce((sum, d) => sum + d.value, 0);

  return (
    <div className="glass-card p-5 h-auto md:h-[380px]">
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-foreground">Disease Distribution</h3>
        <p className="text-xs text-muted-foreground font-mono">By total reported cases</p>
      </div>
      {isLoading ? (
        <div className="flex items-center justify-center h-[280px] text-muted-foreground gap-2">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span className="text-sm font-mono">Loading distribution…</span>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6 h-auto sm:h-[280px]">
          <div className="w-full sm:w-1/2 h-[180px] sm:h-full relative">
            <Doughnut data={data} options={options} />
            <div className="absolute inset-0 flex items-center justify-center flex-col pointer-events-none">
              <span className="text-2xl font-mono font-bold text-foreground">{formatNumber(total)}</span>
              <span className="text-xs text-muted-foreground">Total</span>
            </div>
          </div>
          <div className="w-full sm:w-1/2 space-y-3">
            {distData.map((d) => (
              <div key={d.name} className="flex items-center gap-2">
                <div
                  className="w-3 h-3 rounded-full flex-shrink-0"
                  style={{ backgroundColor: d.color }}
                />
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-foreground truncate">{d.name}</p>
                  <p className="text-xs text-muted-foreground font-mono">{formatNumber(d.value)}</p>
                </div>
                <span className="text-xs font-mono text-muted-foreground">
                  {total > 0 ? ((d.value / total) * 100).toFixed(1) : 0}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default DiseaseBreakdown;
