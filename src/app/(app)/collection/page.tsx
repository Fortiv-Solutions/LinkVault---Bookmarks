import type { Metadata } from "next";
import { CollectionView } from "@/components/views/library-views";

export const metadata: Metadata = { title: "Collection" };

export default function Page() {
  return <CollectionView />;
}
