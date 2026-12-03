export default function Loading() {
  return (
    <div className="space-y-4">
      <div className="h-5 w-48 animate-pulse rounded bg-brand-softer" />
      <div className="h-28 animate-pulse rounded-2xl bg-brand-softer" />
      <div className="grid gap-4 md:grid-cols-2">
        <div className="h-44 animate-pulse rounded-2xl bg-brand-softer" />
        <div className="h-44 animate-pulse rounded-2xl bg-brand-softer" />
      </div>
    </div>
  );
}