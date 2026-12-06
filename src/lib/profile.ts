import { z } from 'zod';

export const profileImageSchema = z.string().trim().max(500).refine(value => !value || /^https?:\/\//i.test(value), 'Use an http or https image link.');
export const dateOfBirthSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
  const date = new Date(value + 'T00:00:00.000Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, 'Enter a valid date.');

export function dateOnly(value?: Date | string | null) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
}
