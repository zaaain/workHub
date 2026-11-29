/*
 * WorkHub API contracts — KEEP IDENTICAL in both projects:
 *   frontend/src/types/contracts/  <->  backend/src/common/contracts/
 * Change both in the same piece of work and bump CONTRACTS_VERSION (version.ts).
 * Long term the backend publishes an OpenAPI spec and the frontend generates these types from it.
 */

/** Company profile + policies (`GET/PATCH /company/settings`, COMPANY_ADMIN). */
export interface CompanySettingsDto {
  name: string;
  slogan: string;
  /** National Tax Number. */
  ntn: string;
  /** Sales-tax registration number. */
  taxNumber: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  logoUrl: string;
  primaryColor: string;
  /** Office start, `HH:mm` (24h). */
  workStart: string;
  /** Minutes after `workStart` a check-in still counts as on time. */
  graceMinutes: number;
  /** Paid leave allowance per year. */
  leavePolicy: { annual: number; sick: number; casual: number };
  /** Every N late arrivals in a month deduct one day's pay (0 = never). */
  latesPerDeduction: number;
}

export type UpdateCompanySettingsRequestDto = Partial<Omit<CompanySettingsDto, 'logoUrl'>>;

/** Logo upload limits (enforced by the API; the UI checks first). */
export const LOGO_MAX_BYTES = 512 * 1024;
export const LOGO_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
