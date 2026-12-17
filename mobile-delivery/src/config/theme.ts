export const colors = {
  navy: '#0E1C47',
  primary: '#1E3A8A',
  primaryLight: '#EEF2FF',
  primaryDark: '#0E1C47',
  gold: '#F59E0B',
  goldSoft: '#FEF3C7',
  background: '#F3F6FB',
  surface: '#FFFFFF',
  border: '#E2E8F0',
  text: '#0F172A',
  textMuted: '#64748B',
  danger: '#DC2626',
  success: '#16A34A',
  warning: '#D97706',
};

export const cardShadow = {
  shadowColor: '#0E1C47',
  shadowOffset: { width: 0, height: 3 },
  shadowOpacity: 0.06,
  shadowRadius: 8,
  elevation: 2,
};

export const statusColors: Record<string, { bg: string; fg: string }> = {
  PENDING: { bg: '#FEF3C7', fg: '#92400E' },
  ASSIGNED: { bg: '#E0E7FF', fg: '#1E3A8A' },
  PICKED_UP: { bg: '#E0E7FF', fg: '#1E3A8A' },
  IN_TRANSIT: { bg: '#DBEAFE', fg: '#1D4ED8' },
  OUT_FOR_DELIVERY: { bg: '#FEF3C7', fg: '#B45309' },
  DELIVERED: { bg: '#DCFCE7', fg: '#166534' },
  FAILED: { bg: '#FEE2E2', fg: '#991B1B' },
  RETURN_INITIATED: { bg: '#FEF3C7', fg: '#92400E' },
  RETURNED: { bg: '#F1F5F9', fg: '#475569' },
  PAID: { bg: '#DCFCE7', fg: '#166534' },
  COLLECTED: { bg: '#DCFCE7', fg: '#166534' },
  NOT_APPLICABLE: { bg: '#F1F5F9', fg: '#475569' },
  RECONCILED: { bg: '#DCFCE7', fg: '#166534' },
  REFUNDED: { bg: '#F1F5F9', fg: '#475569' },
  PARTIALLY_REFUNDED: { bg: '#FEF3C7', fg: '#92400E' },
};

export function getStatusColor(status: string): { bg: string; fg: string } {
  return statusColors[status] ?? { bg: '#F1F5F9', fg: '#475569' };
}
