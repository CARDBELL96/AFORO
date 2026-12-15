import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

export function AdminDetail({ title, subtitle, close, children }: {
  title: string;
  subtitle: string;
  close: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  function dismiss() {
    const node=dialog.current;
    if (!node || matchMedia("(prefers-reduced-motion: reduce)").matches || !node.animate) return close();
    if (node.dataset.closing) return;
    node.dataset.closing="true";
    void node.animate([{opacity:1},{opacity:0,transform:"translateX(12px)"}],{duration:140,easing:"ease-in"}).finished.then(()=>{if(node.isConnected)close()},()=>{if(node.isConnected)close()});
  }
  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    return () => {
      if (element?.open) element.close();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className="admin-detail"
      aria-labelledby={heading}
      onCancel={event => {
        event.preventDefault();
        dismiss();
      }}
      onClick={event => {
        if (event.target === event.currentTarget) dismiss();
      }}
    >
      <section className="admin-detail-surface">
        <header className="admin-detail-head">
          <div className="admin-detail-heading">
            <p className="admin-detail-kicker">{subtitle}</p>
            <h2 id={heading}>{title}</h2>
          </div>
          <button
            type="button"
            className="admin-icon-btn"
            aria-label="Cerrar detalle"
            onClick={dismiss}
          >
            <X size={17} aria-hidden="true" />
          </button>
        </header>
        <div className="admin-detail-body">{children}</div>
      </section>
    </dialog>
  );
}
