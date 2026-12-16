import Link from "next/link";

export default function PanelNotFound() {
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-bold">This video no longer exists</h1>
      <Link href="/admin/videos" className="font-semibold text-leaf underline underline-offset-4">
        Back to videos
      </Link>
    </div>
  );
}
