import Link from "next/link";
import { Package2, Clock } from "lucide-react";
import { ThemeToggle } from "./theme-toggle";

export function SiteHeader() {
  return (
    <header className="border-b bg-linear-to-r from-background via-background to-background/80 backdrop-blur-lg sticky top-0 z-50 border-border/40">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4">
        <Link
          href="/"
          className="flex items-center gap-2 font-bold tracking-tight text-lg hover:opacity-80 transition-opacity"
        >
          <div className="p-2 bg-linear-to-br from-primary to-primary/70 rounded-lg">
            <Package2 className="size-5 text-primary-foreground" />
          </div>
          <span className="hidden sm:inline">Allo Inventory</span>
        </Link>
        <span className="text-muted-foreground text-sm hidden md:inline flex-1 text-center">
          Multi-warehouse reservation system
        </span>
        <div className="flex items-center gap-3">
          <Link
            href="/reservations"
            className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-primary transition-colors"
          >
            <Clock className="size-4" />
            <span className="hidden sm:inline">Reservations</span>
          </Link>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
