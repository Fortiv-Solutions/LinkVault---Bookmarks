import type { Metadata } from "next";
import { ArchivedView } from "@/components/views/library-views";

export const metadata: Metadata = { title: "Archived" };

export default function Page() {
  return <ArchivedView />;
}
