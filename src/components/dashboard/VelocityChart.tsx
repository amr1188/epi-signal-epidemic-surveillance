import { Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend,
} from 'chart.js';
import { useVelocity } from '@/hooks/useEpiData';
import { Loader2 } from 'lucide-react';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

const DISEASE_COLORS: Record<string, { bg: string; border: string }> = {
  covid: { bg: 'hsla(0, 72%, 51%, 0.7)', border: 'hsl(0, 72%, 51%)' },
  dengue: { bg: 'hsla(25, 95%, 53%, 0.7)', border: 'hsl(25, 95%, 53%)' },
  mpox: { bg: 'hsla(45, 93%, 47%, 0.7)', border: 'hsl(45, 93%, 47%)' },
  cholera: { bg: 'hsla(199, 89%, 48%, 0.7)', border: 'hsl(199, 89%, 48%)' },
};

const FALLBACK_COLORS = [
  { bg: 'hsla(142, 71%, 45%, 0.7)', border: 'hsl(142, 71%, 45%)' },
  { bg: 'hsla(270, 60%, 55%, 0.7)', border: 'hsl(270, 60%, 55%)' },
  { bg: 'hsla(330, 80%, 55%, 0.7)', border: 'hsl(330, 80%, 55%)' },
];

const VelocityChart = () => {
  const { data: velocityData, isLoading } = useVelocity();

  // Dynamically build datasets from whatever keys the API returns
  const labels = (velocityData ?? []).map((d) => d.date as string);
  const diseaseKeys = velocityData && velocityData.length > 0
    ? Object.keys(velocityData[0]).filter((k) => k !== 'date')
    : [];

  let fallbackIdx = 0;
  const datasets = diseaseKeys.map((key) => {
    const colors = DISEASE_COLORS[key] ?? FALLBACK_COLORS[fallbackIdx++ % FALLBACK_COLORS.length];
    return {
      label: key.charAt(0).toUpperCase() + key.slice(1),
      data: (velocityData ?? []).map((d) => Number(d[key]) || 0),
      backgroundColor: colors.bg,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 4,
    };
  });

  const chartData = { labels, datasets };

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
          pointStyle: 'rect',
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
        grid: { display: false },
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
            if (value >= 1000) return (value / 1000).toFixed(0) + 'K';
            return value;
          },
        },
      },
    },
  };

  return (
    <div className="glass-card p-5 h-[380px]">
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-foreground">Disease Distribution by Country</h3>
        <p className="text-xs text-muted-foreground font-mono">Top diseases • Cases by most affected countries</p>
      </div>
      <div className="h-[290px] relative">
        {isLoading ? (
          <div className="flex items-center justify-center h-full text-muted-foreground gap-2">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span className="text-sm font-mono">Loading velocity…</span>
          </div>
        ) : (
          <Bar data={chartData} options={options} />
        )}
      </div>
    </div>
  );
};

export default VelocityChart;
