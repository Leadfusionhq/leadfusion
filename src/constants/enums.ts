export const USER_ROLE = {
  // SUPER_ADMIN: 'SUPER_ADMIN',
  USER: 'USER',
  ADMIN: 'ADMIN',
} as const;
export const LEAD_TYPE = {
  SOLAR_RESIDENTIAL: 'SOLAR_RESIDENTIAL',
  BATTERY: 'BATTERY', // battery storage, separate from solar (Dec 26 2026)
  SOLAR_AND_BATTERY: 'SOLAR_AND_BATTERY', // buyer takes both solar and battery (Dec 28 2026)
  ROOFING: 'ROOFING',
  GUTTERS: 'GUTTERS',
  HVAC: 'HVAC',
  ROOF_CLEANING: 'ROOF_CLEANING',
} as const;

// What the buyer sees for each product / lead type.
export const LEAD_TYPE_LABEL: Record<string, string> = {
  SOLAR_RESIDENTIAL: 'Solar',
  BATTERY: 'Battery',
  SOLAR_AND_BATTERY: 'Solar and Battery',
  ROOFING: 'Roofing',
  GUTTERS: 'Gutters',
  HVAC: 'HVAC',
  ROOF_CLEANING: 'Roof Cleaning',
};
export const leadTypeLabel = (t?: string | null) => (t ? LEAD_TYPE_LABEL[t] || t.replace(/_/g, ' ') : '');

export const EXCLUSIVITY = {
  EXCLUSIVE: 'EXCLUSIVE',
  // NON_EXCLUSIVE: 'NON_EXCLUSIVE',
  // SHARED: 'SHARED',
  // WARM_TRANSFER: 'WARM_TRANSFER',
  // APPOINTMENT: 'APPOINTMENT',
} as const;

export const PAYMENT_TYPE = {
  PREPAID: 'prepaid',
  PAY_AS_YOU_GO: 'payasyougo',
} as const;

export const STATUS = {
  PENDING: 'PENDING',
  ACTIVE: 'ACTIVE',
  //   PAUSED: 'PAUSED',
  //   REJECTED: 'REJECTED',
} as const;

export const LANGUAGE = {
  ENGLISH: 'ENGLISH',
  SPANISH: 'SPANISH',
} as const;

export const UTILITIES = {
  INCLUDE_ALL: 'INCLUDE_ALL',
  EXCLUDE_SOME: 'EXCLUDE_SOME',
  INCLUDE_SOME: 'INCLUDE_SOME',
} as const;

export const DAYS_OF_WEEK = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
  'SUNDAY',
] as const;
