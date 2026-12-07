import { z } from 'zod';

export function isAllowedProfileImage(value: string): boolean {
  if (!value) return true;
  if (/^https?:\/\//i.test(value)) return true;
  return value.startsWith('/pfp/') && value.length > 5 && !value.includes('..') && !value.slice(5).includes('/') && !/[?#\\]/.test(value);
}

export const profileImageSchema = z.string().trim().max(500).refine(isAllowedProfileImage, 'Use an http, https, or built-in avatar image.');
export const genderSchema = z.enum(['male', 'female', 'trans', 'other', '']);
export type UserGender = z.infer<typeof genderSchema>;
export const dateOfBirthSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
  const date = new Date(value + 'T00:00:00.000Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, 'Enter a valid date.');

export function dateOnly(value?: Date | string | null) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
}
