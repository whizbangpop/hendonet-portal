import Link from "next/link";
import { PORTAL_NAME } from "@/lib/brand";

export default function NotFound() {
  return (
    <>
      <div className="border-b border-(--line-strong) bg-white px-3 py-2 text-[18px] font-bold text-(--navy)">{PORTAL_NAME}</div>
      <div className="h-[26px] border-b-[3px] border-(--box-title) bg-(--navy)" />
      <main className="flex flex-1 items-start justify-center px-3 pt-16">
        <div className="box w-full max-w-[420px]">
          <div className="box-title">Error 404: Page Not Found</div>
          <div className="box-body space-y-3">
            <p>The page you requested does not exist, or you do not have permission to view it.</p>
            <div className="border-t border-(--line) pt-2 text-right">
              <Link href="/" className="btn">
                Return to Home
              </Link>
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
