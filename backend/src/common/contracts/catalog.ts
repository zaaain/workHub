/*
 * WorkHub API contracts — KEEP IDENTICAL in both projects:
 *   frontend/src/types/contracts/  <->  backend/src/common/contracts/
 * Change both in the same piece of work and bump CONTRACTS_VERSION (version.ts).
 * Long term the backend publishes an OpenAPI spec and the frontend generates these types from it.
 */

import type { ModuleKey } from './modules.js';

/*
 * Module catalog (marketplace). The Super Admin manages what is sold: name, description, price and
 * whether it is on sale. A catalog entry whose `key` is a ModuleKey is "shipped" (its screens exist
 * in the apps); any other key is announced as "coming soon" until its code ships.
 */

export const CATALOG_STATUSES = ['draft', 'published', 'retired'] as const;
export type CatalogStatus = (typeof CATALOG_STATUSES)[number];

/** How a company pays: per module, or one price for every shipped module. */
export const BILLING_PLANS = ['modular', 'suite'] as const;
export type BillingPlan = (typeof BILLING_PLANS)[number];

export interface CatalogModuleDto {
  /** Lowercase slug, unique. Shipped modules use a ModuleKey. */
  key: string;
  name: string;
  description: string;
  /** Monthly price per company, PKR. */
  price: number;
  status: CatalogStatus;
  /** Keys this module needs. Fixed by code for shipped modules. */
  dependencies: string[];
  /** True when the module's screens exist (key is a ModuleKey). */
  shipped: boolean;
  /** Companies (not suspended) using it. */
  companies: number;
  /** ISO date-time. */
  updatedAt: string;
}

export interface SuitePlanDto {
  name: string;
  /** Monthly price of the complete suite, PKR. */
  price: number;
  /** Sum of the shipped, published modules' prices (what the suite saves against). */
  listPrice: number;
  modules: ModuleKey[];
}

export interface CatalogDto {
  modules: CatalogModuleDto[];
  suite: SuitePlanDto;
}

export interface CreateCatalogModuleRequestDto {
  key: string;
  name: string;
  description: string;
  price: number;
  dependencies: string[];
}

export interface UpdateCatalogModuleRequestDto {
  name?: string;
  description?: string;
  price?: number;
  status?: CatalogStatus;
  dependencies?: string[];
}

export interface UpdateSuiteRequestDto {
  name: string;
  price: number;
}

export const MODULE_REQUEST_STATUSES = ['pending', 'approved', 'rejected', 'cancelled'] as const;
export type ModuleRequestStatus = (typeof MODULE_REQUEST_STATUSES)[number];

/** A company asks to change its modules / plan; the Super Admin approves or rejects. */
export interface ModuleRequestDto {
  id: string;
  companyId: string;
  companyName: string;
  requestedBy: string;
  plan: BillingPlan;
  /** The complete set of modules the company wants (excluding core). */
  modules: ModuleKey[];
  /** What the company pays monthly if approved, PKR. */
  monthlyFee: number;
  note: string | null;
  status: ModuleRequestStatus;
  decisionNote: string | null;
  /** ISO date-time. */
  createdAt: string;
  decidedAt: string | null;
}

export interface CreateModuleRequestDto {
  plan: BillingPlan;
  modules: ModuleKey[];
  note?: string;
}

export interface DecideModuleRequestDto {
  decision: 'approve' | 'reject';
  note?: string;
}

/** `GET /company/modules`: the company's own subscription and what it can buy. */
export interface CompanyModulesDto {
  plan: BillingPlan;
  enabledModules: ModuleKey[];
  monthlyFee: number;
  /** Published modules (shipped ones can be requested; others are coming soon). */
  catalog: CatalogModuleDto[];
  suite: SuitePlanDto;
  requests: ModuleRequestDto[];
}
