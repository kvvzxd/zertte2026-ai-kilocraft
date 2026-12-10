import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError, type Me, type PublicConfig, type SchemeSummary } from './api';

export function useMe() {
  return useQuery({
    queryKey: ['me'],
    queryFn: async () => {
      try {
        return await api<Me>('/api/me');
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return null;
        throw e;
      }
    },
    staleTime: 30_000,
  });
}

export function useConfig() {
  return useQuery({ queryKey: ['config'], queryFn: () => api<PublicConfig>('/api/config'), staleTime: Infinity });
}

export type LessonSummary = Omit<SchemeSummary, 'title' | 'summary'> & { title: string; summary: string; done: boolean; best_score: number | null };

export function useSchemes(enabled = true) {
  return useQuery({ queryKey: ['schemes'], queryFn: () => api<LessonSummary[]>('/api/lessons'), enabled, staleTime: 60_000 });
}

/** `count` comes with the single 'missed' item: how many missed messages it stands for. */
export type InboxItem = { id: string; state: 'new' | 'missed'; title: string; body: string; sent_at: string; count?: number };

export function useInbox() {
  return useQuery({ queryKey: ['inbox'], queryFn: () => api<InboxItem[]>('/api/attacks/inbox'), refetchInterval: 20_000 });
}

/** Mutations that return the fresh profile bundle update the `me` cache in place. */
export function useProfileMutation<V>(fn: (vars: V) => Promise<Omit<Me, 'user'>>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (data) => qc.setQueryData<Me | null>(['me'], (old) => (old ? { ...old, ...data } : old)),
  });
}
