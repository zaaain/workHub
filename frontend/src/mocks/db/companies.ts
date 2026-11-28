import type { CompanyDto } from '@workhub/shared-types';

function logo(letter: string, color: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" rx="10" fill="${color}"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" font-family="system-ui,sans-serif" font-size="20" font-weight="700" fill="#fff">${letter}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export interface MockCompany extends CompanyDto {
  plan: 'starter' | 'business' | 'enterprise';
  status: 'active' | 'trial' | 'suspended';
  employees: number;
  createdAt: string;
}

export const companies: MockCompany[] = [
  {
    id: 'cmp_acme',
    name: 'Acme Corporation',
    slug: 'acme',
    branding: { logoUrl: logo('A', '#0284c7'), primaryColor: '#0284c7' },
    enabledModules: ['team', 'hr', 'attendance', 'payroll', 'tasks', 'comms', 'accounting'],
    plan: 'enterprise',
    status: 'active',
    employees: 248,
    createdAt: '2025-03-14',
  },
  {
    id: 'cmp_beta',
    name: 'Beta Traders',
    slug: 'beta',
    branding: { logoUrl: logo('B', '#c026d3'), primaryColor: '#c026d3' },
    enabledModules: ['team', 'tasks'],
    plan: 'starter',
    status: 'trial',
    employees: 17,
    createdAt: '2026-08-02',
  },
];
