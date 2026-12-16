export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="animate-pulse space-y-5">
      <div className="h-9 w-56 rounded-lg bg-cream" />
      <div className="h-64 rounded-2xl bg-cream" />
      <div className="h-40 rounded-2xl bg-cream" />
    </div>
  );
}
