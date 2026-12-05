export const colors = {
  primary: '#0f766e',
  primaryDark: '#0b544e',
  background: '#f8fafc',
  surface: '#ffffff',
  border: '#e2e8f0',
  text: '#0f172a',
  textMuted: '#64748b',
  danger: '#dc2626',
  success: '#16a34a',
  warning: '#d97706',
};

export const statusColors: Record<string, { bg: string; fg: string }> = {
  PENDING: { bg: '#fef3c7', fg: '#92400e' },
  ASSIGNED: { bg: '#e0e7ff', fg: '#3730a3' },
  PICKED_UP: { bg: '#e0e7ff', fg: '#3730a3' },
  IN_TRANSIT: { bg: '#dbeafe', fg: '#1e40af' },
  OUT_FOR_DELIVERY: { bg: '#cffafe', fg: '#155e75' },
  DELIVERED: { bg: '#dcfce7', fg: '#166534' },
  FAILED: { bg: '#fee2e2', fg: '#991b1b' },
  RETURN_INITIATED: { bg: '#fef3c7', fg: '#92400e' },
  RETURNED: { bg: '#f1f5f9', fg: '#475569' },
  PAID: { bg: '#dcfce7', fg: '#166534' },
  COLLECTED: { bg: '#dcfce7', fg: '#166534' },
  NOT_APPLICABLE: { bg: '#f1f5f9', fg: '#475569' },
  RECONCILED: { bg: '#dcfce7', fg: '#166534' },
  REFUNDED: { bg: '#f1f5f9', fg: '#475569' },
  PARTIALLY_REFUNDED: { bg: '#fef3c7', fg: '#92400e' },
};

export function getStatusColor(status: string): { bg: string; fg: string } {
  return statusColors[status] ?? { bg: '#f1f5f9', fg: '#475569' };
}
