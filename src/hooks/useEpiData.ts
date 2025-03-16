/**
 * Custom hooks – centralised data fetching for all dashboard components.
 * Uses TanStack React Query (already in deps).
 */

import { useQuery } from '@tanstack/react-query';
import { api } from '@/services/api';

export function useOutbreaks(params?: { riskLevel?: string; source?: string }) {
    return useQuery({
        queryKey: ['outbreaks', params?.riskLevel, params?.source],
        queryFn: () => api.getOutbreaks(params),
        staleTime: 60_000,
        retry: 2,
    });
}

export function useGlobalStats(source?: string) {
    return useQuery({
        queryKey: ['globalStats', source],
        queryFn: () => api.getStats(source),
        staleTime: 60_000,
        retry: 2,
    });
}

export function useTrends() {
    return useQuery({
        queryKey: ['trends'],
        queryFn: api.getTrends,
        staleTime: 60_000,
        retry: 2,
    });
}

export function useDiseaseDistribution() {
    return useQuery({
        queryKey: ['diseaseDistribution'],
        queryFn: api.getDiseaseDistribution,
        staleTime: 60_000,
        retry: 2,
    });
}

export function useVelocity() {
    return useQuery({
        queryKey: ['velocity'],
        queryFn: api.getVelocity,
        staleTime: 60_000,
        retry: 2,
    });
}

export function usePipelineStatus() {
    return useQuery({
        queryKey: ['pipeline'],
        queryFn: api.getPipelineStatus,
        staleTime: 30_000,
        retry: 2,
    });
}

export function useForecast() {
    return useQuery({
        queryKey: ['forecast'],
        queryFn: api.getForecast,
        staleTime: 60_000,
        retry: 2,
    });
}

export function useOutbreakAnalysis() {
    return useQuery({
        queryKey: ['outbreakAnalysis'],
        queryFn: api.getOutbreakAnalysis,
        staleTime: 60_000,
        retry: 2,
    });
}
