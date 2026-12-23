export interface AppTheme {
  primary: string;
  primaryText: string;
  primaryLight: string;
  primaryDark: string;
  secondary: string;
  background: string;
  surface: string;
  surfaceAlt: string;
  sidebar: string;
  sidebarText: string;
  sidebarActive: string;
  text: string;
  textSecondary: string;
  border: string;
  success: string;
  warning: string;
  error: string;
  info: string;
  fontFamily: string;
  numberFont: string;
  borderRadius: number;
  spacing: number;
  density: 'comfortable' | 'compact' | 'spacious';
  headerGradient: string;
  cardShadow: string;
  cardStyle: 'elevated' | 'bordered' | 'flat' | 'soft';
  buttonStyle: 'pill' | 'square' | 'outline' | 'rounded';
  tableStyle: 'clean' | 'striped' | 'bordered' | 'minimal';
  kpiLayout: 'standard' | 'compact' | 'horizontal' | 'centered';
}

// Exact theme values matching preview — no MUI derivation needed
const THEME: AppTheme = {
  primary: "#0369A1",
  primaryText: "#0369A1",
  primaryLight: "#74ADCB",
  primaryDark: "#024F79",
  secondary: "#14B8A6",
  background: "#F5F6FD",
  surface: "#FFFFFF",
  surfaceAlt: "#FAFBFD",
  sidebar: "#FFFFFF",
  sidebarText: "#475467",
  sidebarActive: "#0369A1",
  text: "#0B1220",
  textSecondary: "#667085",
  border: "#EDF1F6",
  success: "#067647",
  warning: "#B54708",
  error: "#B42318",
  info: "#2563EB",
  fontFamily: "\"Inter\", system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif",
  numberFont: "\"Inter\", system-ui, sans-serif",
  borderRadius: 16,
  spacing: 20,
  density: "comfortable",
  headerGradient: "linear-gradient(135deg, #0369A1 0%, #024F79 100%)",
  cardShadow: "0 10px 30px rgba(31,41,90,.06), 0 0 0 1px rgba(15,23,42,.04)",
  cardStyle: "flat",
  buttonStyle: "rounded",
  tableStyle: "clean",
  kpiLayout: "standard",
};

export function useAppTheme(): AppTheme {
  return THEME;
}
