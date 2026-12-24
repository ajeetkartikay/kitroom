import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useToast } from '../context/ToastContext.jsx';

/** Fetches everything on screen again, except who is signed in. */
export const refreshAll = (queryClient) =>
  queryClient.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'me' });

/** Listens to /api/events, so changes made by other people appear without a reload. */
export function useLiveUpdates() {
  const queryClient = useQueryClient();
  const notify = useToast();

  useEffect(() => {
    const events = new EventSource('/api/events');
    let wasOffline = false;
    events.addEventListener('change', () => refreshAll(queryClient));
    events.addEventListener('notice', (e) => notify(JSON.parse(e.data).message));
    events.onerror = () => { wasOffline = true; };
    events.onopen = () => {
      if (wasOffline) refreshAll(queryClient); // catch up on anything missed
      wasOffline = false;
    };
    return () => events.close();
  }, [queryClient, notify]);
}
