// Canonical department list — single source of truth for the entire frontend.
export interface Department {
  value: string;
  label: string;
}

export const DEPARTMENTS: readonly Department[] = [
  { value: 'CSE',  label: 'CSE — Computer Science & Engineering' },
  { value: 'IT',   label: 'IT — Information Technology' },
  { value: 'AIML', label: 'AIML — Artificial Intelligence & Machine Learning' },
  { value: 'DS',   label: 'DS — Data Science' },
  { value: 'IOT',  label: 'IOT — Internet of Things' },
  { value: 'MCA',  label: 'MCA — Master of Computer Applications' },
  { value: 'MBA',  label: 'MBA — Master of Business Administration' },
] as const;

export const DEPARTMENT_VALUES: readonly string[] = DEPARTMENTS.map((d) => d.value);
