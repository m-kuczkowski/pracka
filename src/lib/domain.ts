import { z } from 'zod';
export const categories = [
  'PRODUCTION',
  'LOGISTICS',
  'RETAIL',
  'DESIGN',
  'MARKETING',
  'OFFICE',
] as const;
export const categoryLabels: Record<Category, string> = {
  PRODUCTION: 'Produkcja',
  LOGISTICS: 'Logistyka',
  RETAIL: 'Handel',
  DESIGN: 'Grafika',
  MARKETING: 'E-commerce / marketing',
  OFFICE: 'Biuro',
};
export type Category = (typeof categories)[number];
export const statuses = [
  'NEW',
  'INTERESTING',
  'CV_GENERATED',
  'CV_APPROVED',
  'APPLIED',
  'INTERVIEW',
  'REJECTED',
  'OFFER',
  'ARCHIVED',
] as const;
export type ApplicationStatus = (typeof statuses)[number];
export const statusLabels: Record<ApplicationStatus, string> = {
  NEW: 'Nowa',
  INTERESTING: 'Interesująca',
  CV_GENERATED: 'CV w wersji roboczej',
  CV_APPROVED: 'CV zatwierdzone',
  APPLIED: 'Wysłana',
  INTERVIEW: 'Rozmowa',
  REJECTED: 'Odrzucona',
  OFFER: 'Oferta',
  ARCHIVED: 'Archiwum',
};
export const factSchema = z.object({
  id: z.string(),
  kind: z.enum([
    'CONTACT',
    'RESIDENCE',
    'PERMIT',
    'LANGUAGE',
    'EDUCATION',
    'EXPERIENCE',
    'SKILL',
    'CERTIFICATION',
    'AVAILABILITY',
  ]),
  value: z.string().min(1).max(4000),
  source: z.string(),
  verified: z.boolean(),
  verifiedAt: z.string().nullable(),
});
export type Fact = z.infer<typeof factSchema>;
export const cvContentSchema = z
  .object({
    name: z.string(),
    contact: z.string(),
    summary: z.string(),
    sections: z.array(
      z
        .object({
          heading: z.string(),
          bullets: z.array(
            z.object({ text: z.string().max(4000), factIds: z.array(z.string()) }).strict(),
          ),
        })
        .strict(),
    ),
  })
  .strict();
export type CVContent = z.infer<typeof cvContentSchema>;
export interface Row {
  id: string;
  workspace_id: string;
  created_at: string;
  updated_at: string;
}
export interface Job extends Row {
  company: string;
  title: string;
  description: string;
  location: string;
  country: string | null;
  category: Category;
  workloadMin: number | null;
  workloadMax: number | null;
  contract: string | null;
  shifts: string | null;
  german: string;
  english: string;
  physical: string;
  software: string[];
  permitRisk: boolean;
  residencyRisk: boolean;
  salary: string | null;
  source: string;
  sourceJobId: string;
  canonicalUrl: string;
  applicationUrl: string;
  publishedAt: string | null;
  firstSeenAt: string;
  lastSeenAt: string;
  lastCheckedAt: string | null;
  sourceUpdatedAt: string | null;
  freshness:
    | 'NEWLY_PUBLISHED'
    | 'NEWLY_DISCOVERED'
    | 'UPDATED'
    | 'PREVIOUSLY_SEEN'
    | 'EXPIRED'
    | 'UNKNOWN_STATUS';
  active: 'ACTIVE' | 'EXPIRED' | 'UNKNOWN';
  linkStatus: 'VERIFIED' | 'UNVERIFIED' | 'EXPIRED';
  contentHash: string;
  score: number;
  confidence: number;
  recommendation: 'APPLY' | 'APPLY_DESPITE_LANGUAGE' | 'BACKUP' | 'SKIP';
  strengths: string[];
  risks: string[];
  missing: string[];
  components: Record<string, number>;
  commute: Commute | null;
  demo: boolean;
}
export interface Commute {
  origin?: string;
  minutes: number | null;
  walkingMinutes: number | null;
  transfers: number | null;
  departure: string | null;
  arrival: string | null;
  shiftCompatible: boolean | null;
  confidence: number;
  checkedAt: string;
  source: string;
  estimated: boolean;
}
export interface CV extends Row {
  name: string;
  country: 'CH' | 'PL';
  master: boolean;
  status: 'UNVERIFIED' | 'APPROVED' | 'DRAFT' | 'REJECTED' | 'ARCHIVED';
  content: CVContent;
  originalPath: string | null;
  originalName: string | null;
  version: number;
  parentId: string | null;
  jobId: string | null;
  warnings: string[];
  changes: Change[];
  matchedKeywords: string[];
  missingKeywords: string[];
  demo: boolean;
}
export interface Change {
  before: string;
  after: string;
  reason: string;
  factIds: string[];
}
export interface Application extends Row {
  jobId: string;
  status: ApplicationStatus;
  notes: string;
  appliedAt: string | null;
  interviewAt: string | null;
  followUpAt: string | null;
  contact: string;
  cvId: string | null;
}
export interface Source extends Row {
  name: string;
  provider: 'greenhouse' | 'lever' | 'ashby' | 'smartrecruiters' | 'brave' | 'unsupported';
  board: string | null;
  careersUrl: string;
  enabled: boolean;
  verified: boolean;
  status: 'UNVERIFIED' | 'HEALTHY' | 'ERROR' | 'UNSUPPORTED';
  lastSuccess: string | null;
  lastCheck: string | null;
  error: string | null;
  jobsFound: number;
  industry: string;
  location: string;
}
export interface SourceDiscovery extends Row {
  title: string;
  url: string;
  snippet: string;
  query: string;
  provider: Source['provider'];
  board: string | null;
  status: 'NEW' | 'REVIEWED' | 'REJECTED';
  lastSeenAt: string;
}
export interface Run extends Row {
  kind: 'DAILY' | 'BACKFILL' | 'MANUAL';
  key: string;
  status: 'QUEUED' | 'RUNNING' | 'COMPLETE' | 'PARTIAL' | 'FAILED';
  discovered: number;
  duplicates: number;
  errors: string[];
  completedAt: string | null;
}
export interface Task extends Row {
  runId: string;
  kind: 'SOURCE' | 'PAGE' | 'JOB' | 'CV' | 'REPORT';
  payload: Record<string, string>;
  status: 'PENDING' | 'RUNNING' | 'DONE' | 'FAILED';
  attempts: number;
  availableAt: string;
  leaseUntil: string | null;
  leaseToken: string | null;
  error: string | null;
}
export interface Report extends Row {
  runId: string;
  date: string;
  jobIds: string[];
  text: string;
}
export interface Usage extends Row {
  model: string;
  project: 'PUBLIC' | 'PRIVATE' | 'SEARCH';
  requestId: string;
  input: number;
  output: number;
  reasoning: number;
  total: number;
  estimatedCost: number;
  freeExpected: boolean;
  providerBilledCost: number | null;
}
export interface Budget extends Row {
  day: string;
  group: string;
  used: number;
  reserved: number;
  paidReserved: number;
  paidUsed: number;
}
export interface Reservation extends Row {
  budgetId: string;
  tokens: number;
  cost: number;
  status: 'RESERVED' | 'SETTLED';
}
export interface Feedback extends Row {
  jobId: string;
  reason: string;
}
export interface Audit extends Row {
  action: string;
  actor: string;
  entityId: string;
}
export interface Revision extends Row {
  jobId: string;
  hash: string;
  snapshot: Job;
}
export interface Observation extends Row {
  sourceId: string;
  sourceJobId: string;
  jobId: string;
  hash: string;
}
export interface EvaluationPass extends Row {
  jobId: string;
  hash: string;
  pass: 1 | 2;
  model: string;
  result: Analysis;
}
export const analysisSchema = z
  .object({
    confidence: z.number().min(0).max(100),
    german: z.enum([
      'A1/A2',
      'B1',
      'B2/C1',
      'GUTE_DEUTSCHKENNTNISSE',
      'ENGLISH_SUFFICIENT',
      'UNKNOWN',
    ]),
    english: z.string(),
    physical: z.enum(['LIGHT', 'HEAVY', 'UNKNOWN']),
    workloadMin: z.number().min(0).max(100).nullable(),
    workloadMax: z.number().min(0).max(100).nullable(),
    software: z.array(z.string()),
    blocking: z.array(z.string()),
    strengths: z.array(z.string()),
    risks: z.array(z.string()),
    missing: z.array(z.string()),
    justification: z.string(),
    evidence: z.array(z.object({ quote: z.string(), field: z.string() })),
  })
  .strict();
export type Analysis = z.infer<typeof analysisSchema>;
export const settingsSchema = z
  .object({
    origin: z.string().min(1).max(200),
    commuteMax: z.number().int().min(10).max(120),
    minWorkload: z.number().int().min(80).max(100),
    categories: z.array(z.enum(categories)),
    exclusions: z.array(z.string().max(100)),
    dailyQueries: z.number().int().min(0).max(60),
    dailyEvaluations: z.number().int().min(0).max(50),
    autoCV: z.boolean(),
    maxDrafts: z.number().int().min(0).max(5),
    scoreThreshold: z.number().min(7).max(10),
    confidenceThreshold: z.number().min(60).max(100),
    secondPass: z.boolean(),
    groupA: z.number().int().min(0).max(250000),
    groupB: z.number().int().min(0).max(2500000),
    allowanceA: z.number().int().min(0),
    allowanceB: z.number().int().min(0),
    monthlyPublicUSD: z.number().min(0).max(100),
    monthlyPrivateUSD: z.number().min(0).max(100),
    monthlySearchUSD: z.number().min(0).max(100),
    searchCost: z.number().min(0).max(1),
    paidEnabled: z.boolean(),
    paused: z.boolean(),
    dailyEnabled: z.boolean(),
    weights: z.object({
      language: z.number().min(0),
      experience: z.number().min(0),
      physical: z.number().min(0),
      commute: z.number().min(0),
      workload: z.number().min(0),
    }),
    defaultCvId: z.string().nullable(),
    defaultPolishCvId: z.string().nullable(),
    residency: z.enum(['UNKNOWN', 'CH', 'OTHER']),
    permit: z.enum(['UNKNOWN', 'NONE', 'B', 'C', 'L']),
    languages: z.string().max(1000),
    availability: z.string().max(1000),
    shifts: z.string().max(1000),
    portfolio: z.string().max(1000),
    memberLabels: z.array(z.string()).max(2),
  })
  .strict();
export type Settings = z.infer<typeof settingsSchema>;
export interface SettingRow extends Row {
  value: Settings;
}
export interface FactRow extends Row {
  fact: Fact;
}
export interface Tables {
  jobs: Job;
  cv_versions: CV;
  candidate_facts: FactRow;
  job_applications: Application;
  job_sources: Source;
  source_discoveries: SourceDiscovery;
  search_runs: Run;
  processing_tasks: Task;
  daily_reports: Report;
  usage_events: Usage;
  token_budget_ledger: Budget;
  budget_reservations: Reservation;
  job_feedback: Feedback;
  audit_events: Audit;
  job_revisions: Revision;
  raw_job_observations: Observation;
  job_evaluation_passes: EvaluationPass;
  workspace_settings: SettingRow;
}
export const defaultSettings: Settings = {
  origin: 'Thalwil',
  commuteMax: 50,
  minWorkload: 100,
  categories: [...categories],
  exclusions: [],
  dailyQueries: 60,
  dailyEvaluations: 50,
  autoCV: false,
  maxDrafts: 5,
  scoreThreshold: 7,
  confidenceThreshold: 75,
  secondPass: false,
  groupA: 200000,
  groupB: 2000000,
  allowanceA: 250000,
  allowanceB: 2500000,
  monthlyPublicUSD: 10,
  monthlyPrivateUSD: 3,
  monthlySearchUSD: 7,
  searchCost: 0.005,
  paidEnabled: false,
  paused: false,
  dailyEnabled: true,
  weights: { language: 30, experience: 25, physical: 20, commute: 15, workload: 10 },
  defaultCvId: null,
  defaultPolishCvId: null,
  residency: 'UNKNOWN',
  permit: 'UNKNOWN',
  languages: 'Niemiecki A2; angielski komunikatywny — do potwierdzenia',
  availability: 'UNKNOWN',
  shifts: '8–9 godzin; rano, popołudnie, wieczór',
  portfolio: '',
  memberLabels: ['Administrator', 'Kandydatka'],
};
export const WORKSPACE_DEMO = '00000000-0000-4000-8000-000000000001';
