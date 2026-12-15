import React, { useEffect, useState } from 'react';
import { getDatabaseInstance } from '@/lib/firebase';
import { ref, get, child } from 'firebase/database';
import {
  ConfigContext,
  defaultCompanySettings,
  type CompanySettings,
} from './config-context';

export const ConfigProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [companySettings, setCompanySettings] = useState<CompanySettings>(defaultCompanySettings);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchSettings = async () => {
      const db = getDatabaseInstance();
      if (!db) {
        setLoading(false);
        return;
      }

      try {
        const snapshot = await get(child(ref(db), 'settings/company'));
        if (snapshot.exists()) {
          setCompanySettings({ ...defaultCompanySettings, ...(snapshot.val() as Partial<CompanySettings>) });
        }
      } catch (error) {
        console.error('Failed to fetch company settings:', error);
      } finally {
        setLoading(false);
      }
    };

    void fetchSettings();
  }, []);

  return (
    <ConfigContext.Provider value={{ companySettings, loading }}>
      {children}
    </ConfigContext.Provider>
  );
};
