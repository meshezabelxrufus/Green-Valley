// Deterministic demo-data generator. Same output every run (fixed RANDOM_SEED, fixed DEMO_TODAY).
//
// Accounting rules used everywhere (the app's own actions must follow the same rules):
//   Land agreement      JV  Dr 1310 Land            Cr 2110 Landowners Payable
//   Land instalment     PV  Dr 2110                 Cr 1120 Bank
//   Plot booking        JV  Dr 1210 Member Receivable (member, plot)   Cr 4110 Plot Sales
//   Instalment receipt  RV  Dr Bank/Cash            Cr 1210 (member, plot)  [+ Cr 4150 surcharge]
//   Plot transfer       JV  Dr 1210 (new member)    Cr 1210 (old member)  — outstanding balance moves
//   Transfer fee        RV  Dr Bank                 Cr 4120
//   Monthly billing     JV  Dr 1220 (member, plot)  Cr 4130 / 4140
//   Bill receipt        RV  Dr Bank/Cash            Cr 1220  [+ Cr 4150 penalty]
//   Ballot file deposit RV  Dr Bank                 Cr 2210 Advances from Members (member)

import { DEMO_TODAY, RANDOM_SEED, VOUCHER_APPROVAL_THRESHOLD, DATA_VERSION, SOCIETY } from "../config";
import { addDays, addMonths, daysBetween, monthKey, totalKanal } from "../format";
import type {
  Account, ApprovalRequest, ApprovalRule, ApprovalStep, AuditEntry, BallotBatch, BankAccount,
  BankStatementLine, Bill, BillLine, Block, BlockId, Booking, ChargeRate, DemoData, DocumentRecord,
  EntityRef, Installment, LandInstallment, LandOwner, LandParcel, LandStatus, LegalCase, LegalNotice,
  Member, MemberHistoryEntry, Notification, PaymentPlan, PermissionAction, Plot, PlotFeature,
  PlotSize, PlotStatus, PlotType, Role, ServiceCategory, ServiceRequest, ServiceStatus, Session,
  Staff, Transfer, User, Voucher, VoucherLine, ModuleId, CaseStatus, PenaltyRule, Hearing,
} from "../types";
import { Rng, roundTo } from "./rng";
import * as N from "./names";

const TODAY = DEMO_TODAY;
const pad = (n: number, w = 5) => String(n).padStart(w, "0");

type Profile = "good" | "late" | "defaulter";

export function generateSeed(): DemoData {
  const r = new Rng(RANDOM_SEED);
  const seq: Record<string, number> = {};
  const nextId = (p: string) => `${p}${(seq[p] = (seq[p] ?? 0) + 1)}`;

  // ───────────── people helpers ─────────────
  const person = (gender?: "male" | "female") => {
    const g = gender ?? (r.chance(0.82) ? "male" : "female");
    const first = g === "male" ? r.pick(N.MALE_FIRST) : r.pick(N.FEMALE_FIRST);
    const last = r.pick(N.SURNAMES);
    return { name: `${first} ${last}`, gender: g as "male" | "female", last };
  };
  const cnic = (female = false) => {
    const pre = r.pick(["35202", "35202", "35201", "35102", "34101", "33100", "61101", "42101", "35401"]);
    const lastDigit = female ? r.pick([0, 2, 4, 6, 8]) : r.pick([1, 3, 5, 7, 9]);
    return `${pre}-${r.digits(7)}-${lastDigit}`;
  };
  const phone = () =>
    `03${r.pick(["00", "01", "02", "03", "04", "05", "06", "08", "09", "11", "12", "13", "14", "21", "22", "33", "34", "45"])}-${r.digits(7)}`;
  const dateBetween = (from: string, to: string) => addDays(from, r.int(0, Math.max(0, daysBetween(from, to))));
  const min = (a: string, b: string) => (a < b ? a : b);
  const max = (a: string, b: string) => (a > b ? a : b);
  const ts = (date: string) => `${date}T${pad(r.int(9, 17), 2)}:${pad(r.int(0, 59), 2)}:00`;

  // ───────────── roles & users ─────────────
  const ALL: PermissionAction[] = ["view", "create", "edit", "delete", "approve"];
  const MODULES: ModuleId[] = ["dashboard", "land", "plots", "members", "accounts", "documents", "billing", "service", "legal", "security", "assistant"];
  const roles: Role[] = [
    { id: "super_admin", name: "Super Admin", permissions: Object.fromEntries(MODULES.map((m) => [m, ALL])) },
    {
      id: "land_officer", name: "Land Officer",
      permissions: { dashboard: ["view"], land: ["view", "create", "edit"], documents: ["view", "create", "edit"], assistant: ["view"] },
    },
    {
      id: "sales_officer", name: "Sales / Plot Officer",
      permissions: { dashboard: ["view"], plots: ["view", "create", "edit"], members: ["view", "create", "edit"], documents: ["view"], assistant: ["view"] },
    },
    {
      id: "accountant", name: "Accountant",
      permissions: { dashboard: ["view"], accounts: ["view", "create", "edit", "approve"], billing: ["view", "create", "edit"], members: ["view"], plots: ["view"], assistant: ["view"] },
    },
    {
      id: "legal_officer", name: "Legal Officer",
      permissions: { dashboard: ["view"], legal: ["view", "create", "edit", "approve"], documents: ["view", "create", "edit"], land: ["view"], assistant: ["view"] },
    },
    {
      id: "front_desk", name: "Front Desk",
      permissions: { dashboard: ["view"], members: ["view", "create", "edit"], service: ["view", "create", "edit"], billing: ["view"], assistant: ["view"] },
    },
  ];

  const userDefs: [string, string, Role["id"], boolean][] = [
    ["Imran Qureshi", "admin", "super_admin", true],
    ["Saima Tariq", "saima.tariq", "land_officer", true],
    ["Bilal Ahmed", "bilal.ahmed", "sales_officer", true],
    ["Hina Javed", "hina.javed", "sales_officer", true],
    ["Kashif Mehmood", "kashif.mehmood", "accountant", true],
    ["Rabia Nadeem", "rabia.nadeem", "accountant", true],
    ["Zeeshan Haider", "zeeshan.haider", "legal_officer", true],
    ["Ayesha Siddiqui", "ayesha.siddiqui", "front_desk", true],
    ["Faisal Rana", "faisal.rana", "super_admin", true],
    ["Nadia Akram", "nadia.akram", "front_desk", true],
    ["Tariq Mahmood", "tariq.mahmood", "land_officer", false],
    ["Sana Rafiq", "sana.rafiq", "accountant", true],
  ];
  const users: User[] = userDefs.map(([name, username, roleId, active], i) => ({
    id: `u${i + 1}`,
    name, username, roleId, active,
    email: `${username}@${SOCIETY.website}`,
    phone: phone(),
    lastLogin: active ? ts(addDays(TODAY, -r.int(0, 3))) : ts("2026-07-14"),
  }));
  const U = {
    admin: "u1", land: "u2", sales1: "u3", sales2: "u4", acc1: "u5", acc2: "u6",
    legal: "u7", desk1: "u8", gm: "u9", desk2: "u10", acc3: "u12",
  };

  // ───────────── chart of accounts & banks ─────────────
  const acc = (code: string, name: string, type: Account["type"], parentCode?: string, isGroup = false): Account => ({ code, name, type, parentCode, isGroup });
  const accounts: Account[] = [
    acc("1000", "Assets", "asset", undefined, true),
    acc("1100", "Cash & Bank", "asset", "1000", true),
    acc("1110", "Cash in Hand", "asset", "1100"),
    acc("1120", "HBL — Main Collection A/C", "asset", "1100"),
    acc("1130", "Meezan — Development A/C", "asset", "1100"),
    acc("1140", "Bank Alfalah — Utility Collection A/C", "asset", "1100"),
    acc("1200", "Receivables", "asset", "1000", true),
    acc("1210", "Members — Plot Instalments Receivable", "asset", "1200"),
    acc("1220", "Residents — Maintenance & Utility Receivable", "asset", "1200"),
    acc("1300", "Land & Development", "asset", "1000", true),
    acc("1310", "Land (at cost)", "asset", "1300"),
    acc("1320", "Development Work in Progress", "asset", "1300"),
    acc("1400", "Fixed Assets", "asset", "1000", true),
    acc("1410", "Vehicles & Equipment", "asset", "1400"),
    acc("2000", "Liabilities", "liability", undefined, true),
    acc("2100", "Payables", "liability", "2000", true),
    acc("2110", "Landowners Payable", "liability", "2100"),
    acc("2120", "Contractors Payable", "liability", "2100"),
    acc("2200", "Advances", "liability", "2000", true),
    acc("2210", "Advances from Members (Ballot Files)", "liability", "2200"),
    acc("3000", "Equity", "equity", undefined, true),
    acc("3110", "Sponsors' Capital", "equity", "3000"),
    acc("3120", "Retained Earnings", "equity", "3000"),
    acc("4000", "Income", "income", undefined, true),
    acc("4110", "Plot Sales Revenue", "income", "4000"),
    acc("4120", "Transfer Fee Income", "income", "4000"),
    acc("4130", "Maintenance & Services Income", "income", "4000"),
    acc("4140", "Utility Income (Water & Electricity)", "income", "4000"),
    acc("4150", "Late Payment Surcharge", "income", "4000"),
    acc("4160", "Other Income", "income", "4000"),
    acc("5000", "Expenses", "expense", undefined, true),
    acc("5110", "Salaries & Wages", "expense", "5000"),
    acc("5120", "Bulk Electricity & Water (LESCO/WASA)", "expense", "5000"),
    acc("5130", "Security Services", "expense", "5000"),
    acc("5140", "Repairs & Maintenance", "expense", "5000"),
    acc("5150", "Legal & Professional Fees", "expense", "5000"),
    acc("5160", "Marketing & Advertising", "expense", "5000"),
    acc("5170", "Office & Administration", "expense", "5000"),
    acc("5180", "Bank Charges", "expense", "5000"),
  ];

  const bankAccounts: BankAccount[] = [
    { id: "ba1", bank: "Habib Bank Limited", branch: "Raiwind Road Branch, Lahore", title: `${SOCIETY.name} — Collection`, accountNo: "1234-0078-9012-03", iban: "PK36HABB0012340078901203", glCode: "1120" },
    { id: "ba2", bank: "Meezan Bank", branch: "Thokar Niaz Baig Branch, Lahore", title: `${SOCIETY.name} — Development`, accountNo: "0210-0104-5566-77", iban: "PK24MEZN0002100104556677", glCode: "1130" },
    { id: "ba3", bank: "Bank Alfalah", branch: "Johar Town Branch, Lahore", title: `${SOCIETY.name} — Utility Collection`, accountNo: "5501-2003-4401-88", iban: "PK71ALFH5501200344018801", glCode: "1140" },
  ];
  const BANK_OF_GL: Record<string, string> = { "1120": "ba1", "1130": "ba2", "1140": "ba3" };

  // ───────────── voucher factory ─────────────
  const vouchers: Voucher[] = [];
  const addVoucher = (v: Omit<Voucher, "id" | "voucherNo" | "createdAt" | "status"> & { status?: Voucher["status"]; createdAt?: string }): Voucher => {
    const bankLine = v.lines.find((l) => BANK_OF_GL[l.accountCode]);
    const full: Voucher = {
      ...v,
      id: nextId("v"),
      voucherNo: "",
      status: v.status ?? "posted",
      bankAccountId: v.bankAccountId ?? (bankLine ? BANK_OF_GL[bankLine.accountCode] : undefined),
      createdAt: v.createdAt ?? ts(v.date),
    };
    vouchers.push(full);
    return full;
  };
  const dr = (accountCode: string, amount: number, extra: Partial<VoucherLine> = {}): VoucherLine => ({ accountCode, debit: amount, credit: 0, ...extra });
  const cr = (accountCode: string, amount: number, extra: Partial<VoucherLine> = {}): VoucherLine => ({ accountCode, debit: 0, credit: amount, ...extra });

  // Sponsors' capital — funds land purchase before plot sales begin.
  addVoucher({
    type: "JV", date: "2023-09-15", narration: "Sponsors' capital injected at launch of scheme",
    lines: [dr("1120", 1_900_000_000), dr("1130", 700_000_000), cr("3110", 2_600_000_000)],
    createdBy: U.acc1,
  });

  // ───────────── LAND ─────────────
  const landPlan: [LandStatus, number, string, string][] = [
    ["acquired", 22, "2023-10-01", "2025-05-30"],
    ["mutation_done", 4, "2025-03-01", "2026-02-28"],
    ["payment_in_progress", 6, "2025-09-01", "2026-08-15"],
    ["legally_verified", 2, "2026-07-01", "2026-09-10"],
    ["fard_verified", 2, "2026-09-01", "2026-10-15"],
    ["agreement", 2, "2026-10-10", "2026-11-20"],
    ["negotiation", 2, "2026-11-01", "2026-12-01"],
  ];
  const landNotesPool = [
    "Owners agreed to rate after second meeting at site office.",
    "Patwari visit scheduled to confirm Khasra boundaries.",
    "One co-owner is overseas; special power of attorney received.",
    "Demarcation done with revenue staff; no encroachment found.",
    "Payment cheque handed over in presence of witnesses.",
    "Advised owners to bring updated Fard before next instalment.",
    "Mutation (Intiqal) entered in revenue record.",
    "Small strip along canal excluded from deal.",
    "Owners requested part payment in plots instead of cash — under review.",
  ];
  const land: LandParcel[] = [];
  let li = 0;
  for (const [status, count, from, to] of landPlan) {
    for (let k = 0; k < count; k++, li++) {
      const id = `l${li + 1}`;
      const areaKanal = r.int(10, 44);
      const areaMarla = r.chance(0.5) ? r.int(1, 19) : 0;
      const pricePerKanal = roundTo(r.int(1_600_000, 2_800_000), 50_000);
      const totalPrice = roundTo(pricePerKanal * totalKanal(areaKanal, areaMarla), 1000);
      const nOwners = r.weighted({ "1": 4, "2": 3, "3": 2, "4": 1 });
      const owners: LandOwner[] = [];
      let left = 100;
      for (let o = 0; o < Number(nOwners); o++) {
        const last = o === Number(nOwners) - 1;
        const share = last ? left : Math.max(10, Math.min(left - 10 * (Number(nOwners) - o - 1), roundTo(left / (Number(nOwners) - o) + r.int(-8, 8), 5)));
        left -= share;
        const p = person(r.chance(0.85) ? "male" : "female");
        owners.push({ name: p.name, fatherName: `${r.pick(N.MALE_FIRST)} ${p.last}`, cnic: cnic(p.gender === "female"), phone: phone(), sharePct: share });
      }
      const mauza = r.pick(N.MAUZAS);
      const startDate = dateBetween(from, to);
      const stageIdx = ["negotiation", "agreement", "fard_verified", "legally_verified", "payment_in_progress", "mutation_done", "acquired"].indexOf(status);

      // map: 8 columns × 5 rows of parcels around the centre
      const row = Math.floor(li / 8), col = li % 8;
      const lat0 = SOCIETY.mapCenter[0] + (row - 2) * 0.0042 + (r.next() - 0.5) * 0.001;
      const lng0 = SOCIETY.mapCenter[1] + (col - 3.5) * 0.0048 + (r.next() - 0.5) * 0.001;
      const side = Math.sqrt(totalKanal(areaKanal, areaMarla) * 505.86) / 111_000; // degrees
      const j = () => (r.next() - 0.5) * side * 0.2;
      const polygon: [number, number][] = [
        [lat0 + j(), lng0 + j()],
        [lat0 + j(), lng0 + side * 1.2 + j()],
        [lat0 - side * 0.85 + j(), lng0 + side * 1.2 + j()],
        [lat0 - side * 0.85 + j(), lng0 + j()],
      ];

      const parcel: LandParcel = {
        id, code: `LP-${pad(li + 1, 4)}`, mauza, tehsil: "Raiwind", district: "Lahore",
        khasraNo: `${r.int(100, 2400)}${r.chance(0.3) ? "/" + r.int(1, 9) : ""}`,
        khewatNo: `${r.int(10, 900)}`, khatoniNo: `${r.int(10, 1400)}`,
        areaKanal, areaMarla, owners, pricePerKanal, totalPrice, status,
        survey: {
          surveyor: r.pick(N.SURVEYORS),
          surveyedOn: stageIdx >= 1 ? addDays(startDate, -r.int(5, 20)) : undefined,
          soilType: r.pick(N.SOIL_TYPES), access: r.pick(N.ACCESS),
          remarks: r.pick(["Level land, suitable for residential blocks.", "Low-lying corner needs filling.", "High-tension line crosses north edge.", "Clear boundaries, no structures."]),
        },
        polygon, payments: [], notes: [],
        createdAt: addDays(startDate, -r.int(10, 40)),
      };

      if (stageIdx >= 1) {
        // payment plan to landowners: 20% advance + 3–5 instalments
        const nInst = r.int(3, 5);
        const advance = roundTo(totalPrice * 0.2, 1000);
        const each = roundTo((totalPrice - advance) / nInst, 1000);
        const gap = r.int(1, 3);
        const plan: LandInstallment[] = [{ id: `${id}-p0`, no: 0, dueDate: startDate, amount: advance }];
        for (let n = 1; n <= nInst; n++) {
          plan.push({ id: `${id}-p${n}`, no: n, dueDate: addMonths(startDate, n * gap), amount: n === nInst ? totalPrice - advance - each * (nInst - 1) : each });
        }
        parcel.payments = plan;
        parcel.agreement = {
          date: startDate, agreementNo: `AGR-${startDate.slice(0, 4)}-${pad(li + 1, 3)}`,
          witness1: person("male").name, witness2: person("male").name, advancePaid: advance,
        };
        addVoucher({
          type: "JV", date: startDate, narration: `Land purchase agreement ${parcel.agreement.agreementNo} — Khasra ${parcel.khasraNo}, ${mauza}`,
          lines: [dr("1310", totalPrice, { landId: id }), cr("2110", totalPrice, { landId: id })],
          source: { kind: "land", id }, createdBy: U.acc1,
        });
        // which instalments are paid
        let paidUpTo = 0; // number of instalments paid (incl. advance)
        if (stageIdx >= 5) paidUpTo = plan.length;
        else if (stageIdx === 4) {
          const dueCount = plan.filter((p) => p.dueDate <= TODAY).length;
          paidUpTo = Math.max(2, Math.min(dueCount, plan.length - 1) - (r.chance(0.3) ? 1 : 0));
        } else paidUpTo = 1;
        let lastPaid = startDate;
        plan.forEach((p, idx) => {
          if (idx >= paidUpTo) return;
          // completed parcels: compress schedule so everything is paid before today
          let paidDate = addDays(p.dueDate, r.int(0, 8));
          if (stageIdx >= 5 && paidDate > addDays(TODAY, -60)) paidDate = addDays(lastPaid, r.int(10, 25));
          paidDate = min(paidDate, addDays(TODAY, -3));
          paidDate = max(paidDate, lastPaid);
          lastPaid = paidDate;
          p.paidDate = paidDate;
          const v = addVoucher({
            type: "PV", date: paidDate,
            narration: `Payment to landowners — ${p.no === 0 ? "advance" : "instalment " + p.no} — ${parcel.code}, Khasra ${parcel.khasraNo}`,
            lines: [dr("2110", p.amount, { landId: id }), cr("1120", p.amount)],
            paymentMode: "pay_order", instrumentNo: `PO-${r.digits(7)}`,
            source: { kind: "land", id }, createdBy: U.acc1,
          });
          p.voucherId = v.id;
        });
        if (stageIdx >= 2) {
          parcel.fard = {
            fardNo: `F-${r.int(10000, 99999)}`, issuedOn: addDays(startDate, r.int(3, 12)),
            patwari: r.pick(N.PATWARIS), verified: true,
            remarks: r.pick(["Ownership matches agreement.", "Shares verified against Jamabandi.", "Verified with Halqa Patwari."]),
          };
        }
        if (stageIdx >= 3) {
          parcel.legal = {
            lawyer: r.pick(N.LAWYERS), verifiedOn: addDays(parcel.fard!.issuedOn, r.int(7, 20)),
            encumbrance: false, remarks: r.pick(["No litigation or bank charge found.", "Title clear. Inheritance mutation checked.", "Clear title; NOC from revenue office obtained."]),
          };
        }
        if (stageIdx >= 5) {
          parcel.mutation = { intiqalNo: `${r.int(1000, 9999)}`, date: min(addDays(lastPaid, r.int(15, 40)), addDays(TODAY, -2)) };
        }
      }
      const nNotes = r.int(1, 4);
      for (let n = 0; n < nNotes; n++) {
        parcel.notes.push({ id: `${id}-n${n}`, at: ts(dateBetween(parcel.createdAt, min(TODAY, addDays(parcel.createdAt, 400)))), userId: r.pick([U.land, U.admin, "u11"]), text: r.pick(landNotesPool) });
      }
      parcel.notes.sort((a, b) => a.at.localeCompare(b.at));
      land.push(parcel);
    }
  }

  // ───────────── BLOCKS & PLOTS ─────────────
  const blockSpec: Record<BlockId, { sizes: [PlotSize, number][]; weights: Record<PlotStatus, number>; possession: boolean }> = {
    A: { sizes: [["5 Marla", 100]], weights: { available: 4, reserved: 2, booked: 9, allotted: 30, possession: 55 }, possession: true },
    B: { sizes: [["10 Marla", 100]], weights: { available: 6, reserved: 2, booked: 12, allotted: 38, possession: 42 }, possession: true },
    C: { sizes: [["1 Kanal", 100]], weights: { available: 15, reserved: 4, booked: 45, allotted: 36, possession: 0 }, possession: false },
    D: { sizes: [["10 Marla", 60], ["1 Kanal", 40]], weights: { available: 12, reserved: 5, booked: 46, allotted: 37, possession: 0 }, possession: false },
    E: { sizes: [["5 Marla", 70], ["2 Kanal", 30]], weights: { available: 46, reserved: 3, booked: 41, allotted: 10, possession: 0 }, possession: false },
    F: { sizes: [["4 Marla Commercial", 60], ["8 Marla Commercial", 40]], weights: { available: 25, reserved: 6, booked: 45, allotted: 24, possession: 0 }, possession: false },
  };
  const BASE_PRICE: Record<PlotSize, number> = {
    "5 Marla": 4_500_000, "10 Marla": 8_500_000, "1 Kanal": 16_000_000, "2 Kanal": 30_000_000,
    "4 Marla Commercial": 12_000_000, "8 Marla Commercial": 22_000_000,
  };
  const PREMIUM: Record<PlotFeature, number> = { corner: 0.1, park_facing: 0.1, main_boulevard: 0.15 };
  const acquiredParcels = land.filter((p) => p.status === "acquired").map((p) => p.id);
  const blocks: Block[] = (Object.keys(blockSpec) as BlockId[]).map((b, i) => ({
    id: b, name: `Block ${b}`, roads: r.int(5, 8),
    landParcelIds: acquiredParcels.filter((_, k) => k % 6 === i),
    possessionOpen: blockSpec[b].possession,
  }));

  const plots: Plot[] = [];
  for (const b of Object.keys(blockSpec) as BlockId[]) {
    const spec = blockSpec[b];
    let n = 0;
    for (const [size, count] of spec.sizes) {
      for (let k = 0; k < count; k++, n++) {
        const row = Math.floor(n / 10), col = n % 10;
        const features: PlotFeature[] = [];
        if ((col === 0 || col === 9) && row % 2 === 0) features.push("corner");
        if (row >= 4 && row <= 5 && col >= 3 && col <= 6) features.push("park_facing");
        if (row === 0 || (b === "F" && row === 1)) features.push("main_boulevard");
        const type: PlotType = size.includes("Commercial") ? "commercial" : "residential";
        const basePrice = BASE_PRICE[size];
        const price = roundTo(basePrice * (1 + features.reduce((s, f) => s + PREMIUM[f], 0)), 10_000);
        plots.push({
          id: `p-${b}-${n + 1}`, block: b, plotNo: `${b}-${n + 1}`, street: `Street ${Math.floor(row / 2) + 1}`,
          row, col, size, type, features, basePrice, price,
          status: r.weighted(spec.weights), occupied: false, history: [],
        });
      }
    }
  }
  // Ballot needs at least 24 available 5-Marla plots in Block E
  const e5 = plots.filter((p) => p.block === "E" && p.size === "5 Marla");
  for (let k = 0; e5.filter((p) => p.status === "available").length < 26 && k < e5.length; k++) e5[k].status = "available";

  // ───────────── PAYMENT PLANS ─────────────
  const paymentPlans: PaymentPlan[] = [
    { id: "pp1", name: "Lump sum (5% discount)", downPct: 100, count: 0, everyMonths: 0, milestones: [], discountPct: 5 },
    { id: "pp2", name: "25% down + 36 monthly", downPct: 25, count: 36, everyMonths: 1, milestones: [{ label: "On possession", pct: 10, afterMonths: 36 }], discountPct: 0 },
    { id: "pp3", name: "20% down + 12 quarterly", downPct: 20, count: 12, everyMonths: 3, milestones: [{ label: "On possession", pct: 10, afterMonths: 36 }], discountPct: 0 },
    { id: "pp4", name: "30% down + 6 half-yearly", downPct: 30, count: 6, everyMonths: 6, milestones: [{ label: "On possession", pct: 10, afterMonths: 36 }], discountPct: 0 },
  ];

  // ───────────── MEMBERS ─────────────
  const MEMBER_COUNT = 350;
  const members: Member[] = [];
  const profile: Record<string, Profile> = {};
  for (let i = 0; i < MEMBER_COUNT; i++) {
    const p = person();
    const city = r.pick(N.CITIES);
    const overseas = city.includes("(");
    const id = `m${i + 1}`;
    profile[id] = r.weighted({ good: 72, late: 18, defaulter: 10 });
    const nFam = r.int(1, 5);
    const family = Array.from({ length: nFam }, (_, f) => {
      const rel = f === 0 ? (p.gender === "male" ? "Wife" : "Husband") : r.pick(["Son", "Daughter", "Son", "Daughter", "Mother", "Father"]);
      const fem = ["Wife", "Daughter", "Mother"].includes(rel);
      return { name: `${fem ? r.pick(N.FEMALE_FIRST) : r.pick(N.MALE_FIRST)} ${p.last}`, relation: rel, cnic: f === 0 || r.chance(0.4) ? cnic(fem) : undefined, dob: `${r.int(1965, 2020)}-${pad(r.int(1, 12), 2)}-${pad(r.int(1, 28), 2)}` };
    });
    const nomineeCount = r.chance(0.7) ? 1 : 2;
    const nominees = family.slice(0, nomineeCount).map((f, k) => ({
      name: f.name, relation: f.relation, cnic: f.cnic ?? cnic(), phone: phone(),
      sharePct: nomineeCount === 1 ? 100 : k === 0 ? 50 : 50,
    }));
    const kycStatus = r.weighted({ verified: 85, partial: 8, pending: 5, rejected: 2 });
    const checklistItems = ["CNIC copy (front & back)", "2 passport-size photographs", "Nominee CNIC copy", "Undertaking on stamp paper"];
    if (overseas) checklistItems.push("NICOP / passport copy");
    members.push({
      id, membershipNo: `${SOCIETY.code}-${1001 + i}`, name: p.name,
      guardianType: p.gender === "male" ? "S/O" : r.chance(0.6) ? "W/O" : "D/O",
      guardianName: `${r.pick(N.MALE_FIRST)} ${p.last}`,
      cnic: cnic(p.gender === "female"), phone: phone(),
      email: r.chance(0.6) ? `${p.name.split(" ")[0].toLowerCase()}.${p.last.toLowerCase()}${r.int(1, 99)}@gmail.com` : undefined,
      address: overseas ? `Apt ${r.int(1, 400)}, ${city}` : `House ${r.int(1, 999)}, Street ${r.int(1, 40)}, ${city === "Lahore" ? r.pick(N.LAHORE_AREAS) + ", " : ""}${city}`,
      city: overseas ? city.split(" (")[0] : city, gender: p.gender,
      dob: `${r.int(1955, 1998)}-${pad(r.int(1, 12), 2)}-${pad(r.int(1, 28), 2)}`,
      occupation: overseas ? "Overseas Pakistani" : r.pick(N.OCCUPATIONS),
      joinedOn: "", // filled after bookings
      status: profile[id] === "defaulter" && r.chance(0.15) ? "inactive" : "active",
      kyc: {
        status: kycStatus,
        checklist: checklistItems.map((item, k) => ({ item, done: kycStatus === "verified" ? true : kycStatus === "pending" ? false : k < 2 })),
      },
      family, nominees, history: [], portalPin: "1234",
    });
  }
  const memberById = Object.fromEntries(members.map((m) => [m.id, m]));
  const memberEvents: Record<string, MemberHistoryEntry[]> = {};
  const memberEvent = (mid: string, e: MemberHistoryEntry) => (memberEvents[mid] ??= []).push(e);

  // owners: members 1..325 each get ≥1 plot; 24 of the rest are ballot file holders
  const ownerPool = members.slice(0, 325).map((m) => m.id);
  const ballotMembers = members.slice(325, 349).map((m) => m.id);
  // member 350: brand-new member, KYC pending, no plot yet
  const newbie = members[349];
  newbie.kyc.status = "pending";
  newbie.kyc.checklist.forEach((c) => (c.done = false));

  // ───────────── BOOKINGS ─────────────
  const statusRange: Record<"booked" | "allotted" | "possession", [string, string]> = {
    possession: ["2024-12-01", "2025-06-30"],
    allotted: ["2024-12-15", "2026-05-31"],
    booked: ["2025-12-01", "2026-11-30"],
  };
  const soldPlots = plots.filter((p) => p.status === "booked" || p.status === "allotted" || p.status === "possession");
  const shuffledSold = r.shuffle(soldPlots);
  const plotOwner: Record<string, string> = {};
  shuffledSold.forEach((p, i) => {
    plotOwner[p.id] = i < ownerPool.length ? ownerPool[i] : ownerPool[Math.floor(Math.pow(r.next(), 2) * ownerPool.length)];
  });

  const bookings: Booking[] = [];
  for (const plot of soldPlots) {
    const st = plot.status as "booked" | "allotted" | "possession";
    const date = dateBetween(...statusRange[st]);
    const memberId = plotOwner[plot.id];
    if (st === "possession" && profile[memberId] === "defaulter") profile[memberId] = "late";
    const plan = r.pick(st === "possession"
      ? [paymentPlans[0], paymentPlans[0], paymentPlans[1], paymentPlans[2], paymentPlans[3]]
      : [paymentPlans[0], paymentPlans[1], paymentPlans[1], paymentPlans[1], paymentPlans[1], paymentPlans[2], paymentPlans[2], paymentPlans[3]]);
    const discount = roundTo(plot.price * plan.discountPct / 100, 1000);
    const netPrice = plot.price - discount;
    const id = nextId("bk");
    const inst: Installment[] = [];
    const down = roundTo(netPrice * plan.downPct / 100, 1000);
    inst.push({ id: `${id}-i0`, bookingId: id, no: 0, label: plan.count === 0 ? "Full payment" : "Down payment", dueDate: date, amount: down, paidAmount: 0, surcharge: 0, receiptVoucherIds: [] });
    if (plan.count > 0) {
      const milestoneAmt = plan.milestones.map((m) => roundTo(netPrice * m.pct / 100, 1000));
      const rest = netPrice - down - milestoneAmt.reduce((s, a) => s + a, 0);
      const each = roundTo(rest / plan.count, 500);
      for (let n = 1; n <= plan.count; n++) {
        inst.push({
          id: `${id}-i${n}`, bookingId: id, no: n,
          label: `Instalment ${n}`, dueDate: addMonths(date, n * plan.everyMonths),
          amount: n === plan.count ? rest - each * (plan.count - 1) : each,
          paidAmount: 0, surcharge: 0, receiptVoucherIds: [],
        });
      }
      plan.milestones.forEach((m, k) => {
        inst.push({ id: `${id}-m${k}`, bookingId: id, no: plan.count + 1 + k, label: m.label, dueDate: addMonths(date, m.afterMonths), amount: milestoneAmt[k], paidAmount: 0, surcharge: 0, receiptVoucherIds: [] });
      });
    }
    const booking: Booking = {
      id, bookingNo: "", plotId: plot.id, memberId, planId: plan.id, date, price: plot.price, discount, netPrice,
      installments: inst, status: "active", createdBy: r.pick([U.sales1, U.sales2]),
    };
    if (st === "allotted" || st === "possession") {
      booking.allottedOn = min(addDays(date, r.int(45, 140)), addDays(TODAY, -5));
    }
    if (st === "possession") {
      plot.possessionDate = dateBetween("2026-02-01", "2026-11-25");
      plot.occupied = plot.possessionDate < "2026-09-01" ? r.chance(0.8) : r.chance(0.35);
      const poss = inst.find((x) => x.label === "On possession");
      if (poss) poss.dueDate = plot.possessionDate;
    }
    plot.bookingId = id;
    plot.memberId = memberId;
    bookings.push(booking);
  }
  bookings.sort((a, b) => a.date.localeCompare(b.date));
  bookings.forEach((b, i) => {
    b.bookingNo = `${SOCIETY.code}-BK-${pad(i + 1)}`;
    if (b.allottedOn) b.allotmentLetterNo = `${SOCIETY.code}-AL-${pad(i + 1)}`;
  });
  const plotById = Object.fromEntries(plots.map((p) => [p.id, p]));
  const bookingById = Object.fromEntries(bookings.map((b) => [b.id, b]));

  // ───────────── TRANSFERS (decided before receipts so receipts go to the right owner) ─────────────
  const transfers: Transfer[] = [];
  const transferOf: Record<string, { date: string; from: string; to: string }> = {};
  const transferCandidates = r.shuffle(bookings.filter((b) => b.allottedOn && b.date < "2025-09-01" && profile[b.memberId] === "good"));
  const TRANSFER_FEE: Record<PlotSize, number> = { "5 Marla": 50_000, "10 Marla": 75_000, "1 Kanal": 150_000, "2 Kanal": 250_000, "4 Marla Commercial": 200_000, "8 Marla Commercial": 300_000 };
  for (const b of transferCandidates.slice(0, 22)) {
    let to = r.pick(ownerPool);
    while (to === b.memberId) to = r.pick(ownerPool);
    const date = dateBetween(addDays(b.allottedOn!, 30), addDays(TODAY, -15));
    transferOf[b.id] = { date, from: b.memberId, to };
  }

  // ───────────── RECEIPTS for plot instalments ─────────────
  const ownerAt = (b: Booking, date: string) => {
    const t = transferOf[b.id];
    if (t) return date < t.date ? t.from : t.to;
    return b.memberId;
  };
  const stopAfter: Record<string, number> = {};
  for (const b of bookings) {
    const plot = plotById[b.plotId];
    const initialOwner = transferOf[b.id]?.from ?? b.memberId;
    addVoucher({
      type: "JV", date: b.date, narration: `Booking ${b.bookingNo} — plot ${plot.plotNo} (${plot.size}) sold to ${memberById[initialOwner].name}`,
      lines: [dr("1210", b.netPrice, { memberId: initialOwner, plotId: plot.id }), cr("4110", b.netPrice, { plotId: plot.id })],
      source: { kind: "booking", id: b.id }, createdBy: b.createdBy,
    });
    let prevPaid = b.date;
    for (const ins of b.installments) {
      if (ins.dueDate > TODAY) break;
      const owner = ownerAt(b, ins.dueDate);
      const prof = transferOf[b.id] && ins.dueDate < transferOf[b.id].date ? "good" : profile[owner];
      let paidDate: string | null;
      if (ins.no === 0) paidDate = b.date;
      else if (plot.status === "possession") paidDate = addDays(ins.dueDate, prof === "late" ? r.int(0, 20) : -r.int(0, 5));
      else if (prof === "good") paidDate = addDays(ins.dueDate, r.chance(0.06) ? r.int(5, 40) : -r.int(0, 6));
      else if (prof === "late") paidDate = addDays(ins.dueDate, r.int(5, 80));
      else {
        const stop = (stopAfter[b.id] ??= r.int(1, 7));
        paidDate = ins.no <= stop ? addDays(ins.dueDate, r.int(0, 45)) : null;
      }
      if (!paidDate) continue;
      paidDate = max(paidDate, prevPaid);
      if (plot.status === "possession" && paidDate > TODAY) paidDate = TODAY;
      if (paidDate > TODAY) continue;
      prevPaid = paidDate;
      const late = daysBetween(ins.dueDate, paidDate);
      const surcharge = late > 30 ? roundTo(ins.amount * 0.02, 100) : 0;
      const payer = ownerAt(b, paidDate);
      const cash = ins.amount <= 300_000 && r.chance(0.35);
      const bankGl = cash ? "1110" : "1120";
      const lines = [dr(bankGl, ins.amount + surcharge), cr("1210", ins.amount, { memberId: payer, plotId: plot.id })];
      if (surcharge) lines.push(cr("4150", surcharge, { memberId: payer, plotId: plot.id, memo: "Late payment surcharge" }));
      const v = addVoucher({
        type: "RV", date: paidDate, narration: `${ins.label} received — plot ${plot.plotNo}, ${b.bookingNo} — ${memberById[payer].name}`,
        lines, paymentMode: cash ? "cash" : r.pick(["cheque", "bank_transfer", "pay_order"] as const),
        instrumentNo: cash ? undefined : r.digits(8), source: { kind: "booking", id: b.id },
        createdBy: r.pick([U.acc1, U.acc2, U.acc3, U.sales1]),
      });
      ins.paidAmount = ins.amount;
      ins.paidDate = paidDate;
      ins.surcharge = surcharge;
      ins.receiptVoucherIds.push(v.id);
    }
  }

  // apply transfers: move outstanding receivable to the new member, fee receipt, history
  for (const b of bookings) {
    const t = transferOf[b.id];
    if (!t) continue;
    const plot = plotById[b.plotId];
    const paidBefore = b.installments.filter((i) => i.paidDate && i.paidDate < t.date).reduce((s, i) => s + i.paidAmount, 0);
    const outstanding = b.netPrice - paidBefore;
    const tid = nextId("t");
    const fee = TRANSFER_FEE[plot.size];
    const feeV = addVoucher({
      type: "RV", date: t.date, narration: `Transfer fee — plot ${plot.plotNo} from ${memberById[t.from].name} to ${memberById[t.to].name}`,
      lines: [dr("1120", fee), cr("4120", fee, { memberId: t.to, plotId: plot.id })],
      paymentMode: "pay_order", instrumentNo: r.digits(8), source: { kind: "transfer", id: tid }, createdBy: U.acc2,
    });
    if (outstanding > 0) {
      addVoucher({
        type: "JV", date: t.date, narration: `Receivable transferred with plot ${plot.plotNo} (${b.bookingNo})`,
        lines: [dr("1210", outstanding, { memberId: t.to, plotId: plot.id }), cr("1210", outstanding, { memberId: t.from, plotId: plot.id })],
        source: { kind: "transfer", id: tid }, createdBy: U.acc2,
      });
    }
    transfers.push({
      id: tid, transferNo: "", plotId: plot.id, bookingId: b.id, fromMemberId: t.from, toMemberId: t.to,
      fee, feeVoucherId: feeV.id, nocAccounts: true, nocLegal: true, status: "completed",
      requestedAt: addDays(t.date, -r.int(5, 15)), completedAt: t.date,
    });
    b.memberId = t.to;
    plot.memberId = t.to;
  }

  // pending transfers (awaiting approval) — on good-standing allotted plots without a past transfer
  const pendingTransferBookings = r.shuffle(bookings.filter((b) => b.allottedOn && !transferOf[b.id] && profile[b.memberId] === "good")).slice(0, 4);
  const approvals: ApprovalRequest[] = [];
  const mkSteps = (levels: number, reached: number, at: string, users3: string[], finalDecision?: "approved" | "rejected"): ApprovalStep[] => {
    const labels = ["Maker", "Checker", "Approver"] as const;
    const steps: ApprovalStep[] = [];
    for (let l = 1; l <= levels; l++) {
      const s: ApprovalStep = { level: l, label: labels[l - 1] };
      if (l <= reached) {
        s.userId = users3[l - 1];
        s.at = `${addDays(at, l - 1)}T${pad(9 + l * 2, 2)}:${pad(r.int(0, 59), 2)}:00`;
        s.decision = l === 1 ? "submitted" : l === reached && finalDecision === "rejected" ? "rejected" : "approved";
        s.comment = l === 1 ? "Submitted for approval." : s.decision === "approved" ? r.pick(["Checked, OK.", "Documents verified.", "Approved.", "In order."]) : "Supporting documents missing.";
      }
      steps.push(s);
    }
    return steps;
  };
  pendingTransferBookings.forEach((b, k) => {
    const plot = plotById[b.plotId];
    let to = r.pick(ballotMembers.concat(ownerPool));
    while (to === b.memberId) to = r.pick(ownerPool);
    const tid = nextId("t");
    const at = addDays(TODAY, -r.int(1, 6));
    const apId = nextId("ap");
    approvals.push({
      id: apId, type: "transfer", ref: { kind: "transfer", id: tid },
      title: `Transfer of plot ${plot.plotNo}: ${memberById[b.memberId].name} → ${memberById[to].name}`,
      amount: TRANSFER_FEE[plot.size], requestedBy: U.sales1, requestedAt: ts(at), levels: 3,
      steps: mkSteps(3, k < 2 ? 1 : 2, at, [U.sales1, U.acc2, U.gm]), status: "pending",
    });
    transfers.push({
      id: tid, transferNo: "", plotId: plot.id, bookingId: b.id, fromMemberId: b.memberId, toMemberId: to,
      fee: TRANSFER_FEE[plot.size], nocAccounts: k !== 0, nocLegal: k >= 2, approvalId: apId,
      status: "pending_approval", requestedAt: at,
    });
  });
  transfers.sort((a, b) => a.requestedAt.localeCompare(b.requestedAt));
  transfers.forEach((t, i) => (t.transferNo = `${SOCIETY.code}-TR-${pad(i + 1, 4)}`));

  // ───────────── reserved plots ─────────────
  for (const plot of plots.filter((p) => p.status === "reserved")) {
    const mid = r.pick(ownerPool);
    plot.memberId = mid;
    const d = addDays(TODAY, -r.int(0, 6));
    plot.history.push({ at: d, event: "Reserved (7 days, token received)", memberId: mid });
  }

  // ───────────── plot & member history ─────────────
  for (const b of bookings) {
    const plot = plotById[b.plotId];
    const t = transferOf[b.id];
    const first = t?.from ?? b.memberId;
    plot.history.push({ at: b.date, event: "Booked", memberId: first, ref: { kind: "booking", id: b.id } });
    memberEvent(first, { at: b.date, event: "Plot booked", detail: `Booked plot ${plot.plotNo} (${plot.size}) — ${b.bookingNo}`, ref: { kind: "plot", id: plot.id } });
    if (b.allottedOn) {
      plot.history.push({ at: b.allottedOn, event: `Allotment letter issued (${b.allotmentLetterNo})`, memberId: first });
      memberEvent(first, { at: b.allottedOn, event: "Allotment", detail: `Allotment letter ${b.allotmentLetterNo} for plot ${plot.plotNo}`, ref: { kind: "plot", id: plot.id } });
    }
    if (t) {
      const tr = transfers.find((x) => x.bookingId === b.id && x.status === "completed")!;
      plot.history.push({ at: t.date, event: `Transferred to ${memberById[t.to].name} (${tr.transferNo})`, memberId: t.to, ref: { kind: "transfer", id: tr.id } });
      memberEvent(t.from, { at: t.date, event: "Transfer out", detail: `Plot ${plot.plotNo} transferred to ${memberById[t.to].name}`, ref: { kind: "transfer", id: tr.id } });
      memberEvent(t.to, { at: t.date, event: "Transfer in", detail: `Plot ${plot.plotNo} received from ${memberById[t.from].name}`, ref: { kind: "transfer", id: tr.id } });
    }
    if (plot.possessionDate) {
      plot.history.push({ at: plot.possessionDate, event: "Possession handed over", memberId: b.memberId });
      memberEvent(b.memberId, { at: plot.possessionDate, event: "Possession", detail: `Possession of plot ${plot.plotNo} handed over`, ref: { kind: "plot", id: plot.id } });
    }
    plot.history.sort((a, b2) => a.at.localeCompare(b2.at));
  }

  // ───────────── BALLOTS ─────────────
  const dKanal = bookings.filter((b) => plotById[b.plotId].block === "D" && plotById[b.plotId].size === "1 Kanal" && b.date < "2025-10-01").slice(0, 15);
  const ballots: BallotBatch[] = [
    {
      id: "bt1", name: "Block D — 1 Kanal ballot", block: "D", size: "1 Kanal",
      memberIds: dKanal.map((b) => ownerAt(b, "2025-10-15")), heldOn: "2025-10-15", scheduledFor: "2025-10-15",
      results: Object.fromEntries(dKanal.map((b) => [ownerAt(b, "2025-10-15"), b.plotId])), status: "completed",
    },
    {
      id: "bt2", name: "Block E — 5 Marla ballot", block: "E", size: "5 Marla",
      memberIds: ballotMembers, scheduledFor: addDays(TODAY, 9), results: {}, status: "scheduled",
    },
  ];
  // Ballot file holders paid a Rs 1,00,000 file deposit
  for (const mid of ballotMembers) {
    const d = dateBetween("2026-06-01", "2026-11-20");
    addVoucher({
      type: "RV", date: d, narration: `Ballot file deposit — Block E 5 Marla — ${memberById[mid].name}`,
      lines: [dr("1120", 100_000), cr("2210", 100_000, { memberId: mid })],
      paymentMode: r.pick(["cheque", "bank_transfer"] as const), instrumentNo: r.digits(8),
      source: { kind: "member", id: mid }, createdBy: U.sales2,
    });
    memberEvent(mid, { at: d, event: "Ballot file", detail: "Applied for Block E 5 Marla ballot (file deposit Rs 1,00,000)" });
  }

  // ───────────── BILLING ─────────────
  const chargeRates: ChargeRate[] = [
    { head: "maintenance", label: "Maintenance charges", bySize: { "5 Marla": 2_500, "10 Marla": 4_000, "1 Kanal": 6_500, "2 Kanal": 10_000, "4 Marla Commercial": 5_000, "8 Marla Commercial": 8_000 } },
    { head: "security", label: "Security charges", bySize: { "5 Marla": 1_000, "10 Marla": 1_000, "1 Kanal": 1_500, "2 Kanal": 1_500, "4 Marla Commercial": 2_000, "8 Marla Commercial": 2_000 } },
    { head: "garbage", label: "Garbage collection", bySize: { "5 Marla": 500, "10 Marla": 500, "1 Kanal": 800, "2 Kanal": 800, "4 Marla Commercial": 1_000, "8 Marla Commercial": 1_000 } },
    { head: "water", label: "Water charges", bySize: { "5 Marla": 800, "10 Marla": 1_200, "1 Kanal": 1_800, "2 Kanal": 2_500, "4 Marla Commercial": 1_500, "8 Marla Commercial": 2_500 } },
    { head: "electricity", label: "Electricity", bySize: {}, perUnit: 55 },
  ];
  const penaltyRule: PenaltyRule = { graceDays: 0, latePct: 10, disconnectAfterMonths: 3 };
  const rateOf = (head: string, size: PlotSize) => chargeRates.find((c) => c.head === head)!.bySize[size] ?? 0;

  const bills: Bill[] = [];
  const possessionPlots = plots.filter((p) => p.possessionDate);
  const billMonths: string[] = [];
  for (let m = "2025-12-01"; m <= "2026-11-01"; m = addMonths(m, 1)) billMonths.push(monthKey(m));
  const unpaidByPlot: Record<string, number> = {};
  const electricityByMonth: Record<string, number> = {};
  for (const ym of billMonths) {
    const issueDate = addMonths(`${ym}-01`, 1);
    const dueDate = addDays(issueDate, 14);
    const monthBills: Bill[] = [];
    const summer = ["05", "06", "07", "08", "09"].includes(ym.slice(5));
    for (const plot of possessionPlots) {
      if (monthKey(plot.possessionDate!) >= ym) continue;
      const b = bookingById[plot.bookingId!];
      const memberId = ownerAt(b, issueDate);
      const lines: BillLine[] = [
        { head: "maintenance", label: "Maintenance charges", amount: rateOf("maintenance", plot.size) },
        { head: "security", label: "Security charges", amount: rateOf("security", plot.size) },
        { head: "garbage", label: "Garbage collection", amount: rateOf("garbage", plot.size) },
      ];
      if (plot.occupied) {
        lines.push({ head: "water", label: "Water charges", amount: rateOf("water", plot.size) });
        const units = Math.round(r.int(140, 520) * (summer ? 1.9 : 1) * (plot.size === "5 Marla" ? 0.8 : plot.size === "10 Marla" ? 1 : 1.4));
        const amt = roundTo(units * 55, 10);
        lines.push({ head: "electricity", label: `Electricity (${units} units @ Rs 55)`, amount: amt });
        electricityByMonth[ym] = (electricityByMonth[ym] ?? 0) + amt;
      }
      const total = lines.reduce((s, l) => s + l.amount, 0);
      const seq2 = bills.length + monthBills.length + 1;
      monthBills.push({
        id: nextId("bl"), billNo: `${SOCIETY.code}-BL-${ym.slice(2, 4)}${ym.slice(5)}-${pad(seq2 % 10000, 4)}`,
        month: ym, plotId: plot.id, memberId, issueDate, dueDate, lines,
        arrears: unpaidByPlot[plot.id] ?? 0, penalty: 0, total, paidAmount: 0, status: "unpaid",
      });
    }
    // one billing JV per month
    const byHead = { maint: 0, util: 0 };
    monthBills.forEach((bl) => bl.lines.forEach((l) => (l.head === "water" || l.head === "electricity" ? (byHead.util += l.amount) : (byHead.maint += l.amount))));
    const jvLines: VoucherLine[] = monthBills.map((bl) => dr("1220", bl.total, { memberId: bl.memberId, plotId: bl.plotId }));
    jvLines.push(cr("4130", byHead.maint));
    if (byHead.util) jvLines.push(cr("4140", byHead.util));
    if (monthBills.length) {
      addVoucher({ type: "JV", date: issueDate, narration: `Maintenance & utility bills for ${ym} (${monthBills.length} bills)`, lines: jvLines, createdBy: U.acc3 });
    }
    // payments
    for (const bl of monthBills) {
      const prof = profile[bl.memberId];
      let paidDate: string | null;
      if (prof === "good") paidDate = addDays(bl.dueDate, r.chance(0.08) ? r.int(3, 25) : -r.int(0, 12));
      else if (prof === "late") paidDate = addDays(bl.dueDate, r.chance(0.5) ? r.int(3, 50) : -r.int(0, 5));
      else paidDate = r.chance(0.35) ? addDays(bl.dueDate, r.int(5, 60)) : null;
      if (paidDate && paidDate < bl.issueDate) paidDate = bl.issueDate;
      if (paidDate && paidDate <= TODAY) {
        const penalty = paidDate > bl.dueDate ? roundTo(bl.total * penaltyRule.latePct / 100, 10) : 0;
        const cash = r.chance(0.3);
        const lines = [dr(cash ? "1110" : "1140", bl.total + penalty), cr("1220", bl.total, { memberId: bl.memberId, plotId: bl.plotId })];
        if (penalty) lines.push(cr("4150", penalty, { memberId: bl.memberId, plotId: bl.plotId, memo: "Late payment penalty" }));
        const v = addVoucher({
          type: "RV", date: paidDate, narration: `Bill ${bl.billNo} paid — plot ${plotById[bl.plotId].plotNo}`,
          lines, paymentMode: cash ? "cash" : "bank_transfer", source: { kind: "bill", id: bl.id }, createdBy: r.pick([U.desk1, U.desk2, U.acc3]),
        });
        bl.paidAmount = bl.total; bl.paidDate = paidDate; bl.penalty = penalty; bl.voucherId = v.id; bl.status = "paid";
        unpaidByPlot[bl.plotId] = 0;
      } else {
        bl.status = bl.dueDate < TODAY ? "overdue" : "unpaid";
        unpaidByPlot[bl.plotId] = (unpaidByPlot[bl.plotId] ?? 0) + bl.total;
      }
    }
    bills.push(...monthBills);
  }

  // ───────────── EXPENSES, DEVELOPMENT, BANK SWEEPS ─────────────
  for (let m = "2024-12-01"; m <= "2026-11-01"; m = addMonths(m, 1)) {
    const ym = monthKey(m);
    const k = daysBetween("2024-12-01", m) / 30;
    const payDate = addDays(addMonths(m, 1), -r.int(2, 5));
    const exp = (code: string, amount: number, narr: string, bank = "1120") =>
      addVoucher({ type: "PV", date: payDate, narration: narr, lines: [dr(code, amount), cr(bank, amount)], paymentMode: "cheque", instrumentNo: r.digits(8), createdBy: U.acc1 });
    exp("5110", roundTo(3_200_000 + k * 45_000, 1000), `Staff salaries for ${ym}`);
    exp("5130", roundTo(1_050_000 + k * 12_000, 1000), `Security services (Askari Guards) for ${ym}`);
    exp("5140", roundTo(r.int(600_000, 1_800_000), 1000), `Repairs & maintenance — roads, parks, tubewells (${ym})`);
    exp("5150", roundTo(r.int(150_000, 600_000), 1000), `Legal & professional fees (${ym})`);
    exp("5160", roundTo(r.int(800_000, 3_000_000), 1000), `Marketing — newspaper, digital, dealers' event (${ym})`);
    exp("5170", roundTo(r.int(400_000, 800_000), 1000), `Office rent, utilities & stationery (${ym})`);
    exp("5180", roundTo(r.int(8_000, 25_000), 100), `Bank charges (${ym})`);
    if (electricityByMonth[ym]) exp("5120", roundTo(electricityByMonth[ym] * 0.72 + 120_000, 1000), `LESCO bulk electricity & WASA bill (${ym})`);
    const dev = roundTo(r.int(25_000_000, 70_000_000), 10_000);
    addVoucher({
      type: "PV", date: addDays(payDate, -r.int(3, 10)), narration: `Development works — roads, sewerage, electrification (${ym}) — Al-Noor Builders RA bill`,
      lines: [dr("1320", dev), cr("1130", dev)], paymentMode: "cheque", instrumentNo: r.digits(8), createdBy: U.acc1,
    });
    // fund development account from collections
    const sweep = roundTo(dev + r.int(0, 10_000_000), 1_000_000);
    addVoucher({ type: "JV", date: addDays(payDate, -12), narration: `Funds transfer HBL → Meezan development account (${ym})`, lines: [dr("1130", sweep), cr("1120", sweep)], createdBy: U.acc1 });
  }
  // Cash deposits: sweep cash in hand to HBL at each month end, leaving a float
  {
    const sorted = vouchers.slice().sort((a, b) => a.date.localeCompare(b.date));
    let cash = 0;
    let curMonth = "";
    const deposits: { date: string; amt: number }[] = [];
    for (const v of sorted) {
      const ym = monthKey(v.date);
      if (curMonth && ym !== curMonth && cash > 300_000) {
        const amt = roundTo(cash - 250_000, 1000);
        deposits.push({ date: addDays(`${ym}-01`, -1), amt });
        cash -= amt;
      }
      curMonth = ym;
      for (const l of v.lines) if (l.accountCode === "1110") cash += l.debit - l.credit;
    }
    for (const d of deposits) {
      addVoucher({ type: "JV", date: d.date, narration: "Cash deposited into HBL collection account", lines: [dr("1120", d.amt), cr("1110", d.amt)], createdBy: U.acc2, createdAt: `${d.date}T19:30:00` });
    }
    // Alfalah utility collections swept to HBL quarterly
    let alf = 0;
    const sorted2 = vouchers.slice().sort((a, b) => a.date.localeCompare(b.date));
    let lastQ = "";
    for (const v of sorted2) {
      const q = v.date.slice(0, 4) + "-Q" + Math.ceil(Number(v.date.slice(5, 7)) / 3);
      if (lastQ && q !== lastQ && alf > 2_000_000) {
        const amt = roundTo(alf - 1_000_000, 100_000);
        addVoucher({ type: "JV", date: addDays(v.date.slice(0, 8) + "01", 2), narration: "Utility collections swept Alfalah → HBL", lines: [dr("1120", amt), cr("1140", amt)], createdBy: U.acc2 });
        alf -= amt;
      }
      lastQ = q;
      for (const l of v.lines) if (l.accountCode === "1140") alf += l.debit - l.credit;
    }
  }
  // Fixed asset bought last year
  addVoucher({ type: "PV", date: "2025-08-12", narration: "Purchase of 2 security patrol vehicles & CCTV system", lines: [dr("1410", 14_800_000), cr("1120", 14_800_000)], paymentMode: "pay_order", instrumentNo: r.digits(8), createdBy: U.acc1 });

  // ───────────── pending vouchers (waiting for approval) ─────────────
  const pendingVouchers: [string, number, string, string, number][] = [
    ["Development works — RA bill #24, Al-Noor Builders (main boulevard carpeting)", 42_500_000, "1320", "1130", 2],
    ["Purchase of standby generator 500 kVA for tubewell", 7_800_000, "1410", "1120", 1],
  ];
  pendingVouchers.forEach(([narr, amt, d, c, reached], k) => {
    const date = addDays(TODAY, -k - 1);
    const v = addVoucher({ type: "PV", date, narration: narr, lines: [dr(d, amt), cr(c, amt)], status: "pending_approval", paymentMode: "cheque", createdBy: U.acc1 });
    const apId = nextId("ap");
    v.approvalId = apId;
    approvals.push({ id: apId, type: "voucher", ref: { kind: "voucher", id: v.id }, title: narr, amount: amt, requestedBy: U.acc1, requestedAt: ts(date), levels: 3, steps: mkSteps(3, reached, date, [U.acc1, U.acc2, U.gm]), status: "pending" });
  });
  // pending land payment for a payment-in-progress parcel
  const pipParcel = land.find((p) => p.status === "payment_in_progress" && p.payments.some((x) => !x.paidDate));
  if (pipParcel) {
    const inst = pipParcel.payments.find((x) => !x.paidDate)!;
    const date = addDays(TODAY, -2);
    const v = addVoucher({
      type: "PV", date, narration: `Payment to landowners — instalment ${inst.no} — ${pipParcel.code}, Khasra ${pipParcel.khasraNo}`,
      lines: [dr("2110", inst.amount, { landId: pipParcel.id }), cr("1120", inst.amount)], status: "pending_approval",
      paymentMode: "pay_order", source: { kind: "land", id: pipParcel.id }, createdBy: U.acc1,
    });
    const apId = nextId("ap");
    v.approvalId = apId;
    approvals.push({ id: apId, type: "land_payment", ref: { kind: "land", id: pipParcel.id }, title: `Land instalment ${inst.no} — ${pipParcel.code} (${pipParcel.mauza})`, amount: inst.amount, requestedBy: U.land, requestedAt: ts(date), levels: 3, steps: mkSteps(3, 2, date, [U.land, U.acc2, U.gm]), status: "pending" });
  }
  // possession requests for allotted plots in possession-open blocks with no dues
  const possCandidates = bookings.filter((b) => { const p = plotById[b.plotId]; return p.status === "allotted" && blocks.find((x) => x.id === p.block)!.possessionOpen && profile[b.memberId] === "good"; }).slice(0, 2);
  possCandidates.forEach((b) => {
    const p = plotById[b.plotId];
    const at = addDays(TODAY, -r.int(1, 4));
    approvals.push({ id: nextId("ap"), type: "possession", ref: { kind: "plot", id: p.id }, title: `Possession of plot ${p.plotNo} — ${memberById[b.memberId].name}`, requestedBy: U.sales2, requestedAt: ts(at), levels: 2, steps: mkSteps(2, 1, at, [U.sales2, U.gm]), status: "pending" });
  });
  // history: approved big vouchers in the last 75 days
  for (const v of vouchers) {
    const amt = v.lines.reduce((s, l) => s + l.debit, 0);
    if (v.status === "posted" && v.type === "PV" && amt >= VOUCHER_APPROVAL_THRESHOLD && v.date >= addDays(TODAY, -75)) {
      const apId = nextId("ap");
      v.approvalId = apId;
      approvals.push({ id: apId, type: v.source?.kind === "land" ? "land_payment" : "voucher", ref: { kind: "voucher", id: v.id }, title: v.narration, amount: amt, requestedBy: v.createdBy, requestedAt: ts(addDays(v.date, -2)), levels: 3, steps: mkSteps(3, 3, addDays(v.date, -2), [v.createdBy, U.acc2, U.gm]), status: "approved" });
    }
  }

  // ───────────── finalise vouchers: sort & number ─────────────
  vouchers.sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
  const vCount: Record<string, number> = {};
  for (const v of vouchers) {
    const key = `${v.type}-${v.date.slice(0, 4)}`;
    vCount[key] = (vCount[key] ?? 0) + 1;
    v.voucherNo = `${key}-${pad(vCount[key])}`;
  }
  const voucherById = Object.fromEntries(vouchers.map((v) => [v.id, v]));

  // ───────────── member joined dates & history ─────────────
  for (const m of members) {
    const ev = (memberEvents[m.id] ?? []).sort((a, b) => a.at.localeCompare(b.at));
    m.joinedOn = ev.length ? addDays(ev[0].at, -r.int(0, 6)) : dateBetween("2026-10-01", "2026-11-28");
    m.history = [{ at: m.joinedOn, event: "Membership registered", detail: `Membership ${m.membershipNo} created` }, ...ev];
    if (m.kyc.status === "verified") {
      m.kyc.verifiedBy = r.pick([U.desk1, U.desk2, U.sales1]);
      m.kyc.verifiedOn = addDays(m.joinedOn, r.int(1, 10));
      m.history.splice(1, 0, { at: m.kyc.verifiedOn, event: "KYC verified", detail: "All KYC documents verified" });
      m.history.sort((a, b) => a.at.localeCompare(b.at));
    }
  }

  // ───────────── STAFF & SERVICE REQUESTS ─────────────
  const staff: Staff[] = [
    ["Muhammad Sharif", "maintenance"], ["Allah Rakha", "maintenance"], ["Naveed Masih", "sanitation"], ["Pervaiz Masih", "sanitation"],
    ["Ghulam Abbas", "electrical"], ["Rizwan Ali", "electrical"], ["Subedar (R) Akbar Khan", "security"], ["Shaukat Ali", "security"],
    ["Mumtaz Hussain", "horticulture"], ["Asghar Ali", "maintenance"], ["Imtiaz Ahmed", "electrical"], ["Yousaf Gill", "horticulture"],
  ].map(([name, department], i) => ({ id: `s${i + 1}`, name, department: department as Staff["department"], phone: phone() }));
  const deptOf: Record<ServiceCategory, Staff["department"]> = {
    plumbing: "maintenance", electricity: "electrical", security: "security", sanitation: "sanitation",
    roads: "maintenance", streetlights: "electrical", parks: "horticulture", other: "maintenance",
  };
  const srTemplates: Record<ServiceCategory, [string, string][]> = {
    plumbing: [["Water leakage in main line", "Water is leaking from the main supply line in front of the house since morning."], ["No water supply", "There has been no water supply for the last 2 days on our street."], ["Low water pressure", "Water pressure is very low on the first floor."]],
    electricity: [["Frequent tripping", "Electricity trips several times a day. Please check the meter and connection."], ["Meter reading dispute", "Units on this month's bill are much higher than our normal use."], ["Voltage fluctuation", "Voltage fluctuates in the evening and our appliances are at risk."]],
    security: [["Unknown persons at night", "Suspicious people seen near the empty plots at night. Please increase patrolling."], ["Gate pass issue", "Our domestic staff were stopped at the main gate despite a gate pass."]],
    sanitation: [["Garbage not collected", "Garbage has not been collected from our street for 3 days."], ["Sewerage blockage", "Sewer line is blocked and water is overflowing on the road."]],
    roads: [["Pothole on street", "Large pothole on the street near our house, dangerous for motorbikes."], ["Construction material on road", "Neighbour has dumped construction material on the road."]],
    streetlights: [["Streetlight not working", "Streetlight pole outside the house is not working for a week."], ["Park lights off", "Lights in the community park are off in the evening."]],
    parks: [["Park grass not cut", "Grass in the park has grown very long, please arrange cutting."], ["Broken swing in park", "A swing in the children's park is broken and unsafe."]],
    other: [["Request for NOC information", "Please guide on documents needed for a construction NOC."], ["Stray dogs", "Stray dogs on our street are scaring children."]],
  };
  const serviceRequests: ServiceRequest[] = [];
  const residents = possessionPlots.map((p) => ({ plotId: p.id, memberId: p.memberId! }));
  for (let i = 0; i < 150; i++) {
    const { plotId, memberId } = r.pick(residents);
    const category = r.weighted<ServiceCategory>({ plumbing: 20, electricity: 22, security: 8, sanitation: 15, roads: 10, streetlights: 12, parks: 6, other: 7 });
    const [subject, description] = r.pick(srTemplates[category]);
    const createdDate = i < 125 ? dateBetween("2025-12-01", addDays(TODAY, -12)) : dateBetween(addDays(TODAY, -12), TODAY);
    const ageDays = daysBetween(createdDate, TODAY);
    let status: ServiceStatus = ageDays > 10 ? (r.chance(0.96) ? "resolved" : "in_progress") : r.weighted({ new: 3, assigned: 3, in_progress: 3, resolved: 2 });
    const priority = r.weighted({ low: 3, medium: 5, high: 2 });
    const assignee = r.pick(staff.filter((s) => s.department === deptOf[category]));
    const createdAt = ts(createdDate);
    const timeline: ServiceRequest["timeline"] = [{ at: createdAt, status: "new", note: "Complaint registered", by: r.pick([U.desk1, U.desk2]) }];
    const order: ServiceStatus[] = ["new", "assigned", "in_progress", "resolved"];
    let t = createdDate;
    for (let s = 1; s <= order.indexOf(status); s++) {
      t = min(addDays(t, r.int(0, 2)), TODAY);
      timeline.push({
        at: ts(t), status: order[s],
        note: order[s] === "assigned" ? `Assigned to ${assignee.name}` : order[s] === "in_progress" ? "Team on site" : r.pick(["Issue fixed and verified with resident.", "Resolved. Resident satisfied.", "Work completed."]),
        by: order[s] === "assigned" ? r.pick([U.desk1, U.desk2]) : assignee.name,
      });
    }
    if (status === "new" && ageDays > 2) status = "assigned";
    serviceRequests.push({
      id: `sr${i + 1}`, ticketNo: "", memberId, plotId, category, priority, subject, description, status,
      assigneeId: status === "new" ? undefined : assignee.id, createdAt, timeline,
      source: r.weighted({ office: 4, portal: 3, phone: 3 }),
    });
  }
  serviceRequests.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  serviceRequests.forEach((s, i) => (s.ticketNo = `SR-${pad(i + 1)}`));

  // ───────────── LEGAL ─────────────
  const caseStatuses: CaseStatus[] = ["filed", "hearing", "hearing", "hearing", "reserved", "decided", "appeal", "closed"];
  const cases: LegalCase[] = [];
  const defaulters = bookings.filter((b) => profile[b.memberId] === "defaulter");
  const proceedingsPool = [
    "Counsel for plaintiff sought time to file documents.", "Written statement filed by defendant.", "Issues framed by the court.",
    "Evidence of plaintiff recorded in part.", "Arguments heard in part; adjourned.", "Court directed local commission to visit site.",
    "Reader's note: Presiding officer on leave.", "Stay order extended till next date.", "Compromise talks; parties directed to appear in person.",
  ];
  for (let i = 0; i < 30; i++) {
    const category = r.weighted<LegalCase["category"]>({ land_dispute: 8, recovery: 8, transfer_dispute: 4, encroachment: 4, consumer: 3, other: 3 });
    const filedOn = dateBetween("2024-03-01", addDays(TODAY, -20));
    const status = r.pick(caseStatuses);
    const links: EntityRef[] = [];
    let title = "", opposing = "", societyRole: LegalCase["societyRole"] = "defendant", claim: number | undefined;
    if (category === "land_dispute") {
      const parcel = r.pick(land.filter((l) => l.status !== "negotiation"));
      links.push({ kind: "land", id: parcel.id });
      opposing = person("male").name;
      title = `${opposing} vs ${SOCIETY.name} (Khasra ${parcel.khasraNo}, ${parcel.mauza})`;
      claim = roundTo(parcel.totalPrice * r.int(5, 30) / 100, 10000);
    } else if (category === "recovery") {
      const b = r.pick(defaulters.length ? defaulters : bookings);
      links.push({ kind: "member", id: b.memberId }, { kind: "plot", id: b.plotId });
      opposing = memberById[b.memberId].name;
      societyRole = "plaintiff";
      title = `${SOCIETY.name} vs ${opposing} (recovery — plot ${plotById[b.plotId].plotNo})`;
      claim = b.installments.filter((x) => x.dueDate <= TODAY && !x.paidDate).reduce((s, x) => s + x.amount, 0) || roundTo(b.netPrice * 0.3, 1000);
    } else if (category === "transfer_dispute") {
      const t = r.pick(transfers.filter((x) => x.status === "completed"));
      links.push({ kind: "plot", id: t.plotId }, { kind: "member", id: t.fromMemberId });
      opposing = `${person().name} (legal heir of ${memberById[t.fromMemberId].name})`;
      title = `${opposing} vs ${SOCIETY.name} & others (plot ${plotById[t.plotId].plotNo})`;
    } else if (category === "encroachment") {
      const p = r.pick(plots.filter((x) => x.status === "available"));
      links.push({ kind: "plot", id: p.id });
      opposing = person("male").name;
      societyRole = "plaintiff";
      title = `${SOCIETY.name} vs ${opposing} (encroachment on plot ${p.plotNo})`;
    } else if (category === "consumer") {
      const m = r.pick(members);
      links.push({ kind: "member", id: m.id });
      opposing = m.name;
      title = `${m.name} vs ${SOCIETY.name} (delay in possession)`;
      claim = roundTo(r.int(500_000, 3_000_000), 10000);
    } else {
      opposing = r.pick(["Al-Noor Builders", "LESCO", "Punjab Revenue Authority", "Rafique Brothers (Dealers)"]);
      societyRole = r.chance(0.5) ? "plaintiff" : "defendant";
      title = societyRole === "plaintiff" ? `${SOCIETY.name} vs ${opposing}` : `${opposing} vs ${SOCIETY.name}`;
    }
    const hearings: Hearing[] = [];
    let d = addDays(filedOn, r.int(20, 45));
    const nH = status === "filed" ? r.int(0, 1) : r.int(2, 9);
    for (let h = 0; h < nH && d < TODAY; h++) {
      const next = addDays(d, r.int(21, 60));
      hearings.push({ date: d, proceedings: r.pick(proceedingsPool), nextDate: next });
      d = next;
    }
    const open = !["decided", "closed"].includes(status);
    let nextHearing: string | undefined;
    if (open) nextHearing = i < 6 ? addDays(TODAY, r.int(0, 6)) : addDays(TODAY, r.int(7, 75));
    if (hearings.length && nextHearing) hearings[hearings.length - 1].nextDate = nextHearing;
    if (!open && hearings.length) {
      hearings[hearings.length - 1].proceedings = status === "decided" ? r.pick(["Judgment announced in favour of the society.", "Suit dismissed; decided against the society."]) : "Case withdrawn / settled out of court.";
      delete hearings[hearings.length - 1].nextDate;
    }
    const checklistBase = ["Power of attorney (Wakalatnama) filed", "Copy of plaint / written statement", "Relevant agreement copies attached", "Fard / revenue record attached", "Payment ledger certified by accounts"];
    cases.push({
      id: `c${i + 1}`, caseNo: `${r.pick(["CS", "WP", "RFA", "Suit"])}-${r.int(100, 9999)}/${filedOn.slice(0, 4)}`,
      title, court: r.pick(N.COURTS), judge: r.pick(N.JUDGES), category, societyRole, opposingParty: opposing,
      lawyer: r.pick(N.LAWYERS), links, filedOn, nextHearing, status, hearings,
      checklist: checklistBase.map((item) => ({ item, done: !open || r.chance(0.7) })), claimAmount: claim,
    });
  }
  cases.sort((a, b) => a.filedOn.localeCompare(b.filedOn));

  const notices: LegalNotice[] = [];
  const overdueBookings = bookings.filter((b) => b.installments.some((x) => !x.paidDate && x.dueDate < addDays(TODAY, -45)));
  r.shuffle(overdueBookings).slice(0, 18).forEach((b) => {
    const m = memberById[b.memberId], p = plotById[b.plotId];
    const due = b.installments.filter((x) => !x.paidDate && x.dueDate <= TODAY).reduce((s, x) => s + x.amount, 0);
    const sent = dateBetween("2026-06-01", addDays(TODAY, -3));
    const status = r.weighted<LegalNotice["status"]>({ sent: 5, replied: 3, escalated: 2, draft: 1 });
    notices.push({
      id: nextId("n"), noticeNo: "", type: due > b.netPrice * 0.3 ? "cancellation" : "recovery", to: m.name, memberId: m.id, plotId: p.id,
      subject: `Outstanding instalments — plot ${p.plotNo}`,
      body: `You are hereby called upon to clear outstanding dues of Rs ${due.toLocaleString("en-PK")} against plot ${p.plotNo} within 15 days, failing which the society may cancel the allotment under the terms of the booking.`,
      sentOn: status === "draft" ? undefined : sent, replyBy: status === "draft" ? undefined : addDays(sent, 15),
      reply: status === "replied" ? { receivedOn: addDays(sent, r.int(4, 14)), summary: r.pick(["Member requested 60 days to pay due to business losses.", "Member disputes surcharge amount.", "Member will pay in two parts by month end."]) } : undefined,
      status,
    });
  });
  for (let k = 0; k < 7; k++) {
    const p = r.pick(plots.filter((x) => x.status === "possession"));
    const m = memberById[p.memberId!];
    const type = r.pick(["encroachment", "show_cause"] as const);
    const sent = dateBetween("2026-04-01", addDays(TODAY, -1));
    notices.push({
      id: nextId("n"), noticeNo: "", type, to: m.name, memberId: m.id, plotId: p.id,
      subject: type === "encroachment" ? `Encroachment on road / green belt — plot ${p.plotNo}` : `Construction without approved map — plot ${p.plotNo}`,
      body: type === "encroachment" ? "Construction material and a boundary wall extend beyond your plot line onto society land. Remove within 7 days." : "Construction has started without an approved building plan. Show cause within 7 days why action should not be taken.",
      sentOn: sent, replyBy: addDays(sent, 7), status: sent < addDays(TODAY, -20) ? r.pick(["replied", "escalated"] as const) : "sent",
      reply: undefined,
    });
  }
  notices.sort((a, b) => (a.sentOn ?? TODAY).localeCompare(b.sentOn ?? TODAY));
  notices.forEach((n, i) => {
    n.noticeNo = `${SOCIETY.code}-LN-${pad(i + 1, 4)}`;
    if (n.status === "replied" && !n.reply) n.reply = { receivedOn: addDays(n.sentOn!, r.int(3, 7)), summary: "Resident replied that the issue will be corrected within a week." };
  });

  // ───────────── DOCUMENTS ─────────────
  const documents: DocumentRecord[] = [];
  const addDoc = (title: string, type: DocumentRecord["type"], links: EntityRef[], date: string, by: string, tags: string[], versions = 1) => {
    const base = title.replace(/[^A-Za-z0-9]+/g, "_").replace(/_+$/, "");
    const v = Array.from({ length: versions }, (_, k) => ({
      version: k + 1, fileName: `${base}${k ? `_v${k + 1}` : ""}.pdf`, sizeKb: r.int(80, 2400), uploadedBy: by,
      uploadedAt: ts(min(addDays(date, k * r.int(3, 30)), TODAY)),
    }));
    documents.push({ id: nextId("d"), docNo: "", title, type, links, tags, versions: v });
  };
  for (const m of members) {
    if (m.kyc.status !== "pending") addDoc(`CNIC — ${m.name}`, "cnic", [{ kind: "member", id: m.id }], m.joinedOn, r.pick([U.desk1, U.desk2]), ["KYC"]);
  }
  for (const b of bookings) {
    const p = plotById[b.plotId];
    const first = transferOf[b.id]?.from ?? b.memberId;
    addDoc(`Booking form ${b.bookingNo} — plot ${p.plotNo}`, "agreement", [{ kind: "plot", id: p.id }, { kind: "member", id: first }], b.date, b.createdBy, ["Booking"]);
    if (b.allotmentLetterNo) addDoc(`Allotment letter ${b.allotmentLetterNo} — plot ${p.plotNo}`, "allotment_letter", [{ kind: "plot", id: p.id }, { kind: "member", id: first }], b.allottedOn!, U.sales1, ["Allotment"]);
  }
  for (const l of land) {
    if (l.agreement) addDoc(`Sale agreement ${l.agreement.agreementNo} — Khasra ${l.khasraNo}`, "agreement", [{ kind: "land", id: l.id }], l.agreement.date, U.land, ["Land", l.mauza], r.chance(0.3) ? 2 : 1);
    if (l.fard) addDoc(`Fard ${l.fard.fardNo} — ${l.mauza}`, "fard", [{ kind: "land", id: l.id }], l.fard.issuedOn, U.land, ["Land", "Revenue record"]);
    if (l.mutation) addDoc(`Intiqal ${l.mutation.intiqalNo} — Khasra ${l.khasraNo}`, "fard", [{ kind: "land", id: l.id }], l.mutation.date, U.land, ["Land", "Mutation"]);
  }
  for (const t of transfers.filter((x) => x.status === "completed")) {
    addDoc(`Transfer NOC ${t.transferNo} — plot ${plotById[t.plotId].plotNo}`, "noc", [{ kind: "plot", id: t.plotId }, { kind: "member", id: t.fromMemberId }, { kind: "member", id: t.toMemberId }, { kind: "transfer", id: t.id }], t.completedAt!, U.acc2, ["Transfer", "NOC"]);
  }
  for (const c of cases) {
    addDoc(`Plaint / petition — ${c.caseNo}`, "legal", [{ kind: "case", id: c.id }, ...c.links], c.filedOn, U.legal, ["Court"], r.chance(0.4) ? 2 : 1);
  }
  documents.sort((a, b) => a.versions[0].uploadedAt.localeCompare(b.versions[0].uploadedAt));
  documents.forEach((d, i) => (d.docNo = `DOC-${pad(i + 1, 5)}`));

  // ───────────── NOTIFICATIONS, SESSIONS, AUDIT ─────────────
  const notifications: Notification[] = [];
  const note = (at: string, title: string, body: string, roles2: Notification["roles"], ref?: EntityRef, read = false) =>
    notifications.push({ id: nextId("nt"), at, title, body, roles: roles2, ref, read });
  approvals.filter((a) => a.status === "pending").forEach((a) => note(a.requestedAt, "Approval needed", a.title, ["super_admin", "accountant"], a.ref));
  cases.filter((c) => c.nextHearing && c.nextHearing <= addDays(TODAY, 6)).forEach((c) => note(ts(addDays(TODAY, -1)), `Hearing on ${c.nextHearing!.split("-").reverse().join("-")}`, c.title, ["super_admin", "legal_officer"], { kind: "case", id: c.id }));
  serviceRequests.filter((s) => s.status === "new").forEach((s) => note(s.createdAt, `New complaint ${s.ticketNo}`, s.subject, ["super_admin", "front_desk"], { kind: "service", id: s.id }));
  note(ts(addDays(TODAY, -5)), "November bills generated", `${bills.filter((b) => b.month === "2026-11").length} maintenance & utility bills issued`, ["super_admin", "accountant", "front_desk"], undefined, true);
  note(ts(addDays(TODAY, -3)), "Block E ballot scheduled", `Ballot for ${ballotMembers.length} files on ${addDays(TODAY, 9).split("-").reverse().join("-")}`, ["super_admin", "sales_officer"], undefined, true);
  notifications.sort((a, b) => b.at.localeCompare(a.at));

  const sessions: Session[] = [
    [U.admin, "39.45.12.201", "Chrome on Windows"], [U.acc1, "192.168.10.24", "Chrome on Windows"], [U.sales1, "192.168.10.31", "Edge on Windows"],
    [U.desk1, "192.168.10.40", "Chrome on Windows"], [U.legal, "111.88.44.19", "Safari on iPhone"], [U.gm, "39.32.180.7", "Chrome on macOS"],
  ].map(([userId, ip, device], i) => ({ id: `ss${i + 1}`, userId, ip, device, startedAt: ts(TODAY).replace(/T\d\d/, `T0${8 + (i % 2)}`), lastSeen: ts(TODAY) }));
  const ipOf = Object.fromEntries(sessions.map((s) => [s.userId, s.ip]));
  const ipFor = (uid: string) => ipOf[uid] ?? `192.168.10.${20 + Number(uid.slice(1))}`;

  const audit: AuditEntry[] = [];
  const recentFrom = addDays(TODAY, -21);
  for (const v of vouchers.filter((x) => x.date >= recentFrom)) {
    const amt = v.lines.reduce((s, l) => s + l.debit, 0);
    audit.push({ id: "", at: v.createdAt, userId: v.createdBy, action: v.status === "posted" ? "Posted" : "Submitted", entity: "voucher", entityId: v.id, summary: `${v.voucherNo} · ${v.narration}`, newValue: `Rs ${amt.toLocaleString("en-PK")}`, ip: ipFor(v.createdBy) });
  }
  for (const b of bookings.filter((x) => x.date >= recentFrom)) {
    audit.push({ id: "", at: ts(b.date), userId: b.createdBy, action: "Created", entity: "booking", entityId: b.id, summary: `Booking ${b.bookingNo} for plot ${plotById[b.plotId].plotNo}`, ip: ipFor(b.createdBy) });
  }
  for (const s of serviceRequests.filter((x) => x.createdAt >= recentFrom)) {
    for (const t of s.timeline.slice(1)) {
      const uid = t.by.startsWith("u") ? t.by : U.desk1;
      audit.push({ id: "", at: t.at, userId: uid, action: "Updated", entity: "service", entityId: s.id, summary: `${s.ticketNo} status changed`, oldValue: "", newValue: t.status, ip: ipFor(uid) });
    }
  }
  for (const a of approvals) for (const s of a.steps) if (s.at && s.at >= recentFrom && s.userId) {
    audit.push({ id: "", at: s.at, userId: s.userId, action: s.decision === "submitted" ? "Submitted" : s.decision === "approved" ? "Approved" : "Rejected", entity: a.ref.kind, entityId: a.ref.id, summary: `${s.label}: ${a.title}`, ip: ipFor(s.userId) });
  }
  audit.push({ id: "", at: ts(addDays(TODAY, -8)), userId: U.admin, action: "Updated", entity: "user", entityId: "u11", summary: "User Tariq Mahmood deactivated", oldValue: "Active", newValue: "Inactive", ip: ipFor(U.admin) });
  audit.sort((a, b) => b.at.localeCompare(a.at));
  audit.forEach((a, i) => (a.id = `au${audit.length - i}`));

  // ───────────── BANK STATEMENT (HBL, last ~5 weeks) ─────────────
  const bankStatement: BankStatementLine[] = [];
  const stmtFrom = "2026-11-01";
  for (const v of vouchers.filter((x) => x.status === "posted" && x.date >= stmtFrom)) {
    for (const l of v.lines.filter((x) => x.accountCode === "1120")) {
      const date = min(addDays(v.date, r.int(0, 2)), TODAY);
      const matched = v.date < addDays(TODAY, -8) ? r.chance(0.93) : false;
      bankStatement.push({
        id: nextId("bs"), bankAccountId: "ba1", date,
        description: l.debit ? (v.paymentMode === "cash" ? "CASH DEPOSIT" : v.paymentMode === "pay_order" ? "PO CLEARING" : "IBFT / CHQ CLEARING") : v.paymentMode === "cheque" ? `CHQ PAID ${v.instrumentNo ?? ""}`.trim() : "FUNDS TRANSFER",
        reference: v.instrumentNo ?? r.digits(10), debit: l.credit, credit: l.debit, matchedVoucherId: matched ? v.id : undefined,
      });
    }
  }
  bankStatement.push(
    { id: nextId("bs"), bankAccountId: "ba1", date: "2026-11-30", description: "PROFIT ON PLS ACCOUNT", reference: "PRF-NOV26", debit: 0, credit: 1_842_350 },
    { id: nextId("bs"), bankAccountId: "ba1", date: "2026-11-28", description: "SMS ALERT & SERVICE CHARGES", reference: "SVC-1126", debit: 2_350, credit: 0 },
    { id: nextId("bs"), bankAccountId: "ba1", date: "2026-12-02", description: "IBFT FROM UNKNOWN — REF MUHAMMAD ASLAM", reference: r.digits(10), debit: 0, credit: 350_000 },
    { id: nextId("bs"), bankAccountId: "ba1", date: "2026-12-03", description: "WHT ON PROFIT", reference: "WHT-NOV26", debit: 276_350, credit: 0 },
  );
  bankStatement.sort((a, b) => a.date.localeCompare(b.date));

  // ───────────── approval rules & security ─────────────
  const approvalRules: ApprovalRule[] = [
    { type: "voucher", label: `Vouchers ≥ Rs ${VOUCHER_APPROVAL_THRESHOLD.toLocaleString("en-PK")}`, levels: 3, thresholdAmount: VOUCHER_APPROVAL_THRESHOLD },
    { type: "land_payment", label: "Payments to landowners", levels: 3 },
    { type: "transfer", label: "Plot transfers", levels: 3 },
    { type: "possession", label: "Possession handover", levels: 2 },
    { type: "booking_discount", label: "Booking discount above plan", levels: 2 },
    { type: "noc", label: "NOC issuance", levels: 2 },
  ];

  // ───────────── counters for new records created in the app ─────────────
  const counters: Record<string, number> = {
    booking: bookings.length + 1, allotment: bookings.length + 1, transfer: transfers.length + 1,
    member: members.length + 1001, service: serviceRequests.length + 1, notice: notices.length + 1,
    document: documents.length + 1, land: land.length + 1, case: cases.length + 1, bill: bills.length + 1,
    ...Object.fromEntries(Object.entries(vCount).map(([k, v]) => [k, v + 1])),
  };

  void voucherById;
  return {
    version: DATA_VERSION, roles, users, sessions, audit, approvalRules, approvals, notifications,
    security: {
      ipWhitelistEnabled: false,
      ipWhitelist: [{ ip: "192.168.10.0/24", label: "Head office LAN" }, { ip: "39.45.12.201", label: "Admin home" }, { ip: "39.32.180.7", label: "GM office" }],
      passwordPolicy: { minLength: 10, requireUpper: true, requireNumber: true, requireSymbol: true, expiryDays: 90, lockoutAttempts: 5 },
      sessionTimeoutMinutes: 30,
    },
    land, blocks, plots, paymentPlans, bookings, transfers, ballots, members,
    accounts, vouchers, bankAccounts, bankStatement, documents,
    chargeRates, penaltyRule, bills, staff, serviceRequests, reminders: [], cases, notices, counters,
  };
}
