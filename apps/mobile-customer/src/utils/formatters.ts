import { env } from '../config/env';

const API_ORIGIN = env.API_BASE_URL.replace(/\/api\/?$/, '');

export function resolveImageUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  const trimmed = String(path).trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('data:')) {
    return trimmed;
  }
  return `${API_ORIGIN}/${trimmed.replace(/^\/+/, '')}`;
}

export function formatCurrency(value: string | number | null | undefined): string {
  const num = Number(value ?? 0);
  return `₹${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value.replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value.replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatStatusLabel(status: string): string {
  return status
    .split('_')
    .map(word => word.charAt(0) + word.slice(1).toLowerCase())
    .join(' ');
}

export function calcDiscountPercent(mrp: number, price: number): number {
  if (!mrp || mrp <= price) return 0;
  return Math.round(((mrp - price) / mrp) * 100);
}

export function variantLabel(variant: { attribute_values?: Array<{ value: string }>; size_label?: string | null; color_name?: string | null; design_name?: string | null; sku?: string }): string {
  if (variant.attribute_values && variant.attribute_values.length > 0) {
    return variant.attribute_values.map(v => v.value).join(' / ');
  }
  return variant.size_label || variant.color_name || variant.design_name || variant.sku || 'Pack';
}
