/** Backend modules. Each one is deployed as its own Lambda function. */
export const MODULES = [
  'accounts',
  'professionals',
  'search',
  'jobs',
  'payments',
  'chat',
  'admin',
  'workers',
] as const;

export type ModuleName = (typeof MODULES)[number];
