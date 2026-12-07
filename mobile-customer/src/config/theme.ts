export const colors = {
  primary: '#9F2089',
  primaryDark: '#7B166A',
  primaryTint: '#FDF2FA',
  primarySubtle: '#FAF7FB',
  accent: '#9F2089',
  background: '#FFFFFF',
  surface: '#FFFFFF',
  border: '#ECE8F0',
  text: '#18181B',
  textMuted: '#6B7280',
  danger: '#EF4444',
  discount: '#038D63',
  success: '#038D63',
  warning: '#F59E0B',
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
