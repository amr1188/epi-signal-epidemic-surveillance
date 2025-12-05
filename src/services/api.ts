/**
 * Epi-Signal API Service
 * Fetches data from the Python/FastAPI backend.
 *
 * By default requests go to the same origin (""), which works both behind the
 * Vite dev proxy and when FastAPI serves the built SPA. Set VITE_API_URL to
 * point at a different backend host.
 */

const API_BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');

async function apiFetch<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`);
  if (!res.ok) throw new Error(`API ${path} returned ${res.status}`);
  return res.json() as Promise<T>;
}

async function apiPost<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, { method: 'POST' });
  if (!res.ok) throw new Error(`API POST ${path} returned ${res.status}`);
  return res.json() as Promise<T>;
}

/* ── Types (matching backend JSON) ─────────────────────────── */

export interface OutbreakData {
  id: string;
  disease: string;
  country: string;
  region: string;
  iso_code: string | null;
  lat: number;
  lng: number;
  cases: number;
  deaths: number;
  recovered: number;
  riskScore: number;
  riskLevel: 'critical' | 'high' | 'moderate' | 'low';
  growthRate: number;
  source: string;
  cfr?: number;
  r0Estimate?: number;
  predictedCases30d?: number;
  trendStatus?: 'rising' | 'stable' | 'declining';
  lastUpdated: string;
}

export interface ForecastAlert {
  id: string;
  disease: string;
  country: string;
  cases: number;
  predictedCases30d: number;
  r0Estimate: number;
  trendStatus: 'rising' | 'stable' | 'declining';
  methodNote: string;
}

export interface RiskBreakdownComponent {
  points: number;
  maxPoints: number;
  method: string;
  description: string;
}

export interface DiseaseAnalysis {
  disease: string;
  currentCases: number;
  currentDeaths: number;
  cfr: number;
  r0Estimate: number;
  r0Source: string;
  r0Range: string | null;
  predictedCases30d: number;
  trendStatus: 'rising' | 'stable' | 'declining';
  trendReason: string;
  methodology: string[];
  countriesAffected: number;
  topCountries: { country: string; cases: number; deaths: number }[];
  riskBreakdown: {
    total: number;
    breakdown: {
      caseScale: RiskBreakdownComponent;
      cfrImpact: RiskBreakdownComponent;
      growthVelocity: RiskBreakdownComponent;
    };
    level: string;
    levelThresholds: Record<string, string>;
  };
  dataSources: string[];
}

export interface MethodologyComponent {
  name: string;
  description: string;
}

export interface OutbreakAnalysisResponse {
  analyses: DiseaseAnalysis[];
  systemMethodology: {
    title: string;
    description: string;
    components: MethodologyComponent[];
    dataSources: string[];
  };
}

export interface GlobalStats {
  totalCases: number;
  totalDeaths: number;
  totalRecovered: number;
  activeOutbreaks: number;
  countriesAffected: number;
  avgRiskScore: number;
}

export interface TrendData {
  date: string;
  cases: number;
  deaths: number;
  recovered: number;
}

export interface DiseaseDistItem {
  name: string;
  value: number;
  color: string;
}

export interface PipelineStep {
  id: number;
  source: string;
  stepName: string;
  status: 'complete' | 'running' | 'failed' | 'pending';
  recordsProcessed: number;
  durationSeconds: number | null;
  error: string | null;
  startedAt: string | null;
  finishedAt: string | null;
}

/* ── API functions ─────────────────────────────────────────── */

export const api = {
  getOutbreaks: (params?: { riskLevel?: string; source?: string }) => {
    const searchParams = new URLSearchParams();
    if (params?.riskLevel) searchParams.set('risk_level', params.riskLevel);
    if (params?.source) searchParams.set('source', params.source);
    const qs = searchParams.toString();
    return apiFetch<OutbreakData[]>(`/api/outbreaks${qs ? `?${qs}` : ''}`);
  },

  getStats: (source?: string) =>
    apiFetch<GlobalStats>(`/api/stats${source ? `?source=${source}` : ''}`),

  getTrends: () => apiFetch<TrendData[]>('/api/trends'),

  getDiseaseDistribution: () =>
    apiFetch<DiseaseDistItem[]>('/api/disease-distribution'),

  getVelocity: () => apiFetch<Record<string, any>[]>('/api/velocity'),

  getPipelineStatus: () => apiFetch<PipelineStep[]>('/api/pipeline'),

  runPipeline: () =>
    apiPost<{ who: any; kaggle: any; message: string; timestamp: string }>(
      '/api/pipeline/run'
    ),

  getForecast: () => apiFetch<ForecastAlert[]>('/api/forecast'),

  getOutbreakAnalysis: () =>
    apiFetch<OutbreakAnalysisResponse>('/api/outbreak-analysis'),
};

/* ── Helper functions (moved from mockData.ts) ─────────────── */

export function getRiskColor(level: string): string {
  switch (level) {
    case 'critical': return 'hsl(0, 72%, 51%)';
    case 'high': return 'hsl(25, 95%, 53%)';
    case 'moderate': return 'hsl(45, 93%, 47%)';
    case 'low': return 'hsl(142, 71%, 45%)';
    default: return 'hsl(199, 89%, 48%)';
  }
}

export function getRiskBgClass(level: string): string {
  switch (level) {
    case 'critical': return 'bg-risk-red';
    case 'high': return 'bg-risk-orange';
    case 'moderate': return 'bg-risk-yellow';
    case 'low': return 'bg-risk-green';
    default: return 'bg-primary';
  }
}

export function getRiskTextClass(level: string): string {
  switch (level) {
    case 'critical': return 'risk-red';
    case 'high': return 'risk-orange';
    case 'moderate': return 'risk-yellow';
    case 'low': return 'risk-green';
    default: return 'text-primary';
  }
}

export function formatNumber(num: number): string {
  if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
  if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
  return num.toString();
}
