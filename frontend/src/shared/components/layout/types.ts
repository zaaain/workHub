import type { Role } from '@workhub/shared-types';

export interface ShellUser {
  name: string;
  email: string;
  avatarUrl?: string | undefined;
  role: Role;
}

export interface ShellBrand {
  name: string;
  logoUrl?: string | undefined;
  /** Shown under the brand name, e.g. "Super Admin" or "Company". */
  subtitle: string;
}
