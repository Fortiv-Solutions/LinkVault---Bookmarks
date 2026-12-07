import type { Metadata } from "next";
import { ReadingView } from "@/components/views/library-views";

export const metadata: Metadata = { title: "Reading list" };

export default function Page() {
  return <ReadingView />;
}
