import { createContext } from 'react';

export interface AgentProfile {
  id: string;
  agentId: string;
  name: string;
  email: string;
  role: 'admin' | 'manager' | 'agent';
  brandId?: string;
  brandName?: string;
  managerId?: string;
  phone?: string;
  department?: string;
  joiningDate?: string;
  modules?: string[];
  status: 'active' | 'inactive';
  createdAt: string;
}

export interface AgentContextType {
  currentAgent: AgentProfile | null;
  loading: boolean;
  isAgent: boolean;
  isManager: boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  accessibleModules: string[];
  refreshAgent: () => Promise<void>;
}

export const AgentContext = createContext<AgentContextType | undefined>(undefined);
