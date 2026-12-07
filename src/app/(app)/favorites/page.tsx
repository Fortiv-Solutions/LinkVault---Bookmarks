import type { Metadata } from "next";
import { FavoritesView } from "@/components/views/library-views";

export const metadata: Metadata = { title: "Favorites" };

export default function Page() {
  return <FavoritesView />;
}
