// Data model for the Housing Society ERP demo.
// Every entity has a string `id`. Links between entities are by id (e.g. Plot.memberId -> Member.id).
// Dates are ISO strings "YYYY-MM-DD" (or full ISO for timestamps). Money is whole rupees (number).

// ───────────────────────── Users, roles, security ─────────────────────────

export type RoleId =
  | "super_admin"
  | "land_officer"
  | "sales_officer"
  | "accountant"
  | "legal_officer"
  | "front_desk";

export type ModuleId =
  | "dashboard"
  | "land"
  | "plots"
  | "members"
  | "accounts"
  | "documents"
  | "billing"
  | "service"
  | "legal"
  | "security"
  | "assistant";

export type PermissionAction = "view" | "create" | "edit" | "delete" | "approve";

export interface Role {
  id: RoleId;
  name: string;
  /** module -> allowed actions */
  permissions: Partial<Record<ModuleId, PermissionAction[]>>;
}

export interface User {
  id: string;
  name: string;
  username: string;
  email: string;
  phone: string;
  roleId: RoleId;
  active: boolean;
  lastLogin: string;
}

export interface Session {
  id: string;
  userId: string;
  ip: string;
  device: string;
  startedAt: string;
  lastSeen: string;
}

export interface AuditEntry {
  id: string;
  at: string; // ISO timestamp
  userId: string;
  action: string; // "Created", "Updated", "Approved", "Posted", ...
  entity: EntityKind;
  entityId: string;
  summary: string;
  oldValue?: string;
  newValue?: string;
  ip: string;
}

/** What kind of thing a link points at. Used by documents, audit log, approvals, search. */
export type EntityKind =
  | "land"
  | "plot"
  | "member"
  | "booking"
  | "transfer"
  | "voucher"
  | "bill"
  | "service"
  | "case"
  | "notice"
  | "document"
  | "user";

export interface EntityRef {
  kind: EntityKind;
  id: string;
}

/** Maker -> Checker -> Approver. `levels` comes from ApprovalRule for that action. */
export type ApprovalStatus = "pending" | "approved" | "rejected";

export interface ApprovalStep {
  level: number; // 1 = Maker, 2 = Checker, 3 = Approver
  label: "Maker" | "Checker" | "Approver";
  userId?: string;
  at?: string;
  decision?: "approved" | "rejected" | "submitted";
  comment?: string;
}

export interface ApprovalRequest {
  id: string;
  type: ApprovalType;
  ref: EntityRef;
  title: string;
  amount?: number;
  requestedBy: string;
  requestedAt: string;
  levels: number;
  steps: ApprovalStep[];
  status: ApprovalStatus;
}

export type ApprovalType =
  | "voucher"
  | "transfer"
  | "land_payment"
  | "booking_discount"
  | "possession"
  | "noc";

export interface ApprovalRule {
  type: ApprovalType;
  label: string;
  levels: 1 | 2 | 3;
  /** Only needs approval above this amount (vouchers). */
  thresholdAmount?: number;
}

export interface Notification {
  id: string;
  at: string;
  title: string;
  body: string;
  ref?: EntityRef;
  read: boolean;
  /** Which roles see it. Empty = everyone. */
  roles: RoleId[];
}

export interface SecuritySettings {
  ipWhitelist: { ip: string; label: string }[];
  ipWhitelistEnabled: boolean;
  passwordPolicy: {
    minLength: number;
    requireUpper: boolean;
    requireNumber: boolean;
    requireSymbol: boolean;
    expiryDays: number;
    lockoutAttempts: number;
  };
  sessionTimeoutMinutes: number;
}

// ───────────────────────── Land ─────────────────────────

export type LandStatus =
  | "negotiation"
  | "agreement"
  | "fard_verified"
  | "legally_verified"
  | "payment_in_progress"
  | "mutation_done"
  | "acquired";

export interface LandOwner {
  name: string;
  fatherName: string;
  cnic: string;
  phone: string;
  sharePct: number; // shares on one parcel add up to 100
}

export interface LandInstallment {
  id: string;
  no: number;
  dueDate: string;
  amount: number;
  paidDate?: string;
  voucherId?: string; // payment voucher when paid
}

export interface LandNote {
  id: string;
  at: string;
  userId: string;
  text: string;
}

export interface LandParcel {
  id: string;
  code: string; // "LP-0001"
  mauza: string; // revenue village
  tehsil: string;
  district: string;
  khasraNo: string;
  khewatNo: string;
  khatoniNo: string;
  areaKanal: number;
  areaMarla: number; // 0–19; 20 Marla = 1 Kanal
  owners: LandOwner[];
  pricePerKanal: number;
  totalPrice: number;
  status: LandStatus;
  agreement?: {
    date: string;
    agreementNo: string;
    witness1: string;
    witness2: string;
    advancePaid: number;
  };
  fard?: {
    fardNo: string;
    issuedOn: string;
    patwari: string;
    verified: boolean;
    remarks: string;
  };
  legal?: {
    lawyer: string;
    verifiedOn?: string;
    encumbrance: boolean; // any loan/stay on the land
    remarks: string;
  };
  survey: {
    surveyor: string;
    surveyedOn?: string;
    soilType: string;
    access: string; // "Main road", "Link road", ...
    remarks: string;
  };
  mutation?: { intiqalNo: string; date: string };
  /** Polygon corners [lat, lng]. First point doubles as the map pin. */
  polygon: [number, number][];
  payments: LandInstallment[];
  notes: LandNote[];
  createdAt: string;
}

// ───────────────────────── Plots & sales ─────────────────────────

export type BlockId = "A" | "B" | "C" | "D" | "E" | "F";

export type PlotSize = "5 Marla" | "10 Marla" | "1 Kanal" | "2 Kanal" | "4 Marla Commercial" | "8 Marla Commercial";

export type PlotType = "residential" | "commercial";

export type PlotFeature = "corner" | "park_facing" | "main_boulevard";

export type PlotStatus = "available" | "reserved" | "booked" | "allotted" | "possession";

export interface Block {
  id: BlockId;
  name: string; // "Block A"
  roads: number;
  landParcelIds: string[]; // which acquired parcels the block sits on
  possessionOpen: boolean;
}

export interface PlotHistoryEntry {
  at: string;
  event: string; // "Booked", "Allotted", "Transferred", "Possession given", ...
  memberId?: string;
  ref?: EntityRef;
}

export interface Plot {
  id: string;
  block: BlockId;
  plotNo: string; // "A-112"
  street: string; // "Street 7"
  row: number; // position on the visual map grid
  col: number;
  size: PlotSize;
  type: PlotType;
  features: PlotFeature[];
  basePrice: number;
  /** basePrice + feature premiums */
  price: number;
  status: PlotStatus;
  memberId?: string;
  bookingId?: string;
  possessionDate?: string;
  /** Has a house been built and is the plot occupied? Drives utility billing. */
  occupied: boolean;
  history: PlotHistoryEntry[];
}

export interface PaymentPlan {
  id: string;
  name: string; // "25% down + 36 monthly"
  downPct: number;
  /** number of instalments after the down payment; 0 = lump sum */
  count: number;
  /** months between instalments: 1 monthly, 3 quarterly, 6 half-yearly */
  everyMonths: number;
  /** Extra lump payments e.g. balloting/possession charges, as % of price. */
  milestones: { label: string; pct: number; afterMonths: number }[];
  discountPct: number; // lump sum discount
}

export interface Installment {
  id: string;
  bookingId: string;
  no: number; // 0 = down payment
  label: string; // "Down payment", "Installment 12", "On possession"
  dueDate: string;
  amount: number;
  paidAmount: number;
  paidDate?: string;
  surcharge: number; // late payment surcharge charged
  receiptVoucherIds: string[];
}

export interface Booking {
  id: string;
  bookingNo: string; // "GV-BK-00123"
  plotId: string;
  memberId: string;
  planId: string;
  date: string;
  price: number;
  discount: number;
  netPrice: number;
  installments: Installment[];
  allotmentLetterNo?: string;
  allottedOn?: string;
  status: "active" | "transferred" | "cancelled";
  createdBy: string;
}

export interface Transfer {
  id: string;
  transferNo: string;
  plotId: string;
  bookingId: string;
  fromMemberId: string;
  toMemberId: string;
  fee: number;
  feeVoucherId?: string;
  nocAccounts: boolean;
  nocLegal: boolean;
  approvalId?: string;
  status: "draft" | "pending_approval" | "completed" | "rejected";
  requestedAt: string;
  completedAt?: string;
}

export interface BallotBatch {
  id: string;
  name: string; // "Block E — 10 Marla ballot"
  block: BlockId;
  size: PlotSize;
  /** Members/files waiting for a plot number. */
  memberIds: string[];
  scheduledFor: string;
  heldOn?: string;
  /** memberId -> plotId once balloting is run */
  results: Record<string, string>;
  status: "scheduled" | "completed";
}

// ───────────────────────── Members ─────────────────────────

export type KycStatus = "pending" | "partial" | "verified" | "rejected";

export interface FamilyMember {
  name: string;
  relation: string;
  cnic?: string;
  dob?: string;
}

export interface Nominee {
  name: string;
  relation: string;
  cnic: string;
  phone: string;
  sharePct: number;
}

export interface MemberHistoryEntry {
  at: string;
  event: string;
  detail: string;
  ref?: EntityRef;
}

export interface Member {
  id: string;
  membershipNo: string; // "GV-1042"
  name: string;
  guardianType: "S/O" | "D/O" | "W/O";
  guardianName: string;
  cnic: string;
  phone: string;
  email?: string;
  address: string;
  city: string;
  gender: "male" | "female";
  dob: string;
  occupation: string;
  joinedOn: string;
  status: "active" | "inactive" | "blacklisted";
  kyc: {
    status: KycStatus;
    checklist: { item: string; done: boolean }[];
    verifiedBy?: string;
    verifiedOn?: string;
  };
  family: FamilyMember[];
  nominees: Nominee[];
  history: MemberHistoryEntry[];
  /** Resident portal login (demo only, no real auth). */
  portalPin: string;
}

// ───────────────────────── Accounts & finance ─────────────────────────

export type AccountType = "asset" | "liability" | "equity" | "income" | "expense";

export interface Account {
  code: string; // "1110"
  name: string;
  type: AccountType;
  parentCode?: string;
  /** Only leaf accounts can be posted to. */
  isGroup: boolean;
}

export type VoucherType = "RV" | "PV" | "JV"; // receipt, payment, journal

export interface VoucherLine {
  accountCode: string;
  debit: number;
  credit: number;
  memo?: string;
  /** Sub-ledger link, so a member/plot ledger can be built from vouchers. */
  memberId?: string;
  plotId?: string;
  landId?: string;
}

export interface Voucher {
  id: string;
  voucherNo: string; // "RV-2026-00041"
  type: VoucherType;
  date: string;
  narration: string;
  lines: VoucherLine[];
  /** posted vouchers hit the ledger; pending ones wait for approval */
  status: "draft" | "pending_approval" | "posted" | "rejected";
  approvalId?: string;
  bankAccountId?: string;
  paymentMode?: "cash" | "cheque" | "bank_transfer" | "pay_order";
  instrumentNo?: string;
  source?: EntityRef; // the installment's booking, bill, transfer, land parcel...
  createdBy: string;
  createdAt: string;
}

export interface BankAccount {
  id: string;
  bank: string;
  branch: string;
  title: string;
  accountNo: string;
  iban: string;
  glCode: string; // linked chart-of-accounts code
}

export interface BankStatementLine {
  id: string;
  bankAccountId: string;
  date: string;
  description: string;
  reference: string;
  debit: number; // money out
  credit: number; // money in
  matchedVoucherId?: string;
}

// ───────────────────────── Documents ─────────────────────────

export type DocumentType =
  | "cnic"
  | "agreement"
  | "noc"
  | "fard"
  | "allotment_letter"
  | "legal"
  | "receipt"
  | "other";

export interface DocumentVersion {
  version: number;
  fileName: string;
  sizeKb: number;
  uploadedBy: string;
  uploadedAt: string;
  /** Object URL for files uploaded during the demo; seeded docs have none. */
  url?: string;
}

export interface DocumentRecord {
  id: string;
  docNo: string;
  title: string;
  type: DocumentType;
  links: EntityRef[];
  tags: string[];
  versions: DocumentVersion[];
}

export type NocType = "transfer" | "construction" | "possession" | "no_dues" | "sale_permission";

// ───────────────────────── Billing & service ─────────────────────────

export type ChargeHead = "maintenance" | "water" | "electricity" | "security" | "garbage";

export interface ChargeRate {
  head: ChargeHead;
  label: string;
  /** Flat rate per plot size; electricity uses `perUnit` instead. */
  bySize: Partial<Record<PlotSize, number>>;
  perUnit?: number;
}

export interface PenaltyRule {
  graceDays: number;
  latePct: number; // % of bill after grace period
  disconnectAfterMonths: number;
}

export interface BillLine {
  head: ChargeHead;
  label: string;
  amount: number;
}

export interface Bill {
  id: string;
  billNo: string; // "GV-BL-2611-0042"
  month: string; // "2026-11"
  plotId: string;
  memberId: string;
  issueDate: string;
  dueDate: string;
  lines: BillLine[];
  arrears: number;
  penalty: number;
  total: number;
  paidAmount: number;
  paidDate?: string;
  voucherId?: string;
  status: "unpaid" | "partial" | "paid" | "overdue";
}

export type ServiceCategory = "plumbing" | "electricity" | "security" | "sanitation" | "roads" | "streetlights" | "parks" | "other";

export type ServiceStatus = "new" | "assigned" | "in_progress" | "resolved";

export interface ServiceRequest {
  id: string;
  ticketNo: string; // "SR-00123"
  memberId: string;
  plotId?: string;
  category: ServiceCategory;
  priority: "low" | "medium" | "high";
  subject: string;
  description: string;
  status: ServiceStatus;
  assigneeId?: string; // a Staff id
  createdAt: string;
  timeline: { at: string; status: ServiceStatus; note: string; by: string }[];
  source: "office" | "portal" | "phone";
}

export interface Staff {
  id: string;
  name: string;
  department: "maintenance" | "electrical" | "security" | "sanitation" | "horticulture";
  phone: string;
}

export interface ReminderLog {
  id: string;
  at: string;
  memberId: string;
  channel: "sms" | "whatsapp";
  message: string;
}

// ───────────────────────── Legal ─────────────────────────

export type CaseStatus = "filed" | "hearing" | "reserved" | "decided" | "appeal" | "closed";

export interface Hearing {
  date: string;
  proceedings: string;
  nextDate?: string;
}

export interface LegalCase {
  id: string;
  caseNo: string; // "CS-1234/2025"
  title: string; // "Muhammad Aslam vs Green Valley Housing Society"
  court: string;
  judge: string;
  category: "land_dispute" | "recovery" | "transfer_dispute" | "encroachment" | "consumer" | "other";
  societyRole: "plaintiff" | "defendant";
  opposingParty: string;
  lawyer: string;
  links: EntityRef[];
  filedOn: string;
  nextHearing?: string;
  status: CaseStatus;
  hearings: Hearing[];
  checklist: { item: string; done: boolean }[];
  claimAmount?: number;
}

export interface LegalNotice {
  id: string;
  noticeNo: string;
  type: "recovery" | "encroachment" | "cancellation" | "show_cause" | "other";
  to: string; // name
  memberId?: string;
  plotId?: string;
  subject: string;
  body: string;
  sentOn?: string;
  replyBy?: string;
  reply?: { receivedOn: string; summary: string };
  status: "draft" | "sent" | "replied" | "escalated";
}

// ───────────────────────── The whole store ─────────────────────────

export interface DemoData {
  version: number;
  roles: Role[];
  users: User[];
  sessions: Session[];
  audit: AuditEntry[];
  approvalRules: ApprovalRule[];
  approvals: ApprovalRequest[];
  notifications: Notification[];
  security: SecuritySettings;

  land: LandParcel[];

  blocks: Block[];
  plots: Plot[];
  paymentPlans: PaymentPlan[];
  bookings: Booking[];
  transfers: Transfer[];
  ballots: BallotBatch[];

  members: Member[];

  accounts: Account[];
  vouchers: Voucher[];
  bankAccounts: BankAccount[];
  bankStatement: BankStatementLine[];

  documents: DocumentRecord[];

  chargeRates: ChargeRate[];
  penaltyRule: PenaltyRule;
  bills: Bill[];
  staff: Staff[];
  serviceRequests: ServiceRequest[];
  reminders: ReminderLog[];

  cases: LegalCase[];
  notices: LegalNotice[];

  counters: Record<string, number>; // next number for each document series
}
