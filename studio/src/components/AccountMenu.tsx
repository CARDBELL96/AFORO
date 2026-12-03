import { useEffect, useId, useRef, useState } from "react";
import {
  ArrowLeftRight,
  Building2,
  ChevronDown,
  LogOut,
  UserRound,
} from "lucide-react";

export function initialsFor(name?: string, email?: string): string {
  const source = (name || "").trim();
  if (source) {
    const parts = source.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return source.slice(0, 2).toUpperCase();
  }
  const handle = (email || "AF").split("@")[0].replace(/[^a-zA-Z0-9]/g, "");
  return (handle.slice(0, 2) || "AF").toUpperCase();
}

export interface AccountMenuProps {
  placement: "topbar" | "sidebar";
  name?: string;
  email?: string;
  roleLabel?: string;
  avatar?: string;
  onProfile?: () => void;
  onSwitchOrganization?: () => void;
  onSwitchAccount?: () => void;
  onSignOut?: () => void;
}

export default function AccountMenu({
  placement,
  name,
  email,
  roleLabel = "Organizador",
  avatar,
  onProfile,
  onSwitchOrganization,
  onSwitchAccount,
  onSignOut,
}: AccountMenuProps) {
  const reactId = useId().replace(/:/g, "");
  const triggerId = `account-trigger-${placement}-${reactId}`;
  const popoverId = `account-menu-${placement}-${reactId}`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const groupRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  const displayName = (name || "").trim() || (email ? email.split("@")[0] : "Mi cuenta");
  const initials = initialsFor(name, email);

  // Sync open state & apply viewport-aware positioning fallback when CSS Anchor Positioning isn't supported
  useEffect(() => {
    const pop = popoverRef.current;
    const trigger = triggerRef.current;
    if (!pop || !trigger) return;

    const positionFallback = () => {
      if (typeof CSS !== "undefined" && CSS.supports("position-area: block-end")) return;
      const rect = trigger.getBoundingClientRect();
      const popRect = pop.getBoundingClientRect();
      const width = popRect.width || 248;
      const height = popRect.height || 260;
      const margin = 8;

      let top = placement === "sidebar" ? rect.top - height - margin : rect.bottom + margin;
      if (top < margin) top = rect.bottom + margin;
      if (top + height > window.innerHeight - margin) {
        top = Math.max(margin, rect.top - height - margin);
      }

      let left = placement === "topbar" ? rect.right - width : rect.left;
      left = Math.max(margin, Math.min(left, window.innerWidth - width - margin));

      pop.style.left = `${Math.round(left)}px`;
      pop.style.top = `${Math.round(top)}px`;
    };

    const onToggle = (event: Event) => {
      const nextOpen = (event as ToggleEvent).newState === "open";
      setOpen(nextOpen);
      if (nextOpen) {
        requestAnimationFrame(positionFallback);
      }
    };

    pop.addEventListener("toggle", onToggle);
    return () => pop.removeEventListener("toggle", onToggle);
  }, [placement]);

  // Keyboard navigation fallback when native focusgroup is unavailable
  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    const hasNativeFocusgroup = "focusGroup" in HTMLElement.prototype;
    if (!hasNativeFocusgroup) {
      group.setAttribute("role", "menu");
      group.querySelectorAll("button").forEach((btn) => btn.setAttribute("role", "menuitem"));
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        popoverRef.current?.hidePopover?.();
        triggerRef.current?.focus();
        return;
      }
      if (event.key === "Tab") {
        popoverRef.current?.hidePopover?.();
        return;
      }
      if (hasNativeFocusgroup) return;
      if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
      const items = [...group.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
      if (!items.length) return;
      const idx = items.indexOf(document.activeElement as HTMLButtonElement);
      const next =
        event.key === "Home"
          ? 0
          : event.key === "End"
            ? items.length - 1
            : (idx + (event.key === "ArrowUp" ? -1 : 1) + items.length) % items.length;
      event.preventDefault();
      items[next].focus({ preventScroll: true });
    };

    group.addEventListener("keydown", onKeyDown);
    return () => group.removeEventListener("keydown", onKeyDown);
  }, []);

  const toggleMenu = () => {
    const pop = popoverRef.current;
    if (!pop) return;
    try {
      if (pop.matches(":popover-open")) pop.hidePopover();
      else pop.showPopover();
    } catch {
      // Fallback for environments without native Popover API
      setOpen((prev) => !prev);
    }
  };

  const runAction = (action?: () => void) => {
    try {
      popoverRef.current?.hidePopover?.();
    } catch {
      setOpen(false);
    }
    action?.();
  };

  const anchorName = `--acct-${placement}-${reactId}`;

  return (
    <div className={`account-menu-host account-menu-${placement}`}>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        data-account-trigger={placement}
        className={placement === "topbar" ? "topbar-account-trigger" : "profile sidebar-account-trigger"}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={popoverId}
        style={{ anchorName } as React.CSSProperties}
        onClick={toggleMenu}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            if (!open) toggleMenu();
            requestAnimationFrame(() => {
              groupRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
            });
          }
        }}
      >
        <span className={placement === "topbar" ? "avatar small" : "avatar"} aria-hidden="true">
          {avatar ? <img src={avatar} alt="" /> : initials}
        </span>
        {placement === "topbar" ? (
          <>
            <span className="topbar-account-name">{displayName}</span>
            <ChevronDown size={14} className={`account-chevron ${open ? "is-open" : ""}`} aria-hidden="true" />
          </>
        ) : (
          <>
            <span className="sidebar-account-meta">
              <strong>{displayName}</strong>
              <small>{roleLabel}</small>
            </span>
            <ChevronDown size={15} className={`account-chevron ${open ? "is-open" : ""}`} aria-hidden="true" />
          </>
        )}
      </button>

      <div
        ref={popoverRef}
        id={popoverId}
        popover="auto"
        className={`account-popover account-popover-${placement} ${open ? "is-open" : ""}`}
        style={{ positionAnchor: anchorName } as React.CSSProperties}
      >
        <div
          ref={groupRef}
          {...({ focusgroup: "menu nomemory" } as Record<string, string>)}
          aria-labelledby={triggerId}
          className="account-popover-inner"
        >
          <div className="account-popover-head">
            <span className="avatar" aria-hidden="true">
              {avatar ? <img src={avatar} alt="" /> : initials}
            </span>
            <div className="account-popover-id">
              <strong>{displayName}</strong>
              {email && <small>{email}</small>}
              <span className="account-role-tag">{roleLabel}</span>
            </div>
          </div>

          <hr className="account-menu-sep" />

          <div className="account-menu-section">
            <button type="button" className="account-menu-item" onClick={() => runAction(onProfile)}>
              <UserRound size={15} aria-hidden="true" />
              <span>Mi perfil</span>
            </button>
            <button type="button" className="account-menu-item" onClick={() => runAction(onSwitchOrganization)}>
              <Building2 size={15} aria-hidden="true" />
              <span>Cambiar organización</span>
            </button>
          </div>

          <hr className="account-menu-sep" />

          <div className="account-menu-section">
            <button type="button" className="account-menu-item account-menu-switch" onClick={() => runAction(onSwitchAccount)}>
              <ArrowLeftRight size={15} aria-hidden="true" />
              <span>Cambiar cuenta</span>
            </button>
          </div>

          <hr className="account-menu-sep" />

          <div className="account-menu-section">
            <button type="button" className="account-menu-item account-menu-danger" onClick={() => runAction(onSignOut)}>
              <LogOut size={15} aria-hidden="true" />
              <span>Cerrar sesión</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
