// src/components/ReportTypeBadge.tsx
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { typeMeta } from "@/lib/report-type";

export function ReportTypeBadge({
  type,
  className,
}: {
  type: string;
  className?: string;
}) {
  const meta = typeMeta(type);
  return (
    <Badge className={cn("shadow-md", meta.badge, className)}>
      {meta.label}
    </Badge>
  );
}
