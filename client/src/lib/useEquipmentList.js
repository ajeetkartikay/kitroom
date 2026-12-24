import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useDeferredValue, useState } from 'react';
import { api } from '../api/client.js';

/** Filters, page and results for an equipment list. Changing a filter goes back to page 1. */
export function useEquipmentList() {
  const [filters, setFilters] = useState({ search: '', category: '', inStock: false, page: 1 });
  const params = useDeferredValue(filters);
  const query = useQuery({
    queryKey: ['equipment', params],
    queryFn: () => api.equipment(params),
    placeholderData: keepPreviousData, // keep the old list on screen while typing
  });
  const setFilter = (change) => setFilters((f) => ({ ...f, page: 1, ...change }));
  return { filters, setFilter, query };
}
