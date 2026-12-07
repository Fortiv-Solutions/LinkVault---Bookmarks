import type { Metadata } from "next";
import { RecentView } from "@/components/views/library-views";

export const metadata: Metadata = { title: "Recently added" };

export default function Page() {
  return <RecentView />;
}
