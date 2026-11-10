"use client";

import { ChevronDown, LogOut, UserRound } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { logout } from "@/app/actions/auth";
import { UserAvatar } from "./user-avatar";
import { ThemeMenuOptions } from "@/app/_components/theme-control";

function LogoutButton({ buttonRef }: { buttonRef: React.RefObject<HTMLButtonElement | null> }) {
  const { pending } = useFormStatus();

  return (
    <button
      ref={buttonRef}
      type="submit"
      role="menuitem"
      disabled={pending}
      className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-red-600 transition hover:bg-red-50 focus:bg-red-50 focus:outline-none disabled:cursor-wait disabled:opacity-60"
    >
      <LogOut aria-hidden="true" className="size-4" strokeWidth={2} />
      {pending ? "Cerrando sesión…" : "Cerrar sesión"}
    </button>
  );
}

export function UserMenu({ user }: { user: { id: string; name: string; email: string; hasAvatar: boolean; version: number } }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const logoutButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    containerRef.current?.querySelector<HTMLElement>('[role^="menuitem"]')?.focus();

    function handlePointerDown(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !containerRef.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
      if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
        event.preventDefault();
        const items = Array.from(containerRef.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? []);
        const index = items.findIndex(item => item === document.activeElement);
        const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1
          : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
        items[next]?.focus();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div
      ref={containerRef}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      className="relative flex shrink-0 items-center gap-3"
    >
      <div className="hidden text-right md:block">
        <p className="max-w-40 truncate text-sm font-semibold">{user.name}</p>
        <p className="text-xs text-muted">Administrador</p>
      </div>

      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? "user-menu-panel" : undefined}
        aria-label={open ? "Cerrar menú de usuario" : "Abrir menú de usuario"}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={event => { if (event.key === "ArrowDown" && !open) { event.preventDefault(); setOpen(true); } }}
        className="group flex min-h-11 items-center gap-1 rounded-full outline-none focus-visible:ring-4 focus-visible:ring-brand-100"
      >
        <UserAvatar {...user} />
        <ChevronDown
          aria-hidden="true"
          className={`size-4 text-muted transition-transform ${open ? "rotate-180" : ""}`}
          strokeWidth={2}
        />
      </button>

      {open ? (
        <div
          id="user-menu-panel"
          role="menu"
          aria-label="Menú de usuario"
          className="absolute top-full right-0 z-50 mt-3 max-h-[calc(100dvh-11rem)] w-[min(20rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-2xl border border-line bg-surface p-2 shadow-xl shadow-brand-950/10"
        >
          <div className="border-b border-line px-3 py-2.5">
            <p className="text-sm font-semibold text-ink">{user.name}</p>
            <p className="mt-0.5 text-xs text-muted">{user.email}</p>
            <p className="mt-0.5 text-xs text-muted">Administrador</p>
          </div>
          <Link href="/perfil" role="menuitem" onNavigate={() => setOpen(false)} className="mt-1.5 flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-brand-800 hover:bg-brand-50">
            <UserRound aria-hidden="true" className="size-4" />Mi perfil
          </Link>
          <ThemeMenuOptions />
          <form action={logout} className="pt-1.5">
            <LogoutButton buttonRef={logoutButtonRef} />
          </form>
        </div>
      ) : null}
    </div>
  );
}
