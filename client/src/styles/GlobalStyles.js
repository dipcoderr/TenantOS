import { createGlobalStyle } from 'styled-components';

/**
 * Global styles driven by dynamic CSS custom properties injected at runtime
 * by TenantThemeContext for instant white-labeling across subdomains.
 */
export const GlobalStyles = createGlobalStyle`
  :root {
    --brand-primary: #2563EB;
    --brand-primary-hover: #1D4ED8;
    --brand-accent: #0F172A;
    --brand-surface-tint: #EFF6FF;
    --bg-canvas: #F8FAFC;
    --bg-surface: #FFFFFF;
    --bg-subtle: #F1F5F9;
    --text-primary: #0F172A;
    --text-secondary: #475569;
    --text-muted: #64748B;
    --border-color: #E2E8F0;
    --border-strong: #CBD5E1;
    --success: #059669;
    --success-bg: #ECFDF5;
    --danger: #DC2626;
    --danger-bg: #FEF2F2;
    --warning: #D97706;
    --warning-bg: #FFFBEB;
    --radius-sm: 8px;
    --radius-md: 12px;
    --radius-lg: 16px;
    --shadow-sm: 0 1px 2px rgba(15, 23, 42, 0.05);
    --shadow-md: 0 6px 20px rgba(15, 23, 42, 0.06);
  }

  [data-theme="dark"] {
    --bg-canvas: #0B1120;
    --bg-surface: #111827;
    --bg-subtle: #1E293B;
    --text-primary: #F1F5F9;
    --text-secondary: #CBD5E1;
    --text-muted: #94A3B8;
    --border-color: #1F2937;
    --border-strong: #334155;
    --success-bg: rgba(5, 150, 105, 0.16);
    --danger-bg: rgba(220, 38, 38, 0.16);
    --warning-bg: rgba(217, 119, 6, 0.16);
    --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.35);
    --shadow-md: 0 10px 28px rgba(0, 0, 0, 0.45);
  }

  * {
    box-sizing: border-box;
  }

  html, body, #root {
    margin: 0;
    padding: 0;
    min-height: 100vh;
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    background: var(--bg-canvas);
    color: var(--text-primary);
    -webkit-font-smoothing: antialiased;
  }

  code, pre, .mono {
    font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
  }

  a {
    color: var(--brand-primary);
    text-decoration: none;
  }

  button, input, select, textarea {
    font-family: inherit;
  }
`;
