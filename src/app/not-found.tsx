import Link from "next/link";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";

export default function NotFound() {
  return (
    <EmptyState
      icon={<Compass />}
      title="This page doesn't exist."
      description="The link may be wrong, or the page was moved."
      actions={
        <Button asChild variant="primary">
          <Link href="/">Go to dashboard</Link>
        </Button>
      }
    />
  );
}
