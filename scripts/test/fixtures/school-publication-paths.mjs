// Explicit owner-approved production URLs. Keep independent of production registry.
export const EXPECTED_SCHOOL_PATHS = Object.freeze(['/schools','/schools/our-approach','/schools/curriculum','/schools/dundigal','/schools/dundigal/pre-primary','/schools/dundigal/daycare','/schools/dundigal/curriculum','/schools/dundigal/admissions','/schools/dundigal/fees','/schools/dundigal/contact']);

// Recruitment is separately approved and rendered, not a parent-facing school detail segment.
export const EXPECTED_SCHOOL_RECRUITMENT_PATHS = Object.freeze(['/schools/dundigal/careers','/schools/dundigal/careers/preschool-teacher']);
export const EXPECTED_ALL_SCHOOL_PUBLIC_PATHS = Object.freeze([...EXPECTED_SCHOOL_PATHS,...EXPECTED_SCHOOL_RECRUITMENT_PATHS]);
