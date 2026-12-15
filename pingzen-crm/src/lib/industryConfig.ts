import { child, get, off, onValue, ref, set } from 'firebase/database';
import { getDatabaseInstance } from './firebase';
import { BRAND_CATEGORIES, getBrandCategoryLabel } from './brands';
import type { Lead } from './storage';

export type LeadFieldType =
  | 'select'
  | 'multiselect'
  | 'checkbox'
  | 'text'
  | 'number'
  | 'currency'
  | 'date'
  | 'textarea';

export interface LeadFieldOption {
  value: string;
  label: string;
  isActive: boolean;
  sortOrder: number;
  visibleWhen?: {
    fieldKey: string;
    values: string[];
  };
}

export interface LeadFieldRule {
  id: string;
  dependsOnFieldKey: string;
  operator: 'equals' | 'in' | 'not_empty';
  values: string[];
}

export interface IndustrySubcategory {
  id: string;
  label: string;
  isActive: boolean;
}

export interface LeadFieldGroup {
  id: string;
  label: string;
  sortOrder: number;
}

export interface LeadFieldDefinition {
  fieldKey: string;
  label: string;
  fieldGroup: string;
  fieldType: LeadFieldType;
  isRequired: boolean;
  isActive: boolean;
  isSearchable?: boolean;
  isFilterable?: boolean;
  placeholder?: string;
  helperText?: string;
  subcategoryIds?: string[];
  sortOrder: number;
  options?: LeadFieldOption[];
  rules?: LeadFieldRule[];
}

export interface IndustryCategoryConfig {
  categoryId: string;
  label: string;
  version: number;
  primaryTypeFieldKey: string;
  primaryValueFieldKey?: string;
  subcategories: IndustrySubcategory[];
  fieldGroups: LeadFieldGroup[];
  fields: LeadFieldDefinition[];
  updatedAt?: string;
}

export interface BrandIndustryOverride {
  categoryId: string;
  version: number;
  subcategories?: IndustrySubcategory[];
  fieldGroups?: LeadFieldGroup[];
  fieldOverrides?: Record<
    string,
    Partial<Pick<LeadFieldDefinition, 'label' | 'isRequired' | 'isActive' | 'sortOrder' | 'options' | 'rules' | 'subcategoryIds'>>
  >;
  customFields?: LeadFieldDefinition[];
  updatedAt?: string;
  updatedBy?: string;
}

export const COMMON_LEAD_FIELDS = [
  { key: 'fullName', label: 'Full Name', required: true },
  { key: 'email', label: 'Email', required: true },
  { key: 'mobile', label: 'Mobile Number', required: true },
  { key: 'address', label: 'Address', required: true },
  { key: 'country', label: 'Country', required: true },
  { key: 'state', label: 'State', required: true },
  { key: 'city', label: 'City', required: false },
  { key: 'source', label: 'Lead Source', required: false },
  { key: 'status', label: 'Status', required: false },
  { key: 'reason', label: 'Notes / Requirement Summary', required: false },
] as const;

export const LEAD_SOURCE_OPTIONS = [
  'Manual Entry',
  'Website Form',
  'Referral',
  'Walk-In',
  'Campaign / Ads',
  'Partner Channel',
  'Bulk Import',
];

function opts(items: Array<[string, string]>): LeadFieldOption[] {
  return items.map(([value, label], idx) => ({
    value,
    label,
    isActive: true,
    sortOrder: idx + 1,
  }));
}

export const DEFAULT_INDUSTRY_CONFIGS: Record<string, IndustryCategoryConfig> = {
  'banking-finance': {
    categoryId: 'banking-finance',
    label: 'Banking & Finance',
    version: 1,
    primaryTypeFieldKey: 'loanType',
    primaryValueFieldKey: 'loanAmount',
    subcategories: [
      { id: 'retail-banking', label: 'Retail Banking', isActive: true },
      { id: 'nbfc', label: 'NBFC', isActive: true },
      { id: 'loan-providers', label: 'Loan Providers', isActive: true },
      { id: 'corporate-funding', label: 'Private / Corporate Funding', isActive: true },
    ],
    fieldGroups: [
      { id: 'financial-information', label: 'Financial & Loan Details', sortOrder: 1 },
      { id: 'applicant-profile', label: 'Applicant & Employment Details', sortOrder: 2 },
      { id: 'property-details', label: 'Property / Collateral Details', sortOrder: 3 },
    ],
    fields: [
      {
        fieldKey: 'loanType',
        label: 'Loan Type',
        fieldGroup: 'financial-information',
        fieldType: 'select',
        isRequired: true,
        isActive: true,
        isSearchable: true,
        isFilterable: true,
        sortOrder: 1,
        options: opts([
          ['home-loan', 'Home Loan'],
          ['personal-loan', 'Personal Loan'],
          ['business-loan', 'Business Loan'],
          ['loan-against-property', 'Loan Against Property (LAP)'],
          ['car-loan', 'Vehicle Loan'],
          ['education-loan', 'Education Loan'],
          ['gold-loan', 'Gold Loan'],
          ['credit-card', 'Credit Card'],
        ]),
      },
      {
        fieldKey: 'loanAmount',
        label: 'Loan Amount (INR)',
        fieldGroup: 'financial-information',
        fieldType: 'currency',
        isRequired: true,
        isActive: true,
        placeholder: '500000',
        sortOrder: 2,
      },
      {
        fieldKey: 'loanTenure',
        label: 'Loan Tenure',
        fieldGroup: 'financial-information',
        fieldType: 'select',
        isRequired: false,
        isActive: true,
        sortOrder: 3,
        options: opts([
          ['1-year', '1 Year'],
          ['3-years', '3 Years'],
          ['5-years', '5 Years'],
          ['10-years', '10 Years'],
          ['15-years', '15 Years'],
          ['20-years', '20 Years'],
          ['25-years', '25 Years'],
          ['30-years', '30 Years'],
        ]),
      },
      {
        fieldKey: 'fundingPurpose',
        label: 'Funding Purpose',
        fieldGroup: 'financial-information',
        fieldType: 'select',
        isRequired: false,
        isActive: true,
        sortOrder: 4,
        options: opts([
          ['business-expansion', 'Business Expansion'],
          ['working-capital', 'Working Capital'],
          ['property-purchase', 'Property Purchase'],
          ['debt-consolidation', 'Debt Consolidation'],
          ['personal-requirement', 'Personal Requirement'],
        ]),
      },
      {
        fieldKey: 'applicantType',
        label: 'Applicant Type',
        fieldGroup: 'applicant-profile',
        fieldType: 'select',
        isRequired: false,
        isActive: true,
        sortOrder: 5,
        options: opts([
          ['individual', 'Individual'],
          ['proprietorship', 'Proprietorship'],
          ['partnership', 'Partnership'],
          ['llp', 'LLP'],
          ['private-limited', 'Private Limited'],
        ]),
      },
      {
        fieldKey: 'employmentType',
        label: 'Employment Type',
        fieldGroup: 'applicant-profile',
        fieldType: 'select',
        isRequired: false,
        isActive: true,
        sortOrder: 6,
        options: opts([
          ['salaried', 'Salaried'],
          ['self-employed', 'Self-Employed'],
          ['business-owner', 'Business Owner'],
          ['professional', 'Professional'],
        ]),
      },
      {
        fieldKey: 'monthlyIncome',
        label: 'Monthly Income (INR)',
        fieldGroup: 'applicant-profile',
        fieldType: 'currency',
        isRequired: false,
        isActive: true,
        placeholder: '75000',
        sortOrder: 7,
      },
      {
        fieldKey: 'employerName',
        label: 'Employer / Organization',
        fieldGroup: 'applicant-profile',
        fieldType: 'text',
        isRequired: false,
        isActive: true,
        placeholder: 'Company name',
        sortOrder: 8,
        rules: [
          {
            id: 'rule-salaried-employer',
            dependsOnFieldKey: 'employmentType',
            operator: 'equals',
            values: ['salaried'],
          },
        ],
      },
      {
        fieldKey: 'creditScore',
        label: 'Credit Score (CIBIL)',
        fieldGroup: 'applicant-profile',
        fieldType: 'number',
        isRequired: false,
        isActive: true,
        placeholder: '750',
        sortOrder: 9,
      },
      {
        fieldKey: 'propertyType',
        label: 'Property Type',
        fieldGroup: 'property-details',
        fieldType: 'select',
        isRequired: false,
        isActive: true,
        sortOrder: 10,
        options: opts([
          ['residential', 'Residential'],
          ['commercial', 'Commercial'],
          ['industrial', 'Industrial'],
          ['land', 'Land / Plot'],
        ]),
        rules: [
          {
            id: 'rule-property-loan',
            dependsOnFieldKey: 'loanType',
            operator: 'in',
            values: ['home-loan', 'loan-against-property'],
          },
        ],
      },
    ],
  },

  manufacturing: {
    categoryId: 'manufacturing',
    label: 'Manufacturing',
    version: 1,
    primaryTypeFieldKey: 'manufacturingType',
    primaryValueFieldKey: 'estimatedOrderValue',
    subcategories: [
      { id: 'oem', label: 'OEM Production', isActive: true },
      { id: 'contract-manufacturing', label: 'Contract Manufacturing', isActive: true },
      { id: 'industrial-components', label: 'Industrial Components', isActive: true },
      { id: 'machinery-supply', label: 'Machinery & Tooling', isActive: true },
    ],
    fieldGroups: [
      { id: 'production-profile', label: 'Production Details', sortOrder: 1 },
      { id: 'materials-compliance', label: 'Materials, Machinery & Quality', sortOrder: 2 },
    ],
    fields: [
      {
        fieldKey: 'manufacturingType',
        label: 'Manufacturing Type',
        fieldGroup: 'production-profile',
        fieldType: 'select',
        isRequired: true,
        isActive: true,
        isFilterable: true,
        sortOrder: 1,
        options: opts([
          ['automotive', 'Automotive'],
          ['electronics', 'Electronics'],
          ['textile', 'Textile'],
          ['pharmaceutical', 'Pharmaceutical'],
          ['food-processing', 'Food Processing'],
          ['precision-engineering', 'Precision Engineering'],
        ]),
      },
      {
        fieldKey: 'productionType',
        label: 'Production Type',
        fieldGroup: 'production-profile',
        fieldType: 'select',
        isRequired: false,
        isActive: true,
        sortOrder: 2,
        options: opts([
          ['mass-production', 'Mass Production'],
          ['batch-production', 'Batch Production'],
          ['custom-production', 'Custom Production'],
        ]),
      },
      {
        fieldKey: 'estimatedOrderValue',
        label: 'Estimated Order Value (INR)',
        fieldGroup: 'production-profile',
        fieldType: 'currency',
        isRequired: false,
        isActive: true,
        placeholder: '1000000',
        sortOrder: 3,
      },
      {
        fieldKey: 'productionCapacity',
        label: 'Production Capacity (Units / Month)',
        fieldGroup: 'production-profile',
        fieldType: 'number',
        isRequired: false,
        isActive: true,
        placeholder: '10000',
        sortOrder: 4,
      },
      {
        fieldKey: 'rawMaterial',
        label: 'Raw Materials',
        fieldGroup: 'materials-compliance',
        fieldType: 'multiselect',
        isRequired: false,
        isActive: true,
        sortOrder: 5,
        options: opts([
          ['steel', 'Steel'],
          ['plastic', 'Plastic'],
          ['aluminium', 'Aluminium'],
          ['chemicals', 'Chemicals'],
          ['fabric', 'Fabric'],
          ['copper', 'Copper'],
        ]),
      },
      {
        fieldKey: 'machineryRequirement',
        label: 'Machinery Requirement',
        fieldGroup: 'materials-compliance',
        fieldType: 'select',
        isRequired: false,
        isActive: true,
        sortOrder: 6,
        options: opts([
          ['new-machinery', 'New Machinery'],
          ['used-machinery', 'Used Machinery'],
          ['maintenance', 'Maintenance'],
          ['upgrade', 'Upgrade / Retrofit'],
        ]),
      },
      {
        fieldKey: 'qualityCertification',
        label: 'Quality Certification',
        fieldGroup: 'materials-compliance',
        fieldType: 'multiselect',
        isRequired: false,
        isActive: true,
        sortOrder: 7,
        options: opts([
          ['iso', 'ISO'],
          ['bis', 'BIS'],
          ['ce', 'CE'],
          ['gmp', 'GMP'],
          ['other', 'Other'],
        ]),
      },
    ],
  },

  'education-training': {
    categoryId: 'education-training',
    label: 'Education & Training',
    version: 1,
    primaryTypeFieldKey: 'courseType',
    primaryValueFieldKey: 'courseBudget',
    subcategories: [
      { id: 'higher-education', label: 'Higher Education', isActive: true },
      { id: 'k12-schools', label: 'K-12 Schools', isActive: true },
      { id: 'edtech-online', label: 'EdTech & Online Courses', isActive: true },
      { id: 'corporate-training', label: 'Corporate & Skill Training', isActive: true },
    ],
    fieldGroups: [
      { id: 'academic-details', label: 'Academic & Program Details', sortOrder: 1 },
      { id: 'enrollment-details', label: 'Intake & Budget', sortOrder: 2 },
    ],
    fields: [
      {
        fieldKey: 'institutionType',
        label: 'Institution Type',
        fieldGroup: 'academic-details',
        fieldType: 'select',
        isRequired: true,
        isActive: true,
        sortOrder: 1,
        options: opts([
          ['school', 'School'],
          ['college', 'College'],
          ['university', 'University'],
          ['coaching-institute', 'Coaching Institute'],
          ['corporate-training', 'Corporate Training Center'],
        ]),
      },
      {
        fieldKey: 'courseType',
        label: 'Course / Program Type',
        fieldGroup: 'academic-details',
        fieldType: 'select',
        isRequired: true,
        isActive: true,
        isFilterable: true,
        sortOrder: 2,
        options: opts([
          ['undergraduate', 'Undergraduate (UG)'],
          ['postgraduate', 'Postgraduate (PG)'],
          ['diploma', 'Diploma'],
          ['certification', 'Professional Certification'],
          ['bootcamp', 'Skill Bootcamp'],
          ['test-prep', 'Competitive Test Prep'],
        ]),
      },
      {
        fieldKey: 'deliveryMode',
        label: 'Learning Mode',
        fieldGroup: 'academic-details',
        fieldType: 'select',
        isRequired: false,
        isActive: true,
        sortOrder: 3,
        options: opts([
          ['offline', 'On-Campus / Offline'],
          ['online', 'Live Online'],
          ['hybrid', 'Hybrid'],
        ]),
      },
      {
        fieldKey: 'admissionSession',
        label: 'Admission Session',
        fieldGroup: 'enrollment-details',
        fieldType: 'select',
        isRequired: false,
        isActive: true,
        sortOrder: 4,
        options: opts([
          ['2025-26', '2025 - 2026'],
          ['2026-27', '2026 - 2027'],
          ['rolling', 'Rolling / Immediate Intake'],
        ]),
      },
      {
        fieldKey: 'learnerCount',
        label: 'Number of Learners / Seats',
        fieldGroup: 'enrollment-details',
        fieldType: 'number',
        isRequired: false,
        isActive: true,
        placeholder: '1',
        sortOrder: 5,
      },
      {
        fieldKey: 'courseBudget',
        label: 'Fee / Program Budget (INR)',
        fieldGroup: 'enrollment-details',
        fieldType: 'currency',
        isRequired: false,
        isActive: true,
        placeholder: '150000',
        sortOrder: 6,
      },
    ],
  },

  'real-estate-construction': {
    categoryId: 'real-estate-construction',
    label: 'Real Estate & Construction',
    version: 1,
    primaryTypeFieldKey: 'propertyType',
    primaryValueFieldKey: 'propertyBudget',
    subcategories: [
      { id: 'residential', label: 'Residential Projects', isActive: true },
      { id: 'commercial', label: 'Commercial Spaces', isActive: true },
      { id: 'industrial-warehousing', label: 'Industrial & Warehousing', isActive: true },
      { id: 'turnkey-construction', label: 'Civil & Turnkey Construction', isActive: true },
    ],
    fieldGroups: [
      { id: 'property-requirements', label: 'Property & Transaction Details', sortOrder: 1 },
      { id: 'project-specs', label: 'Size, Stage & Budget', sortOrder: 2 },
    ],
    fields: [
      {
        fieldKey: 'propertyType',
        label: 'Property Type',
        fieldGroup: 'property-requirements',
        fieldType: 'select',
        isRequired: true,
        isActive: true,
        isFilterable: true,
        sortOrder: 1,
        options: opts([
          ['apartment', 'Apartment / Flat'],
          ['villa', 'Villa / Independent House'],
          ['plot-land', 'Plot / Land'],
          ['commercial-office', 'Commercial Office'],
          ['retail-space', 'Retail / Showroom'],
          ['warehouse', 'Industrial / Warehouse'],
        ]),
      },
      {
        fieldKey: 'transactionType',
        label: 'Transaction Type',
        fieldGroup: 'property-requirements',
        fieldType: 'select',
        isRequired: true,
        isActive: true,
        sortOrder: 2,
        options: opts([
          ['buy', 'Buy / Purchase'],
          ['sell', 'Sell'],
          ['lease-rent', 'Lease / Rent'],
          ['joint-venture', 'Joint Venture'],
          ['construction-contract', 'Construction Contract'],
        ]),
      },
      {
        fieldKey: 'projectStage',
        label: 'Project Stage',
        fieldGroup: 'project-specs',
        fieldType: 'select',
        isRequired: false,
        isActive: true,
        sortOrder: 3,
        options: opts([
          ['pre-launch', 'Pre-Launch'],
          ['under-construction', 'Under Construction'],
          ['ready-to-move', 'Ready to Move'],
          ['resale', 'Resale'],
        ]),
      },
      {
        fieldKey: 'areaSqFt',
        label: 'Area (Sq. Ft.)',
        fieldGroup: 'project-specs',
        fieldType: 'number',
        isRequired: false,
        isActive: true,
        placeholder: '1850',
        sortOrder: 4,
      },
      {
        fieldKey: 'propertyBudget',
        label: 'Budget / Deal Value (INR)',
        fieldGroup: 'project-specs',
        fieldType: 'currency',
        isRequired: false,
        isActive: true,
        placeholder: '7500000',
        sortOrder: 5,
      },
    ],
  },

  'professional-services': {
    categoryId: 'professional-services',
    label: 'Professional Services',
    version: 1,
    primaryTypeFieldKey: 'serviceCategory',
    primaryValueFieldKey: 'retainerBudget',
    subcategories: [
      { id: 'legal-compliance', label: 'Legal & Regulatory', isActive: true },
      { id: 'tax-accounting', label: 'Tax & Accounting', isActive: true },
      { id: 'business-consulting', label: 'Management Consulting', isActive: true },
    ],
    fieldGroups: [{ id: 'service-scope', label: 'Service Scope & Engagement', sortOrder: 1 }],
    fields: [
      {
        fieldKey: 'serviceCategory',
        label: 'Service Category',
        fieldGroup: 'service-scope',
        fieldType: 'select',
        isRequired: true,
        isActive: true,
        isFilterable: true,
        sortOrder: 1,
        options: opts([
          ['accounting-tax', 'Accounting & Taxation'],
          ['legal-compliance', 'Legal & Compliance'],
          ['audit-assurance', 'Audit & Assurance'],
          ['business-consulting', 'Business Consulting'],
          ['company-secretarial', 'Company Secretarial / ROC'],
        ]),
      },
      {
        fieldKey: 'engagementModel',
        label: 'Engagement Model',
        fieldGroup: 'service-scope',
        fieldType: 'select',
        isRequired: false,
        isActive: true,
        sortOrder: 2,
        options: opts([
          ['one-time', 'One-Time Assignment'],
          ['monthly-retainer', 'Monthly Retainer'],
          ['milestone', 'Project Milestone'],
        ]),
      },
      {
        fieldKey: 'companySize',
        label: 'Client Organization Size',
        fieldGroup: 'service-scope',
        fieldType: 'select',
        isRequired: false,
        isActive: true,
        sortOrder: 3,
        options: opts([
          ['solo', 'Individual / Solo Founder'],
          ['1-10', '1 - 10 Employees'],
          ['11-50', '11 - 50 Employees'],
          ['51-200', '51 - 200 Employees'],
          ['enterprise', '200+ Enterprise'],
        ]),
      },
      {
        fieldKey: 'retainerBudget',
        label: 'Estimated Fee Budget (INR)',
        fieldGroup: 'service-scope',
        fieldType: 'currency',
        isRequired: false,
        isActive: true,
        placeholder: '120000',
        sortOrder: 4,
      },
    ],
  },

  'marketing-advertising': {
    categoryId: 'marketing-advertising',
    label: 'Marketing & Advertising',
    version: 1,
    primaryTypeFieldKey: 'campaignType',
    primaryValueFieldKey: 'monthlyAdBudget',
    subcategories: [
      { id: 'performance-marketing', label: 'Performance Marketing', isActive: true },
      { id: 'branding-creative', label: 'Branding & Creative Studio', isActive: true },
      { id: 'seo-content', label: 'SEO & Content', isActive: true },
    ],
    fieldGroups: [{ id: 'campaign-details', label: 'Campaign & Channel Requirements', sortOrder: 1 }],
    fields: [
      {
        fieldKey: 'campaignType',
        label: 'Campaign Type',
        fieldGroup: 'campaign-details',
        fieldType: 'select',
        isRequired: true,
        isActive: true,
        isFilterable: true,
        sortOrder: 1,
        options: opts([
          ['performance-ads', 'Performance Ads'],
          ['seo-content', 'SEO & Content Marketing'],
          ['social-media', 'Social Media Management'],
          ['branding-creative', 'Brand Identity & Creative'],
          ['pr-events', 'PR & Events'],
          ['full-funnel', 'Full-Funnel Growth'],
        ]),
      },
      {
        fieldKey: 'marketingChannels',
        label: 'Channels Required',
        fieldGroup: 'campaign-details',
        fieldType: 'multiselect',
        isRequired: false,
        isActive: true,
        sortOrder: 2,
        options: opts([
          ['meta-ads', 'Meta Ads'],
          ['google-ads', 'Google Ads'],
          ['linkedin', 'LinkedIn'],
          ['youtube', 'YouTube'],
          ['email-automation', 'Email / WhatsApp Automation'],
          ['outdoor-print', 'Outdoor / Print'],
        ]),
      },
      {
        fieldKey: 'targetGoal',
        label: 'Primary Goal',
        fieldGroup: 'campaign-details',
        fieldType: 'select',
        isRequired: false,
        isActive: true,
        sortOrder: 3,
        options: opts([
          ['lead-generation', 'Lead Generation'],
          ['brand-awareness', 'Brand Awareness'],
          ['ecommerce-sales', 'E-Commerce Sales'],
          ['app-installs', 'App Installs'],
        ]),
      },
      {
        fieldKey: 'monthlyAdBudget',
        label: 'Monthly Budget (INR)',
        fieldGroup: 'campaign-details',
        fieldType: 'currency',
        isRequired: false,
        isActive: true,
        placeholder: '150000',
        sortOrder: 4,
      },
    ],
  },

  'hr-recruitment': {
    categoryId: 'hr-recruitment',
    label: 'HR & Recruitment',
    version: 1,
    primaryTypeFieldKey: 'hiringType',
    primaryValueFieldKey: 'hiringBudget',
    subcategories: [
      { id: 'permanent-staffing', label: 'Permanent Staffing', isActive: true },
      { id: 'it-contract', label: 'IT / Contract Staffing', isActive: true },
      { id: 'executive-search', label: 'Executive Search', isActive: true },
    ],
    fieldGroups: [{ id: 'hiring-scope', label: 'Hiring Requirements', sortOrder: 1 }],
    fields: [
      {
        fieldKey: 'hiringType',
        label: 'Hiring Service Type',
        fieldGroup: 'hiring-scope',
        fieldType: 'select',
        isRequired: true,
        isActive: true,
        isFilterable: true,
        sortOrder: 1,
        options: opts([
          ['permanent-hiring', 'Permanent Hiring'],
          ['contract-staffing', 'Contract Staffing'],
          ['executive-search', 'Executive Search'],
          ['campus-hiring', 'Campus Hiring'],
          ['rpo-payroll', 'RPO & Payroll Management'],
        ]),
      },
      {
        fieldKey: 'departmentRole',
        label: 'Target Function / Department',
        fieldGroup: 'hiring-scope',
        fieldType: 'select',
        isRequired: false,
        isActive: true,
        sortOrder: 2,
        options: opts([
          ['engineering', 'Engineering & Tech'],
          ['sales-marketing', 'Sales & Marketing'],
          ['finance-accounts', 'Finance & Accounts'],
          ['operations', 'Operations'],
          ['leadership', 'Leadership / CXO'],
        ]),
      },
      {
        fieldKey: 'positionsCount',
        label: 'Open Positions',
        fieldGroup: 'hiring-scope',
        fieldType: 'number',
        isRequired: false,
        isActive: true,
        placeholder: '5',
        sortOrder: 3,
      },
      {
        fieldKey: 'experienceLevel',
        label: 'Experience Level',
        fieldGroup: 'hiring-scope',
        fieldType: 'select',
        isRequired: false,
        isActive: true,
        sortOrder: 4,
        options: opts([
          ['fresher', 'Fresher (0 - 1 Yr)'],
          ['junior', '1 - 3 Years'],
          ['mid', '3 - 7 Years'],
          ['senior', '7+ Years / Leadership'],
        ]),
      },
      {
        fieldKey: 'hiringBudget',
        label: 'Estimated Recruitment Value (INR)',
        fieldGroup: 'hiring-scope',
        fieldType: 'currency',
        isRequired: false,
        isActive: true,
        placeholder: '200000',
        sortOrder: 5,
      },
    ],
  },

  'it-software': {
    categoryId: 'it-software',
    label: 'IT & Software',
    version: 1,
    primaryTypeFieldKey: 'projectType',
    primaryValueFieldKey: 'projectBudget',
    subcategories: [
      { id: 'web-development', label: 'Web Development', isActive: true },
      { id: 'saas', label: 'SaaS Products', isActive: true },
      { id: 'mobile-apps', label: 'Mobile Apps', isActive: true },
      { id: 'cloud-devops', label: 'Cloud & Security', isActive: true },
    ],
    fieldGroups: [
      { id: 'project-details', label: 'Project & Architecture Scope', sortOrder: 1 },
      { id: 'technical-stack', label: 'Technology, Hosting & Budget', sortOrder: 2 },
    ],
    fields: [
      {
        fieldKey: 'projectType',
        label: 'Project Type',
        fieldGroup: 'project-details',
        fieldType: 'select',
        isRequired: true,
        isActive: true,
        isSearchable: true,
        isFilterable: true,
        sortOrder: 1,
        options: opts([
          ['website', 'Website'],
          ['web-application', 'Web Application'],
          ['mobile-app', 'Mobile App'],
          ['saas', 'SaaS Platform'],
          ['erp', 'ERP System'],
          ['crm', 'CRM Solution'],
        ]),
      },
      {
        fieldKey: 'platformType',
        label: 'Platform Type',
        fieldGroup: 'project-details',
        fieldType: 'select',
        isRequired: false,
        isActive: true,
        sortOrder: 2,
        options: [
          {
            value: 'web',
            label: 'Web Browser',
            isActive: true,
            sortOrder: 1,
            visibleWhen: { fieldKey: 'projectType', values: ['website', 'web-application', 'saas', 'erp', 'crm'] },
          },
          {
            value: 'android',
            label: 'Android',
            isActive: true,
            sortOrder: 2,
            visibleWhen: { fieldKey: 'projectType', values: ['mobile-app'] },
          },
          {
            value: 'ios',
            label: 'iOS',
            isActive: true,
            sortOrder: 3,
            visibleWhen: { fieldKey: 'projectType', values: ['mobile-app'] },
          },
          {
            value: 'cross-platform',
            label: 'Android & iOS (Cross-Platform)',
            isActive: true,
            sortOrder: 4,
            visibleWhen: { fieldKey: 'projectType', values: ['mobile-app'] },
          },
          { value: 'desktop', label: 'Desktop', isActive: true, sortOrder: 5 },
          { value: 'cloud', label: 'Cloud / API', isActive: true, sortOrder: 6 },
        ],
      },
      {
        fieldKey: 'serviceRequirement',
        label: 'Service Requirements',
        fieldGroup: 'project-details',
        fieldType: 'multiselect',
        isRequired: false,
        isActive: true,
        sortOrder: 3,
        options: opts([
          ['development', 'Development'],
          ['maintenance', 'Maintenance & Support'],
          ['hosting', 'Cloud Hosting'],
          ['security', 'Security Audit'],
          ['seo', 'SEO & Performance'],
        ]),
      },
      {
        fieldKey: 'technologyStack',
        label: 'Technology Stack',
        fieldGroup: 'technical-stack',
        fieldType: 'multiselect',
        isRequired: false,
        isActive: true,
        sortOrder: 4,
        options: opts([
          ['react', 'React'],
          ['angular', 'Angular'],
          ['vue', 'Vue'],
          ['nodejs', 'Node.js'],
          ['python', 'Python'],
          ['java', 'Java'],
          ['php', 'PHP'],
        ]),
      },
      {
        fieldKey: 'hostingProvider',
        label: 'Preferred Hosting Provider',
        fieldGroup: 'technical-stack',
        fieldType: 'select',
        isRequired: false,
        isActive: true,
        sortOrder: 5,
        options: opts([
          ['aws', 'AWS'],
          ['azure', 'Microsoft Azure'],
          ['gcp', 'Google Cloud (GCP)'],
          ['oci', 'Oracle Cloud (OCI)'],
          ['other', 'Other / Self-Hosted'],
        ]),
      },
      {
        fieldKey: 'projectBudget',
        label: 'Project Budget (INR)',
        fieldGroup: 'technical-stack',
        fieldType: 'currency',
        isRequired: false,
        isActive: true,
        placeholder: '500000',
        sortOrder: 6,
      },
    ],
  },

  'travel-tourism': {
    categoryId: 'travel-tourism',
    label: 'Travel & Tourism',
    version: 1,
    primaryTypeFieldKey: 'packageType',
    primaryValueFieldKey: 'tripBudget',
    subcategories: [
      { id: 'leisure', label: 'Leisure & Family Holidays', isActive: true },
      { id: 'corporate-mice', label: 'Corporate & MICE', isActive: true },
      { id: 'visa-ticketing', label: 'Visa & Air Ticketing', isActive: true },
    ],
    fieldGroups: [{ id: 'trip-details', label: 'Itinerary & Travel Preferences', sortOrder: 1 }],
    fields: [
      {
        fieldKey: 'packageType',
        label: 'Package Type',
        fieldGroup: 'trip-details',
        fieldType: 'select',
        isRequired: true,
        isActive: true,
        isFilterable: true,
        sortOrder: 1,
        options: opts([
          ['domestic-holiday', 'Domestic Holiday'],
          ['international-holiday', 'International Holiday'],
          ['corporate-mice', 'Corporate MICE / Group'],
          ['honeymoon', 'Honeymoon Package'],
          ['visa-ticketing', 'Visa & Ticketing'],
        ]),
      },
      {
        fieldKey: 'destination',
        label: 'Preferred Destination',
        fieldGroup: 'trip-details',
        fieldType: 'text',
        isRequired: false,
        isActive: true,
        placeholder: 'e.g. Kerala, Dubai, Europe',
        sortOrder: 2,
      },
      {
        fieldKey: 'travelerCount',
        label: 'Number of Travelers',
        fieldGroup: 'trip-details',
        fieldType: 'number',
        isRequired: false,
        isActive: true,
        placeholder: '4',
        sortOrder: 3,
      },
      {
        fieldKey: 'travelDate',
        label: 'Preferred Departure Date',
        fieldGroup: 'trip-details',
        fieldType: 'date',
        isRequired: false,
        isActive: true,
        sortOrder: 4,
      },
      {
        fieldKey: 'accommodationTier',
        label: 'Stay Category',
        fieldGroup: 'trip-details',
        fieldType: 'select',
        isRequired: false,
        isActive: true,
        sortOrder: 5,
        options: opts([
          ['3-star', '3-Star Standard'],
          ['4-star', '4-Star Premium'],
          ['5-star', '5-Star Luxury'],
          ['villa-resort', 'Private Villa / Resort'],
        ]),
      },
      {
        fieldKey: 'tripBudget',
        label: 'Trip Budget (INR)',
        fieldGroup: 'trip-details',
        fieldType: 'currency',
        isRequired: false,
        isActive: true,
        placeholder: '250000',
        sortOrder: 6,
      },
    ],
  },

  'import-export': {
    categoryId: 'import-export',
    label: 'Import & Export',
    version: 1,
    primaryTypeFieldKey: 'tradeDirection',
    primaryValueFieldKey: 'shipmentValue',
    subcategories: [
      { id: 'merchandise-trade', label: 'Merchandise Sourcing', isActive: true },
      { id: 'freight-customs', label: 'Freight & Customs Clearance', isActive: true },
    ],
    fieldGroups: [{ id: 'trade-details', label: 'Shipment & Trade Specifications', sortOrder: 1 }],
    fields: [
      {
        fieldKey: 'tradeDirection',
        label: 'Trade Type',
        fieldGroup: 'trade-details',
        fieldType: 'select',
        isRequired: true,
        isActive: true,
        isFilterable: true,
        sortOrder: 1,
        options: opts([
          ['export', 'Export'],
          ['import', 'Import'],
          ['both', 'Import & Export'],
        ]),
      },
      {
        fieldKey: 'commodityCategory',
        label: 'Commodity Category',
        fieldGroup: 'trade-details',
        fieldType: 'select',
        isRequired: false,
        isActive: true,
        sortOrder: 2,
        options: opts([
          ['agro-food', 'Agro & Food Products'],
          ['textiles', 'Textiles & Apparel'],
          ['machinery', 'Industrial Machinery'],
          ['electronics', 'Electronics'],
          ['chemicals', 'Chemicals & Pharma'],
        ]),
      },
      {
        fieldKey: 'incoterm',
        label: 'Incoterm',
        fieldGroup: 'trade-details',
        fieldType: 'select',
        isRequired: false,
        isActive: true,
        sortOrder: 3,
        options: opts([
          ['fob', 'FOB'],
          ['cif', 'CIF'],
          ['exw', 'EXW'],
          ['ddp', 'DDP'],
          ['cfr', 'CFR'],
        ]),
      },
      {
        fieldKey: 'shipmentMode',
        label: 'Shipment Mode',
        fieldGroup: 'trade-details',
        fieldType: 'select',
        isRequired: false,
        isActive: true,
        sortOrder: 4,
        options: opts([
          ['sea-fcl', 'Sea Freight (FCL)'],
          ['sea-lcl', 'Sea Freight (LCL)'],
          ['air-freight', 'Air Freight'],
          ['multimodal', 'Road / Multimodal'],
        ]),
      },
      {
        fieldKey: 'targetCountry',
        label: 'Origin / Destination Country',
        fieldGroup: 'trade-details',
        fieldType: 'text',
        isRequired: false,
        isActive: true,
        placeholder: 'e.g. UAE, USA, Germany',
        sortOrder: 5,
      },
      {
        fieldKey: 'shipmentValue',
        label: 'Estimated Shipment Value (INR)',
        fieldGroup: 'trade-details',
        fieldType: 'currency',
        isRequired: false,
        isActive: true,
        placeholder: '1500000',
        sortOrder: 6,
      },
    ],
  },

  'architecture-interior-design': {
    categoryId: 'architecture-interior-design',
    label: 'Architecture & Interior Design',
    version: 1,
    primaryTypeFieldKey: 'projectScope',
    primaryValueFieldKey: 'designBudget',
    subcategories: [
      { id: 'residential-interiors', label: 'Residential Interiors', isActive: true },
      { id: 'commercial-fitout', label: 'Commercial & Office Fit-Out', isActive: true },
      { id: 'architectural-design', label: 'Architectural Planning', isActive: true },
    ],
    fieldGroups: [{ id: 'design-scope', label: 'Design Scope & Space Details', sortOrder: 1 }],
    fields: [
      {
        fieldKey: 'projectScope',
        label: 'Project Scope',
        fieldGroup: 'design-scope',
        fieldType: 'select',
        isRequired: true,
        isActive: true,
        isFilterable: true,
        sortOrder: 1,
        options: opts([
          ['residential-interior', 'Residential Interior Design'],
          ['commercial-fitout', 'Commercial Fit-Out'],
          ['architectural-planning', 'Architectural Design & Blueprint'],
          ['renovation', 'Renovation / Remodeling'],
          ['turnkey', 'Turnkey Design & Build'],
        ]),
      },
      {
        fieldKey: 'spaceType',
        label: 'Space Type',
        fieldGroup: 'design-scope',
        fieldType: 'select',
        isRequired: false,
        isActive: true,
        sortOrder: 2,
        options: opts([
          ['apartment', 'Apartment'],
          ['villa', 'Villa / Bungalow'],
          ['office', 'Corporate Office'],
          ['retail', 'Retail / Hospitality'],
        ]),
      },
      {
        fieldKey: 'designStyle',
        label: 'Preferred Design Style',
        fieldGroup: 'design-scope',
        fieldType: 'select',
        isRequired: false,
        isActive: true,
        sortOrder: 3,
        options: opts([
          ['modern-minimalist', 'Modern Minimalist'],
          ['contemporary', 'Contemporary'],
          ['luxury', 'Luxury Classic'],
          ['industrial', 'Industrial'],
          ['traditional', 'Traditional Indian'],
        ]),
      },
      {
        fieldKey: 'carpetAreaSqFt',
        label: 'Carpet / Built-up Area (Sq. Ft.)',
        fieldGroup: 'design-scope',
        fieldType: 'number',
        isRequired: false,
        isActive: true,
        placeholder: '1600',
        sortOrder: 4,
      },
      {
        fieldKey: 'designBudget',
        label: 'Project Budget (INR)',
        fieldGroup: 'design-scope',
        fieldType: 'currency',
        isRequired: false,
        isActive: true,
        placeholder: '1200000',
        sortOrder: 5,
      },
    ],
  },

  'other-unclassified': {
    categoryId: 'other-unclassified',
    label: 'Other / Unclassified',
    version: 1,
    primaryTypeFieldKey: 'inquiryType',
    primaryValueFieldKey: 'estimatedBudget',
    subcategories: [
      { id: 'general-inquiry', label: 'General Inquiry', isActive: true },
      { id: 'partnership', label: 'B2B / Partnership', isActive: true },
    ],
    fieldGroups: [{ id: 'general-details', label: 'Requirement Details', sortOrder: 1 }],
    fields: [
      {
        fieldKey: 'inquiryType',
        label: 'Inquiry Type',
        fieldGroup: 'general-details',
        fieldType: 'select',
        isRequired: true,
        isActive: true,
        isFilterable: true,
        sortOrder: 1,
        options: opts([
          ['product-inquiry', 'Product Inquiry'],
          ['service-request', 'Service Request'],
          ['partnership', 'Partnership'],
          ['consultation', 'Consultation'],
        ]),
      },
      {
        fieldKey: 'priorityLevel',
        label: 'Priority Level',
        fieldGroup: 'general-details',
        fieldType: 'select',
        isRequired: false,
        isActive: true,
        sortOrder: 2,
        options: opts([
          ['low', 'Low'],
          ['medium', 'Medium'],
          ['high', 'High'],
          ['urgent', 'Urgent'],
        ]),
      },
      {
        fieldKey: 'estimatedBudget',
        label: 'Estimated Value / Budget (INR)',
        fieldGroup: 'general-details',
        fieldType: 'currency',
        isRequired: false,
        isActive: true,
        placeholder: '100000',
        sortOrder: 3,
      },
    ],
  },
};

function ensureDb() {
  const db = getDatabaseInstance();
  if (!db) throw new Error('Database not initialized');
  return db;
}

function stripUndefined<T>(obj: T): T {
  if (Array.isArray(obj)) {
    return obj.map((item) => stripUndefined(item)) as T;
  }
  if (obj && typeof obj === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return obj;
}

export function normalizeCategoryConfig(
  categoryId: string,
  raw?: Partial<IndustryCategoryConfig> | null
): IndustryCategoryConfig {
  const base =
    DEFAULT_INDUSTRY_CONFIGS[categoryId] || {
      ...DEFAULT_INDUSTRY_CONFIGS['other-unclassified'],
      categoryId,
      label: getBrandCategoryLabel(categoryId) || categoryId,
    };

  if (!raw) return structuredClone(base);

  const rawSubs = Array.isArray(raw.subcategories)
    ? raw.subcategories
    : raw.subcategories && typeof raw.subcategories === 'object'
      ? (Object.values(raw.subcategories) as IndustrySubcategory[])
      : base.subcategories;

  const rawGroups = Array.isArray(raw.fieldGroups)
    ? raw.fieldGroups
    : raw.fieldGroups && typeof raw.fieldGroups === 'object'
      ? (Object.values(raw.fieldGroups) as LeadFieldGroup[])
      : base.fieldGroups;

  const rawFields = Array.isArray(raw.fields)
    ? raw.fields
    : raw.fields && typeof raw.fields === 'object'
      ? (Object.values(raw.fields) as LeadFieldDefinition[])
      : base.fields;

  return {
    categoryId,
    label: raw.label || base.label,
    version: typeof raw.version === 'number' ? raw.version : base.version,
    primaryTypeFieldKey: raw.primaryTypeFieldKey || base.primaryTypeFieldKey,
    primaryValueFieldKey: raw.primaryValueFieldKey ?? base.primaryValueFieldKey,
    subcategories: rawSubs.map((s) => ({ ...s, isActive: s.isActive !== false })),
    fieldGroups: [...rawGroups].sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0)),
    fields: rawFields
      .map((f) => ({
        ...f,
        isActive: f.isActive !== false,
        options: Array.isArray(f.options)
          ? [...f.options].sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0))
          : f.options && typeof f.options === 'object'
            ? (Object.values(f.options) as LeadFieldOption[]).sort(
                (a, b) => (a.sortOrder || 0) - (b.sortOrder || 0)
              )
            : undefined,
        rules: Array.isArray(f.rules)
          ? f.rules
          : f.rules && typeof f.rules === 'object'
            ? (Object.values(f.rules) as LeadFieldRule[])
            : undefined,
      }))
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0)),
    updatedAt: raw.updatedAt,
  };
}

export function mergeIndustryConfig(
  systemConfig: IndustryCategoryConfig,
  brandOverride?: BrandIndustryOverride | null
): IndustryCategoryConfig {
  if (!brandOverride || brandOverride.categoryId !== systemConfig.categoryId) {
    return systemConfig;
  }

  const subcategories = brandOverride.subcategories
    ? brandOverride.subcategories
    : systemConfig.subcategories;

  const fieldGroups = brandOverride.fieldGroups
    ? [...brandOverride.fieldGroups].sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0))
    : systemConfig.fieldGroups;

  const overridesMap = brandOverride.fieldOverrides || {};
  const mergedFields: LeadFieldDefinition[] = systemConfig.fields.map((field) => {
    const ov = overridesMap[field.fieldKey];
    if (!ov) return field;
    return {
      ...field,
      ...ov,
      options: ov.options ?? field.options,
      rules: ov.rules ?? field.rules,
    };
  });

  const extraFields = Array.isArray(brandOverride.customFields)
    ? brandOverride.customFields
    : brandOverride.customFields && typeof brandOverride.customFields === 'object'
      ? (Object.values(brandOverride.customFields) as LeadFieldDefinition[])
      : [];

  extraFields.forEach((custom) => {
    const idx = mergedFields.findIndex((f) => f.fieldKey === custom.fieldKey);
    if (idx >= 0) {
      mergedFields[idx] = { ...mergedFields[idx], ...custom };
    } else {
      mergedFields.push(custom);
    }
  });

  mergedFields.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

  return {
    ...systemConfig,
    version: Math.max(systemConfig.version, brandOverride.version || 1),
    subcategories,
    fieldGroups,
    fields: mergedFields,
    updatedAt: brandOverride.updatedAt || systemConfig.updatedAt,
  };
}

export function subscribeToSystemIndustryConfigs(
  callback: (configs: Record<string, IndustryCategoryConfig>) => void
) {
  const buildDefaults = () => {
    const next: Record<string, IndustryCategoryConfig> = {};
    BRAND_CATEGORIES.forEach((cat) => {
      next[cat.value] = normalizeCategoryConfig(cat.value, null);
    });
    return next;
  };

  const db = getDatabaseInstance();
  if (!db) {
    callback(buildDefaults());
    return () => {};
  }

  const configRef = ref(db, 'industryConfig/defaults');
  const listener = onValue(
    configRef,
    (snapshot) => {
      const next = buildDefaults();
      if (snapshot.exists()) {
        const val = snapshot.val() as Record<string, Partial<IndustryCategoryConfig>>;
        Object.entries(val).forEach(([categoryId, rawCfg]) => {
          next[categoryId] = normalizeCategoryConfig(categoryId, rawCfg);
        });
      }
      callback(next);
    },
    (error) => {
      console.error('subscribeToSystemIndustryConfigs error:', error);
      callback(buildDefaults());
    }
  );

  return () => off(configRef, 'value', listener);
}

export function subscribeToBrandIndustryOverride(
  brandId: string,
  callback: (override: BrandIndustryOverride | null) => void
) {
  const db = getDatabaseInstance();
  if (!db || !brandId || brandId === 'all') {
    callback(null);
    return () => {};
  }

  const ovRef = child(ref(db), `brands/${brandId}/industryOverrides`);
  const listener = onValue(
    ovRef,
    (snapshot) => {
      callback(snapshot.exists() ? (snapshot.val() as BrandIndustryOverride) : null);
    },
    (error) => {
      console.error('subscribeToBrandIndustryOverride error:', error);
      callback(null);
    }
  );

  return () => off(ovRef, 'value', listener);
}

export async function saveSystemIndustryConfigAsync(
  config: IndustryCategoryConfig
): Promise<IndustryCategoryConfig> {
  const db = ensureDb();
  const next: IndustryCategoryConfig = {
    ...config,
    version: (config.version || 1) + 1,
    updatedAt: new Date().toISOString(),
  };
  await set(ref(db, `industryConfig/defaults/${config.categoryId}`), stripUndefined(next));
  return next;
}

export async function resetSystemIndustryConfigAsync(
  categoryId: string
): Promise<IndustryCategoryConfig> {
  const fresh = normalizeCategoryConfig(categoryId, null);
  return saveSystemIndustryConfigAsync(fresh);
}

export async function syncPublicBrandConfigAsync(
  brandId: string,
  categoryId: string
): Promise<void> {
  const db = getDatabaseInstance();
  if (!db || !brandId || !categoryId) return;
  const resolved = await getResolvedBrandIndustryConfigAsync(brandId, categoryId);
  await set(child(ref(db), `publicBrandConfigs/${brandId}`), stripUndefined(resolved));
}

export async function saveBrandIndustryOverrideAsync(
  brandId: string,
  override: BrandIndustryOverride
): Promise<void> {
  const db = ensureDb();
  const payload: BrandIndustryOverride = {
    ...override,
    version: (override.version || 1) + 1,
    updatedAt: new Date().toISOString(),
  };
  await set(child(ref(db), `brands/${brandId}/industryOverrides`), stripUndefined(payload));
  await syncPublicBrandConfigAsync(brandId, override.categoryId);
}

export async function clearBrandIndustryOverrideAsync(brandId: string): Promise<void> {
  const db = ensureDb();
  await set(child(ref(db), `brands/${brandId}/industryOverrides`), null);
  await set(child(ref(db), `publicBrandConfigs/${brandId}`), null);
}

export async function getSystemIndustryCategoryConfigAsync(
  categoryId: string
): Promise<IndustryCategoryConfig> {
  const db = getDatabaseInstance();
  if (db && categoryId) {
    try {
      const sysSnap = await get(child(ref(db), `industryConfig/defaults/${categoryId}`));
      if (sysSnap.exists()) {
        return normalizeCategoryConfig(categoryId, sysSnap.val() as Partial<IndustryCategoryConfig>);
      }
    } catch (err) {
      console.error('Error loading system industry category config:', err);
    }
  }
  return normalizeCategoryConfig(categoryId, null);
}

export async function getPublicBrandIndustryConfigAsync(
  brandId: string,
  categoryId: string
): Promise<IndustryCategoryConfig> {
  const db = getDatabaseInstance();
  if (!db) return normalizeCategoryConfig(categoryId, null);

  try {
    if (brandId) {
      const pubSnap = await get(child(ref(db), `publicBrandConfigs/${brandId}`));
      if (pubSnap.exists()) {
        const val = pubSnap.val() as Partial<IndustryCategoryConfig>;
        if (!val.categoryId || val.categoryId === categoryId) {
          return normalizeCategoryConfig(categoryId, val);
        }
      }
    }

    const sysSnap = await get(child(ref(db), `industryConfig/defaults/${categoryId}`));
    if (sysSnap.exists()) {
      return normalizeCategoryConfig(categoryId, sysSnap.val() as Partial<IndustryCategoryConfig>);
    }
  } catch (err) {
    console.error('Error loading public brand industry config:', err);
  }

  return normalizeCategoryConfig(categoryId, null);
}

export async function getResolvedBrandIndustryConfigAsync(
  brandId: string,
  categoryId: string
): Promise<IndustryCategoryConfig> {
  const db = getDatabaseInstance();
  let sysCfg = normalizeCategoryConfig(categoryId, null);
  let brandOv: BrandIndustryOverride | null = null;

  if (db) {
    try {
      const sysSnap = await get(child(ref(db), `industryConfig/defaults/${categoryId}`));
      if (sysSnap.exists()) {
        sysCfg = normalizeCategoryConfig(categoryId, sysSnap.val() as Partial<IndustryCategoryConfig>);
      }
      if (brandId) {
        const ovSnap = await get(child(ref(db), `brands/${brandId}/industryOverrides`));
        if (ovSnap.exists()) {
          brandOv = ovSnap.val() as BrandIndustryOverride;
        }
      }
    } catch (err) {
      console.error('Error loading resolved industry config:', err);
    }
  }

  return mergeIndustryConfig(sysCfg, brandOv);
}

export function evaluateFieldVisibility(
  field: LeadFieldDefinition,
  selectedSubcategory: string,
  values: Record<string, string | string[] | undefined>
): boolean {
  if (field.isActive === false) return false;

  if (
    field.subcategoryIds &&
    field.subcategoryIds.length > 0 &&
    selectedSubcategory &&
    !field.subcategoryIds.includes(selectedSubcategory)
  ) {
    return false;
  }

  if (!field.rules || field.rules.length === 0) return true;

  return field.rules.every((rule) => {
    const depVal = values[rule.dependsOnFieldKey];
    const normalizedDep = Array.isArray(depVal)
      ? depVal.map((v) => v.toLowerCase())
      : [String(depVal || '').trim().toLowerCase()];

    if (rule.operator === 'not_empty') {
      return normalizedDep.some((v) => v.length > 0);
    }
    const targetSet = new Set((rule.values || []).map((v) => v.trim().toLowerCase()));
    if (rule.operator === 'equals' || rule.operator === 'in') {
      return normalizedDep.some((v) => v && targetSet.has(v));
    }
    return true;
  });
}

export function getVisibleFieldOptions(
  field: LeadFieldDefinition,
  values: Record<string, string | string[] | undefined>
): LeadFieldOption[] {
  return (field.options || [])
    .filter((o) => o.isActive !== false)
    .filter((opt) => {
      if (!opt.visibleWhen || !opt.visibleWhen.fieldKey || !opt.visibleWhen.values?.length) {
        return true;
      }
      const parentVal = values[opt.visibleWhen.fieldKey];
      const normalizedParent = Array.isArray(parentVal)
        ? parentVal.map((v) => v.trim().toLowerCase())
        : [String(parentVal || '').trim().toLowerCase()];
      // When parent hasn't been picked yet, keep all options visible so users can browse
      if (normalizedParent.every((v) => !v)) return true;
      const allowed = new Set(opt.visibleWhen.values.map((v) => v.trim().toLowerCase()));
      return normalizedParent.some((v) => allowed.has(v));
    });
}

export function validateDynamicLeadFields(params: {
  config: IndustryCategoryConfig | null;
  subcategory: string;
  values: Record<string, string | string[]>;
  preservedValues?: Record<string, string | string[]>;
}): Record<string, string> {
  const { config, subcategory, values, preservedValues = {} } = params;
  const errors: Record<string, string> = {};
  if (!config) return errors;

  config.fields.forEach((field) => {
    if (!evaluateFieldVisibility(field, subcategory, values)) return;

    const val = values[field.fieldKey];
    const empty = Array.isArray(val) ? val.length === 0 : !String(val || '').trim();
    if (field.isRequired && empty) {
      errors[field.fieldKey] = `${field.label} is required`;
      return;
    }

    if (!empty && (field.fieldType === 'select' || field.fieldType === 'multiselect')) {
      const visibleOptions = new Set(getVisibleFieldOptions(field, values).map((o) => o.value));
      const prevRaw = preservedValues[field.fieldKey];
      const prevSet = new Set(
        Array.isArray(prevRaw) ? prevRaw : prevRaw ? [String(prevRaw)] : []
      );
      const selectedVals = Array.isArray(val) ? val : [String(val)];
      const invalid = selectedVals.find((v) => !visibleOptions.has(v) && !prevSet.has(v));
      if (invalid && (field.options || []).length > 0) {
        errors[field.fieldKey] = `Invalid or inactive option "${invalid}" for ${field.label}`;
      }
    }

    if (!empty && (field.fieldType === 'number' || field.fieldType === 'currency')) {
      const num = Number(val);
      if (Number.isNaN(num) || num < 0) {
        errors[field.fieldKey] = `${field.label} must be a valid positive number`;
      }
    }
  });

  return errors;
}

export function extractLeadDynamicValues(
  lead: Lead,
  config?: IndustryCategoryConfig | null
): Record<string, string | string[]> {
  const result: Record<string, string | string[]> = {};
  const data = lead.data || {};
  const storedCustom = data.customFields;
  if (storedCustom && typeof storedCustom === 'object') {
    Object.entries(storedCustom).forEach(([k, v]) => {
      if (Array.isArray(v)) {
        result[k] = v.map(String);
      } else if (v !== undefined && v !== null) {
        result[k] = String(v);
      }
    });
  }

  if (config) {
    config.fields.forEach((f) => {
      if (result[f.fieldKey] !== undefined) return;
      const legacyVal = (data as Record<string, unknown>)[f.fieldKey];
      if (Array.isArray(legacyVal)) {
        result[f.fieldKey] = legacyVal.map(String);
      } else if (legacyVal !== undefined && legacyVal !== null && legacyVal !== '') {
        result[f.fieldKey] = String(legacyVal);
      }
    });
    if (
      config.primaryValueFieldKey &&
      result[config.primaryValueFieldKey] === undefined &&
      (data.amount !== undefined || data.loanAmount !== undefined)
    ) {
      const amt = data.amount ?? data.loanAmount;
      if (amt !== undefined && amt !== null && amt !== '') {
        result[config.primaryValueFieldKey] = String(amt);
      }
    }
    if (
      config.primaryTypeFieldKey &&
      result[config.primaryTypeFieldKey] === undefined &&
      (data.primaryOffering || data.loanType)
    ) {
      result[config.primaryTypeFieldKey] = String(data.primaryOffering || data.loanType);
    }
  }

  return result;
}

export function getOptionDisplayLabel(
  field: LeadFieldDefinition | undefined,
  rawValue: string | string[] | undefined
): string {
  if (rawValue === undefined || rawValue === null) return '-';
  if (Array.isArray(rawValue)) {
    if (rawValue.length === 0) return '-';
    return rawValue
      .map((val) => {
        const opt = field?.options?.find((o) => o.value === val || o.label.toLowerCase() === val.toLowerCase());
        return opt ? opt.label : val.replace(/-/g, ' ');
      })
      .join(', ');
  }
  const str = String(rawValue).trim();
  if (!str) return '-';
  const opt = field?.options?.find((o) => o.value === str || o.label.toLowerCase() === str.toLowerCase());
  return opt ? opt.label : str.replace(/-/g, ' ');
}

export function getLeadPrimaryOfferingDisplay(
  lead: Lead,
  config?: IndustryCategoryConfig | null
): { raw: string; label: string } {
  const data = lead.data || {};
  if (config) {
    const primaryField = config.fields.find((f) => f.fieldKey === config.primaryTypeFieldKey);
    const val = data.customFields?.[config.primaryTypeFieldKey] ?? data.primaryOffering ?? data.loanType;
    if (val) {
      const raw = Array.isArray(val) ? val[0] || '' : String(val);
      return { raw, label: getOptionDisplayLabel(primaryField, raw) };
    }
  }

  const fallback = data.primaryOffering || data.loanType || lead.category || '';
  return {
    raw: String(fallback),
    label: fallback ? String(fallback).replace(/-/g, ' ') : '-',
  };
}

export function getLeadPrimaryValueNumber(
  lead: Lead,
  config?: IndustryCategoryConfig | null
): number | null {
  const data = lead.data || {};
  const candidates: Array<unknown> = [];
  if (config?.primaryValueFieldKey) {
    candidates.push(data.customFields?.[config.primaryValueFieldKey]);
  }
  candidates.push(data.amount, data.loanAmount);

  for (const val of candidates) {
    if (val !== undefined && val !== null && val !== '') {
      const num = Number(val);
      if (!Number.isNaN(num)) return num;
    }
  }
  return null;
}

export function buildLeadIndustryStoragePayload(params: {
  config: IndustryCategoryConfig | null;
  subcategory: string;
  customValues: Record<string, string | string[]>;
}) {
  const { config, subcategory, customValues } = params;
  if (!config) {
    return {
      industryCategory: undefined,
      industrySubcategory: undefined,
      primaryOffering: undefined,
      customFields: undefined,
      configVersion: undefined,
      amount: undefined,
      loanType: undefined,
      loanAmount: undefined,
      monthlyIncome: undefined,
      employmentType: undefined,
      propertyType: undefined,
    };
  }

  const cleanCustom: Record<string, string | string[]> = {};
  config.fields.forEach((field) => {
    if (!evaluateFieldVisibility(field, subcategory, customValues)) return;
    const val = customValues[field.fieldKey];
    if (Array.isArray(val)) {
      if (val.length > 0) cleanCustom[field.fieldKey] = val;
    } else if (val !== undefined && String(val).trim() !== '') {
      cleanCustom[field.fieldKey] = String(val).trim();
    }
  });

  const primaryTypeRaw = cleanCustom[config.primaryTypeFieldKey];
  const primaryOffering = Array.isArray(primaryTypeRaw)
    ? primaryTypeRaw[0]
    : primaryTypeRaw
      ? String(primaryTypeRaw)
      : undefined;

  const primaryValueRaw = config.primaryValueFieldKey
    ? cleanCustom[config.primaryValueFieldKey]
    : undefined;
  const amount =
    primaryValueRaw && !Array.isArray(primaryValueRaw) ? String(primaryValueRaw) : undefined;

  const isBanking = config.categoryId === 'banking-finance';

  return {
    industryCategory: config.categoryId,
    industrySubcategory: subcategory || undefined,
    primaryOffering,
    customFields: Object.keys(cleanCustom).length > 0 ? cleanCustom : undefined,
    configVersion: config.version,
    amount,
    ...(isBanking
      ? {
          loanType: primaryOffering,
          loanAmount: amount,
          monthlyIncome:
            typeof cleanCustom.monthlyIncome === 'string' ? cleanCustom.monthlyIncome : undefined,
          employmentType:
            typeof cleanCustom.employmentType === 'string' ? cleanCustom.employmentType : undefined,
          propertyType:
            typeof cleanCustom.propertyType === 'string' ? cleanCustom.propertyType : undefined,
        }
      : {}),
  };
}
