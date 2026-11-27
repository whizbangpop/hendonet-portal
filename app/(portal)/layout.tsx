import { SiteHeader } from "@/app/components/SiteHeader";
import { PORTAL_NAME, PORTAL_VERSION } from "@/lib/brand";

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="flex-1 px-3 py-3">
        <div className="w-full">{children}</div>
      </main>
      <footer className="mt-3 border-t border-(--line-strong) px-3 py-1.5 text-[10px] text-[#666666]">
        <div className="flex flex-wrap justify-between gap-2">
          <span>
            {PORTAL_NAME} v{PORTAL_VERSION}
          </span>
          <span>For assistance, use Request Support on the Home page.</span>
        </div>
      </footer>
    </>
  );
}
