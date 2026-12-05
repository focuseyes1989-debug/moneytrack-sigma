import { SectionSkeleton } from "@/components/dashboard/skeletons";
export default function Loading() {
  return (
    <div
      className="space-y-6"
      role="status"
      aria-label="Loading transactions / ငွေစာရင်းဖွင့်နေသည်"
    >
      <SectionSkeleton />
      <SectionSkeleton list />
    </div>
  );
}
