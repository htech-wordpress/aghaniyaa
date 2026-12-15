import { createContext } from 'react';

export interface CompanySettings {
  companyName: string;
  companyLogo: string;
  companyEmail: string;
  companyPhone: string;
  companyAddress: string;
  website: string;
}

export const defaultCompanySettings: CompanySettings = {
  companyName: 'Aghaniya',
  companyLogo: '',
  companyEmail: '',
  companyPhone: '',
  companyAddress: '',
  website: 'https://aghaniyaenterprises.web.app',
};

export interface ConfigContextType {
  companySettings: CompanySettings;
  loading: boolean;
}

export const ConfigContext = createContext<ConfigContextType>({
  companySettings: defaultCompanySettings,
  loading: true,
});
