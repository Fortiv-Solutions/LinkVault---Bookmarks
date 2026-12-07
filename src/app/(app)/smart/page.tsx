import type { Metadata } from "next";
import { SmartView } from "@/components/views/library-views";

export const metadata: Metadata = { title: "Smart collection" };

export default function Page() {
  return <SmartView />;
}
