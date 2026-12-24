import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from '../context/ToastContext.jsx';
import { refreshAll } from './useLiveUpdates.js';

/**
 * A change on the server. Afterwards every list is fetched again, even on failure, because
 * a failure such as "already issued" means the screen was out of date.
 */
export function useAction(mutationFn, { success, onSuccess, toastErrors = true } = {}) {
  const queryClient = useQueryClient();
  const notify = useToast();
  return useMutation({
    mutationFn,
    onSuccess: (data) => {
      if (success) notify(success);
      onSuccess?.(data);
    },
    onError: (err) => toastErrors && notify(err.message, true),
    onSettled: () => refreshAll(queryClient),
  });
}
