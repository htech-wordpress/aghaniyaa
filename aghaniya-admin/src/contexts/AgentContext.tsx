import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { getDatabaseInstance, isSuperUser } from '@/lib/firebase';
import { ref, query, orderByChild, equalTo, get } from 'firebase/database';
import { getAuth, onAuthStateChanged, type User } from 'firebase/auth';
import { AgentContext, type AgentProfile, type AgentContextType } from './agent-context';

function resolveAccessibleModules(superUser: boolean, agent: AgentProfile | null): string[] {
  if (superUser) return ['*'];
  if (agent?.role === 'admin' && agent.modules) return agent.modules;
  if (agent?.role === 'manager') {
    return [
      'dashboard',
      'team_dashboard',
      'leads_manual',
      'leads_import',
      'leads_website',
      'leads_careers',
      'agents',
      'contact_manager',
    ];
  }
  if (agent?.role === 'agent') {
    return ['dashboard', 'my_leads', 'user_profile', 'contact_manager'];
  }
  return [];
}

export function AgentProvider({ children }: { children: ReactNode }) {
  const [currentAgent, setCurrentAgent] = useState<AgentProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [accessibleModules, setAccessibleModules] = useState<string[]>([]);

  const loadAgentByEmail = async (email: string): Promise<AgentProfile | null> => {
    const db = getDatabaseInstance();
    if (!db) return null;

    try {
      const agentsRef = ref(db, 'agents');
      const agentQuery = query(agentsRef, orderByChild('email'), equalTo(email));
      const agentSnap = await get(agentQuery);

      if (agentSnap.exists()) {
        let foundAgent: AgentProfile | null = null;
        agentSnap.forEach((childSnap) => {
          const data = childSnap.val() as Omit<AgentProfile, 'id'>;
          if (data.status === 'active') {
            foundAgent = { id: childSnap.key!, ...data };
          }
        });
        if (foundAgent) return foundAgent;
      }

      const adminsRef = ref(db, 'adminUsers');
      const adminQuery = query(adminsRef, orderByChild('email'), equalTo(email));
      const adminSnap = await get(adminQuery);

      if (adminSnap.exists()) {
        let foundAdmin: AgentProfile | null = null;
        adminSnap.forEach((childSnap) => {
          const data = childSnap.val() as Partial<AgentProfile> & { adminId?: string };
          if (data.status === 'active') {
            foundAdmin = {
              id: childSnap.key!,
              agentId: data.adminId || '',
              name: data.name || '',
              email: data.email || email,
              role: 'admin',
              brandId: data.brandId,
              brandName: data.brandName,
              modules: data.modules || [],
              status: 'active',
              createdAt: data.createdAt || '',
              phone: data.phone,
              department: data.department,
              joiningDate: data.joiningDate,
              managerId: data.managerId,
            };
          }
        });
        if (foundAdmin) return foundAdmin;
      }

      return null;
    } catch (error) {
      console.error('Error loading user profile:', error);
      return null;
    }
  };

  const syncUserSession = async (user: User | null) => {
    if (user?.email) {
      const superUser = await isSuperUser(user);
      setIsSuperAdmin(superUser);

      const agent = await loadAgentByEmail(user.email);
      setCurrentAgent(agent);
      setAccessibleModules(resolveAccessibleModules(superUser, agent));
    } else {
      setCurrentAgent(null);
      setIsSuperAdmin(false);
      setAccessibleModules([]);
    }
  };

  const refreshAgent = async () => {
    const auth = getAuth();
    await syncUserSession(auth.currentUser);
  };

  useEffect(() => {
    const auth = getAuth();
    const unsubscribe = onAuthStateChanged(auth, async (user: User | null) => {
      setLoading(true);
      await syncUserSession(user);
      setLoading(false);
    });

    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const value: AgentContextType = {
    currentAgent,
    loading,
    isAgent: currentAgent?.role === 'agent',
    isManager: currentAgent?.role === 'manager',
    isAdmin: currentAgent?.role === 'admin',
    isSuperAdmin,
    accessibleModules,
    refreshAgent,
  };

  return <AgentContext.Provider value={value}>{children}</AgentContext.Provider>;
}
