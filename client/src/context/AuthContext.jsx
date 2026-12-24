import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useContext } from 'react';
import { api } from '../api/client.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);
export const ME_KEY = ['me'];

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const { data, isPending, error, refetch } = useQuery({
    queryKey: ME_KEY,
    // Being signed out is a normal answer here, not a failure.
    queryFn: () => api.me().catch((err) => (err.status === 401 ? { user: null } : Promise.reject(err))),
    staleTime: Infinity,
  });

  const signIn = ({ user }) => {
    // Never show one person's cached data to the next. The "me" query itself is kept, because
    // this component is watching it and would miss the change if it were removed.
    queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== ME_KEY[0] });
    queryClient.setQueryData(ME_KEY, { user });
  };
  const signOut = async () => {
    await api.logout();
    signIn({ user: null });
  };

  return (
    <AuthContext value={{ user: data?.user ?? null, isPending, error, retry: refetch, signIn, signOut }}>
      {children}
    </AuthContext>
  );
}
