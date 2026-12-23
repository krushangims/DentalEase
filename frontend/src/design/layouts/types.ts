/**
 * The props the preview's layouts take (design/layouts), filled from the
 * app's own menu by layouts/MainLayout.tsx.
 */
import React from 'react';

export type LayoutType = string;
/** A menu section of this app ("Clinical Records"), not a catalogue category. */
export type NavCategory = string;

export interface NavItem {
  id: string;
  label: string;
  /** the menu item's own icon element */
  icon: any;
  /** the route */
  page: string;
}

export interface CategorizedNavItem extends NavItem {
  category: NavCategory;
}

export interface LayoutConfig {
  appName: string;
  navigation: NavItem[];
  logoUrl: string | null;
  logoMark: string | null;
  complianceBadges: string[];
  userDisplayName: string;
  userRole: string;
  /** opens the account menu (language, sign out) */
  onAccount?: (anchor: HTMLElement) => void;
  [key: string]: any;
}

export interface LayoutProps {
  config: LayoutConfig;
  theme: any;
  isDark: boolean;
  seed: string;
  activePage: string;
  isPublicPage: boolean;
  onPageChange: (page: string) => void;
  navigation: NavItem[];
  categorizedNavigation: CategorizedNavItem[];
  renderPage: () => React.ReactNode;
  designSwitcher: React.ReactNode;
  renderActionBar: () => React.ReactNode;
  selectedPatient: { fullName: string } | null;
  complianceBadges: string[];
  userDisplayName: string;
  userRole: string;
  isDialog: boolean;
  onClose?: () => void;
  onExpandFullscreen?: () => void;
  onOpenNewWindow?: () => void;
}
