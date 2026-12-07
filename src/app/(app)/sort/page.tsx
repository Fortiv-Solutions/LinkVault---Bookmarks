import type { Metadata } from "next";
import { SortView } from "@/components/views/sort-view";

export const metadata: Metadata = { title: "Sort links" };

export default function Page() {
  return <SortView />;
}
