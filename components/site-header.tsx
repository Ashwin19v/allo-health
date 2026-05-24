import Link from "next/link";
import { Package2 } from "lucide-react";
import { ThemeToggle } from "./theme-toggle";

export function SiteHeader() {
  return (
    <header className="border-b bg-gradient-to-r from-background via-background to-background/80 backdrop-blur-lg sticky top-0 z-50 border-border/40">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4">
        <Link
          href="/"
          className="flex items-center gap-2 font-bold tracking-tight text-lg hover:opacity-80 transition-opacity"
        >
          <div className="p-2 bg-gradient-to-br from-primary to-primary/70 rounded-lg">
            <Package2 className="size-5 text-primary-foreground" />
          </div>
          <span className="hidden sm:inline">Allo Inventory</span>
        </Link>
        <span className="text-muted-foreground text-sm hidden md:inline flex-1 text-center">
          Multi-warehouse reservation system
        </span>
        <ThemeToggle />
      </div>
    </header>
  );
}
