export const colors = {
  navy: '#0E1C47',
  primary: '#243D91',
  primaryLight: '#304DAC',
  primaryDark: '#0E1C47',
  primaryTint: '#EEF2FC',
  primarySubtle: '#F5F7FC',
  gold: '#F4C46A',
  goldLight: '#FDE68A',
  goldTint: '#FEF3C7',
  goldDark: '#92400E',
  accent: '#F4C46A',
  background: '#FFFFFF',
  surface: '#FFFFFF',
  border: '#E4E9F3',
  text: '#0E1C47',
  textMuted: '#5E6B8A',
  danger: '#EF4444',
  discount: '#15803D',
  badgeDiscount: '#E74724',
  success: '#15803D',
  successTint: '#DCFCE7',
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
