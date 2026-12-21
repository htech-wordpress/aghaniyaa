import { defaultBranches } from './branches';
import { defaultStats } from './stats';

interface WebMcpToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  execute: (input: Record<string, unknown>) => Promise<Record<string, unknown>> | Record<string, unknown>;
}

interface NavigatorWithModelContext extends Navigator {
  modelContext?: {
    registerTool?: (tool: WebMcpToolDefinition) => void;
    provideContext?: (context: { tools: WebMcpToolDefinition[] }) => void;
  };
}

let registered = false;

export function registerWebMcpTools(): void {
  if (registered || typeof navigator === 'undefined') return;
  const modelContext = (navigator as NavigatorWithModelContext).modelContext;
  if (!modelContext) return;

  const tools: WebMcpToolDefinition[] = [
    {
      name: 'list_loan_products',
      description:
        'List available retail, home, personal, business, LAP, education, auto, and gold loan products offered by Aghaniya Enterprises LLP.',
      inputSchema: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: 'Optional keyword filter such as "home", "business", "lap", or "car".',
          },
        },
      },
      execute: (input) => {
        const q = String(input?.query || '').trim().toLowerCase();
        const items = defaultStats.loanProducts
          .filter(
            (p) =>
              !q ||
              p.title.toLowerCase().includes(q) ||
              p.description.toLowerCase().includes(q) ||
              p.id.toLowerCase().includes(q)
          )
          .map((p) => ({
            id: p.id,
            title: p.title,
            description: p.description,
            interestRate: p.interestRate || 'Contact for quote',
            url: `https://aghaniyaenterprises.com${p.route}`,
          }));
        return { count: items.length, products: items };
      },
    },
    {
      name: 'calculate_emi',
      description:
        'Calculate monthly loan EMI, total interest payable, and total repayment amount for a principal, annual interest rate, and tenure in months.',
      inputSchema: {
        type: 'object',
        properties: {
          principal: { type: 'number', description: 'Principal loan amount in INR' },
          annualRate: { type: 'number', description: 'Annual interest rate percentage (e.g. 8.5)' },
          tenureMonths: { type: 'number', description: 'Repayment period in months (e.g. 240)' },
        },
        required: ['principal', 'annualRate', 'tenureMonths'],
      },
      execute: (input) => {
        const P = Number(input?.principal) || 0;
        const annual = Number(input?.annualRate) || 0;
        const n = Math.max(1, Math.round(Number(input?.tenureMonths) || 1));
        const r = annual / 12 / 100;
        const emi =
          r === 0 ? P / n : (P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
        const totalPayment = emi * n;
        const totalInterest = totalPayment - P;
        return {
          principal: P,
          annualRate: annual,
          tenureMonths: n,
          monthlyEmi: Math.round(emi),
          totalInterest: Math.round(totalInterest),
          totalPayment: Math.round(totalPayment),
          currency: 'INR',
        };
      },
    },
    {
      name: 'get_contact_branches',
      description:
        'Get official head office, branch addresses, phone numbers, and contact emails for Aghaniya Enterprises LLP.',
      inputSchema: {
        type: 'object',
        properties: {},
      },
      execute: () => ({
        organization: 'Aghaniya Enterprises LLP',
        email: 'aghaniyaenterprises@gmail.com',
        supportEmail: 'support@aghaniyaenterprises.com',
        phone: '+91 70585 19247',
        headOffice: defaultStats.addresses[0],
        branches: defaultBranches,
        contactPage: 'https://aghaniyaenterprises.com/contact',
      }),
    },
  ];

  try {
    if (typeof modelContext.registerTool === 'function') {
      tools.forEach((tool) => modelContext.registerTool!(tool));
    } else if (typeof modelContext.provideContext === 'function') {
      modelContext.provideContext({ tools });
    }
    registered = true;
  } catch {
    // Browser environment may restrict or partially implement modelContext
  }
}
