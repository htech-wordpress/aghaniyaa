import { useContext } from 'react';
import { ConfigContext } from '@/contexts/config-context';

export function useConfig() {
  return useContext(ConfigContext);
}
