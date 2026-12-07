import type { Metadata } from "next";
import { AllBookmarksView } from "@/components/views/library-views";

export const metadata: Metadata = { title: "All bookmarks" };

export default function Page() {
  return <AllBookmarksView />;
}
