import type en from '@/i18n/en.json';
import type { ModuleKey, Permission, Portal, Role } from '@/types/contracts';

import type { LucideIcon } from 'lucide-react';
import type { ComponentType } from 'react';

export type NavLabelKey = `nav.${keyof (typeof en)['nav']}`;

export interface NavMeta {
  /** i18n key, e.g. `nav.hr` */
  label: NavLabelKey;
  icon: LucideIcon;
  /** Lower comes first. */
  order: number;
  /** Show in the mobile bottom nav (max 4 per portal; the rest go into "More"). */
  primary?: boolean;
}

export type LazyPage = () => Promise<{ default: ComponentType }>;

/**
 * Single source of truth for a route. `buildRoutes` derives BOTH the router tree
 * and the navigation menu from these, so they can never disagree.
 */
export interface RouteManifest {
  /** Relative to the portal root (`''` = portal index), or to the parent for children. */
  path: string;
  portal: Portal;
  /** Route is only available if the company has this module enabled. */
  module?: ModuleKey;
  /** If set, only these roles may access the route. */
  roles?: readonly Role[];
  /** If set, the user must hold this permission. */
  permission?: Permission;
  lazy: LazyPage;
  nav?: NavMeta;
  children?: RouteManifest[];
}

export interface NavItem {
  id: string;
  label: NavLabelKey;
  icon: LucideIcon;
  to: string;
  order: number;
  primary: boolean;
  module?: ModuleKey;
  children: NavItem[];
}

export type LazyLayout = () => Promise<{ default: ComponentType }>;

/** One portal: its base path and the layout (sidebar + topbar shell) its pages render inside. */
export interface PortalDefinition {
  portal: Portal;
  basePath: `/${Portal}`;
  layout: LazyLayout;
}
