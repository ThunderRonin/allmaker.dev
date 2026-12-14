import content from './portfolio.json';

export const profile = content.profile;
export const projects = content.projects;
export const experience = content.experience;
export const services = content.services;
export const notes = content.notes;
export const testimonials = content.testimonials;

export type Project = (typeof projects)[number];
export type Note = (typeof notes)[number];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const formatMonth = (value: string) => {
  const [year, month] = value.split('-');
  const label = MONTHS[Number(month) - 1] ?? month;
  return `${label} ${year}`;
};

export function formatPeriod(item: { start?: string | null; end?: string | null }) {
  if (!item.start) return '';
  const end = item.end ? formatMonth(item.end) : 'present';
  return `${formatMonth(item.start)} – ${end}`;
}
