"use client";

import Link from "next/link";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <Compass className="mb-4 size-10 text-muted-foreground" />
      <h1 className="text-xl font-semibold">Page not found</h1>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">This address doesn&apos;t match any screen. Use the sidebar or press ⌘K to search.</p>
      <Button className="mt-5" render={<Link href="/dashboard" />} nativeButton={false}>Back to dashboard</Button>
    </div>
  );
}
