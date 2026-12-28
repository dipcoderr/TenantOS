import styled from 'styled-components';

export const PageHeader = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 24px;
  flex-wrap: wrap;
`;

export const PageTitle = styled.h1`
  margin: 0;
  font-size: 24px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--text-primary);
`;

export const PageSubtitle = styled.p`
  margin: 6px 0 0;
  font-size: 14px;
  color: var(--text-secondary);
`;

export const Card = styled.div`
  background: var(--bg-surface);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  padding: ${(p) => p.$pad || '20px'};
  box-shadow: var(--shadow-sm);
`;

export const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(${(p) => p.$cols || 3}, minmax(0, 1fr));
  gap: ${(p) => p.$gap || '16px'};

  @media (max-width: 1024px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  @media (max-width: 640px) {
    grid-template-columns: 1fr;
  }
`;

export const Button = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: ${(p) => (p.$sm ? '7px 12px' : '10px 16px')};
  border-radius: var(--radius-sm);
  font-size: ${(p) => (p.$sm ? '13px' : '14px')};
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
  border: 1px solid
    ${(p) =>
      p.$variant === 'outline'
        ? 'var(--border-strong)'
        : p.$variant === 'danger'
        ? 'var(--danger)'
        : 'transparent'};
  background: ${(p) =>
    p.$variant === 'outline'
      ? 'var(--bg-surface)'
      : p.$variant === 'danger'
      ? 'var(--danger)'
      : p.$variant === 'ghost'
      ? 'transparent'
      : 'var(--brand-primary)'};
  color: ${(p) =>
    p.$variant === 'outline' || p.$variant === 'ghost' ? 'var(--text-primary)' : '#FFFFFF'};

  &:hover:not(:disabled) {
    filter: brightness(0.95);
    background: ${(p) =>
      p.$variant === 'outline' || p.$variant === 'ghost'
        ? 'var(--bg-subtle)'
        : p.$variant === 'danger'
        ? 'var(--danger)'
        : 'var(--brand-primary-hover)'};
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

export const Badge = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  background: ${(p) =>
    p.$tone === 'success'
      ? 'var(--success-bg)'
      : p.$tone === 'danger'
      ? 'var(--danger-bg)'
      : p.$tone === 'warning'
      ? 'var(--warning-bg)'
      : p.$tone === 'brand'
      ? 'var(--brand-surface-tint)'
      : 'var(--bg-subtle)'};
  color: ${(p) =>
    p.$tone === 'success'
      ? 'var(--success)'
      : p.$tone === 'danger'
      ? 'var(--danger)'
      : p.$tone === 'warning'
      ? 'var(--warning)'
      : p.$tone === 'brand'
      ? 'var(--brand-primary)'
      : 'var(--text-secondary)'};
`;

export const Input = styled.input`
  width: 100%;
  padding: 9px 12px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-strong);
  background: var(--bg-surface);
  color: var(--text-primary);
  font-size: 14px;
  outline: none;

  &:focus {
    border-color: var(--brand-primary);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--brand-primary) 18%, transparent);
  }
`;

export const Select = styled.select`
  width: 100%;
  padding: 9px 12px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-strong);
  background: var(--bg-surface);
  color: var(--text-primary);
  font-size: 14px;
  outline: none;

  &:focus {
    border-color: var(--brand-primary);
  }
`;

export const Textarea = styled.textarea`
  width: 100%;
  padding: 9px 12px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-strong);
  background: var(--bg-surface);
  color: var(--text-primary);
  font-size: 14px;
  min-height: 76px;
  resize: vertical;
  outline: none;

  &:focus {
    border-color: var(--brand-primary);
  }
`;

export const Label = styled.label`
  display: block;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
  margin-bottom: 6px;
`;

export const Field = styled.div`
  margin-bottom: 14px;
`;

export const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
  font-size: 13.5px;

  th {
    text-align: left;
    padding: 10px 12px;
    font-size: 12px;
    font-weight: 600;
    color: var(--text-muted);
    text-transform: uppercase;
    letter-spacing: 0.04em;
    border-bottom: 1px solid var(--border-color);
  }

  td {
    padding: 12px;
    border-bottom: 1px solid var(--border-color);
    color: var(--text-primary);
    vertical-align: middle;
  }

  tr:last-child td {
    border-bottom: none;
  }
`;

export const AlertBanner = styled.div`
  padding: 11px 14px;
  border-radius: var(--radius-sm);
  font-size: 13.5px;
  margin-bottom: 16px;
  background: ${(p) =>
    p.$tone === 'danger'
      ? 'var(--danger-bg)'
      : p.$tone === 'success'
      ? 'var(--success-bg)'
      : 'var(--brand-surface-tint)'};
  color: ${(p) =>
    p.$tone === 'danger'
      ? 'var(--danger)'
      : p.$tone === 'success'
      ? 'var(--success)'
      : 'var(--brand-primary)'};
  border: 1px solid
    ${(p) =>
      p.$tone === 'danger'
        ? 'color-mix(in srgb, var(--danger) 25%, transparent)'
        : p.$tone === 'success'
        ? 'color-mix(in srgb, var(--success) 25%, transparent)'
        : 'color-mix(in srgb, var(--brand-primary) 22%, transparent)'};
`;

export const TenantAvatar = styled.div`
  width: ${(p) => p.$size || 38}px;
  height: ${(p) => p.$size || 38}px;
  border-radius: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: ${(p) => Math.round((p.$size || 38) * 0.38)}px;
  color: #ffffff;
  background: ${(p) => p.$bg || 'var(--brand-primary)'};
  overflow: hidden;
  flex-shrink: 0;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
`;
