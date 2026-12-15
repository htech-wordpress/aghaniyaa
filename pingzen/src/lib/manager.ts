import { child, get, ref } from 'firebase/database';
import { getDatabaseInstance } from './firebase';

export interface ManagerInfo {
  id: string;
  name?: string;
  email?: string;
  phone?: string;
  agentId?: string;
  department?: string;
  role?: string;
}

interface RawManagerRecord {
  name?: string;
  email?: string;
  phone?: string;
  agentId?: string;
  adminId?: string;
  department?: string;
  role?: string;
  brandId?: string;
}

/**
 * Resolve a reporting manager by RTDB push key or human-readable Agent/Admin ID
 * across `agents`, `adminUsers`, and legacy `admins` without unindexed RTDB queries.
 */
export async function resolveManagerInfo(
  managerId: string,
  brandId?: string
): Promise<ManagerInfo | null> {
  const db = getDatabaseInstance();
  if (!db || !managerId.trim()) return null;

  const root = ref(db);
  const [agentRes, adminUserRes, legacyAdminRes] = await Promise.allSettled([
    get(child(root, `agents/${managerId}`)),
    get(child(root, `adminUsers/${managerId}`)),
    get(child(root, `admins/${managerId}`)),
  ]);

  if (agentRes.status === 'fulfilled' && agentRes.value.exists()) {
    const val = agentRes.value.val() as RawManagerRecord;
    return {
      id: agentRes.value.key!,
      name: val.name,
      email: val.email,
      phone: val.phone,
      agentId: val.agentId,
      department: val.department,
      role: val.role || 'manager',
    };
  }

  if (adminUserRes.status === 'fulfilled' && adminUserRes.value.exists()) {
    const val = adminUserRes.value.val() as RawManagerRecord;
    return {
      id: adminUserRes.value.key!,
      name: val.name,
      email: val.email,
      phone: val.phone,
      agentId: val.adminId || val.agentId,
      department: val.department,
      role: 'admin',
    };
  }

  if (legacyAdminRes.status === 'fulfilled' && legacyAdminRes.value.exists()) {
    const val = legacyAdminRes.value.val() as RawManagerRecord;
    return {
      id: legacyAdminRes.value.key!,
      name: val.name,
      email: val.email,
      phone: val.phone,
      agentId: val.adminId || val.agentId,
      department: val.department,
      role: 'admin',
    };
  }

  // Fallback: match by human-readable agentId / adminId cleanly in memory
  const [allAgentsRes, allAdminsRes] = await Promise.allSettled([
    get(ref(db, 'agents')),
    get(ref(db, 'adminUsers')),
  ]);

  if (allAgentsRes.status === 'fulfilled' && allAgentsRes.value.exists()) {
    let matched: ManagerInfo | null = null;
    allAgentsRes.value.forEach((snap) => {
      const val = snap.val() as RawManagerRecord;
      if (brandId && val.brandId && val.brandId !== brandId) return;
      if (val.agentId === managerId || snap.key === managerId) {
        matched = {
          id: snap.key!,
          name: val.name,
          email: val.email,
          phone: val.phone,
          agentId: val.agentId,
          department: val.department,
          role: val.role || 'manager',
        };
        return true;
      }
    });
    if (matched) return matched;
  }

  if (allAdminsRes.status === 'fulfilled' && allAdminsRes.value.exists()) {
    let matched: ManagerInfo | null = null;
    allAdminsRes.value.forEach((snap) => {
      const val = snap.val() as RawManagerRecord;
      if (brandId && val.brandId && val.brandId !== brandId) return;
      if (val.adminId === managerId || snap.key === managerId) {
        matched = {
          id: snap.key!,
          name: val.name,
          email: val.email,
          phone: val.phone,
          agentId: val.adminId || val.agentId,
          department: val.department,
          role: 'admin',
        };
        return true;
      }
    });
    if (matched) return matched;
  }

  return null;
}
