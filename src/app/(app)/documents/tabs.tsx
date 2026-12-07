"use client";

import { ModuleTabs } from "@/components/shared";

export function DocTabs() {
  return <ModuleTabs tabs={[{ href: "/documents", label: "Library", exact: true }, { href: "/documents/noc", label: "NOC generator" }]} />;
}

export const DOC_TYPE = {
  cnic: "CNIC copies", agreement: "Agreements", noc: "NOCs", fard: "Fard / revenue", allotment_letter: "Allotment letters", legal: "Legal", receipt: "Receipts", other: "Other",
} as const;
