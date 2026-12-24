import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client.js';

/** True after `npm run demo`, or when the server runs with DEMO_MODE. */
export function useDemo() {
  const { data } = useQuery({ queryKey: ['health'], queryFn: api.health, staleTime: Infinity });
  return Boolean(data?.demo);
}
