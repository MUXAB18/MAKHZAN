import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { api } from '../../lib/api';
import { useAppStore } from '../../stores/app-store';

export function useHealth() {
  const setApiStatus = useAppStore((state) => state.setApiStatus);
  const query = useQuery({ queryKey: ['health'], queryFn: () => api.health() });

  useEffect(() => {
    if (query.isSuccess) setApiStatus('online');
    else if (query.isError) setApiStatus('offline');
  }, [query.isSuccess, query.isError, setApiStatus]);

  return query;
}
