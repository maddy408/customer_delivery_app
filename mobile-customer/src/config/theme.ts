export const colors = {
  primary: '#dc2626',
  primaryDark: '#991b1b',
  accent: '#0f766e',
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
  CONFIRMED: { bg: '#e0e7ff', fg: '#3730a3' },
  PROCESSING: { bg: '#e0e7ff', fg: '#3730a3' },
  PACKED: { bg: '#dbeafe', fg: '#1e40af' },
  SHIPPED: { bg: '#dbeafe', fg: '#1e40af' },
  OUT_FOR_DELIVERY: { bg: '#cffafe', fg: '#155e75' },
  DELIVERED: { bg: '#dcfce7', fg: '#166534' },
  OUT_OF_STOCK: { bg: '#fee2e2', fg: '#991b1b' },
  CANCELLED: { bg: '#fee2e2', fg: '#991b1b' },
  RETURN_REQUESTED: { bg: '#fef3c7', fg: '#92400e' },
  RETURNED: { bg: '#f1f5f9', fg: '#475569' },
  REFUNDED: { bg: '#f1f5f9', fg: '#475569' },
  PAID: { bg: '#dcfce7', fg: '#166534' },
  FAILED: { bg: '#fee2e2', fg: '#991b1b' },
};

export function getStatusColor(status: string): { bg: string; fg: string } {
  return statusColors[status] ?? { bg: '#f1f5f9', fg: '#475569' };
}
