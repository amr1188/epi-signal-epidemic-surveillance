import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend,
} from 'chart.js';
import { useTrends } from '@/hooks/useEpiData';
import { Loader2 } from 'lucide-react';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip, Legend);

const TrendChart = () => {
  const { data: trendData, isLoading } = useTrends();

  const chartData = {
    labels: (trendData ?? []).map((d) => d.date),
    datasets: [
      {
        label: 'Cases',
        data: (trendData ?? []).map((d) => d.cases),
        borderColor: 'hsl(0, 72%, 51%)',
        backgroundColor: 'hsla(0, 72%, 51%, 0.1)',
        fill: true,
        tension: 0.4,
        pointRadius: 4,
        pointBackgroundColor: 'hsl(0, 72%, 51%)',
        borderWidth: 2,
      },
      {
        label: 'Recovered',
        data: (trendData ?? []).map((d) => d.recovered),
        borderColor: 'hsl(142, 71%, 45%)',
        backgroundColor: 'hsla(142, 71%, 45%, 0.1)',
        fill: true,
        tension: 0.4,
        pointRadius: 4,
        pointBackgroundColor: 'hsl(142, 71%, 45%)',
        borderWidth: 2,
      },
      {
        label: 'Deaths',
        data: (trendData ?? []).map((d) => d.deaths),
        borderColor: 'hsl(25, 95%, 53%)',
        backgroundColor: 'hsla(25, 95%, 53%, 0.1)',
        fill: true,
        tension: 0.4,
        pointRadius: 4,
        pointBackgroundColor: 'hsl(25, 95%, 53%)',
        borderWidth: 2,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top' as const,
        labels: {
          color: 'hsl(215, 12%, 55%)',
          font: { family: 'JetBrains Mono', size: 11 },
          usePointStyle: true,
          pointStyle: 'circle',
        },
      },
      tooltip: {
        backgroundColor: 'hsl(220, 18%, 10%)',
        borderColor: 'hsl(220, 14%, 18%)',
        borderWidth: 1,
        titleFont: { family: 'Inter', size: 13 },
        bodyFont: { family: 'JetBrains Mono', size: 12 },
        padding: 12,
        cornerRadius: 8,
      },
    },
    scales: {
      x: {
        grid: { color: 'hsla(220, 14%, 18%, 0.5)', drawBorder: false },
        ticks: {
          color: 'hsl(215, 12%, 55%)',
          font: { family: 'JetBrains Mono', size: 10 },
        },
      },
      y: {
        grid: { color: 'hsla(220, 14%, 18%, 0.5)', drawBorder: false },
        ticks: {
          color: 'hsl(215, 12%, 55%)',
          font: { family: 'JetBrains Mono', size: 10 },
          callback: (value: any) => {
            if (value >= 1000000) return (value / 1000000).toFixed(1) + 'M';
            if (value >= 1000) return (value / 1000).toFixed(0) + 'K';
            return value;
          },
        },
      },
    },
    interaction: {
      intersect: false,
      mode: 'index' as const,
    },
  };

  return (
    <div className="glass-card p-5 h-[380px]">
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-foreground">Global Infection Trends</h3>
        <p className="text-xs text-muted-foreground font-mono">7-month aggregated data • WHO + Kaggle sources</p>
      </div>
      <div className="h-[290px] relative">
        {isLoading ? (
          <div className="flex items-center justify-center h-full text-muted-foreground gap-2">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span className="text-sm font-mono">Loading trends…</span>
          </div>
        ) : (
          <Line data={chartData} options={options} />
        )}
      </div>
    </div>
  );
};

export default TrendChart;
