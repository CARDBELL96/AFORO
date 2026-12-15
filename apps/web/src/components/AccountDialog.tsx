import { useEffect, useRef, useState } from 'react';
import { AccountForm, accountCopy, accountTitles } from '../pages/Account';
import { useSession, type PromptScreen } from '../lib/identity/session';
import { dismissWithMotion } from '../lib/navigation-motion';
import { Icon } from './Icon';

export function AccountDialog({ id, initial }: { id:number; initial:PromptScreen }) {
  const auth = useSession();
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const active = useRef(true);
  const [picked, setPicked] = useState({from:initial,screen:initial});
  const screen = picked.from === initial ? picked.screen : initial;
  useEffect(() => {
    const element = dialog.current;
    const trigger = document.activeElement;
    active.current = true;
    element?.showModal();
    return () => {
      active.current = false;
      element?.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({preventScroll:true});
    };
  }, []);
  useEffect(() => { heading.current?.focus({ preventScroll:true }); }, [screen]);
  const close = () => { active.current = false; dismissWithMotion(dialog.current, auth.closeAccount); };
  const change = (next: string) => {
    if (next === 'ingresar' || next === 'registro' || next === 'verificar' || next === 'recuperar')
      setPicked({ from:initial, screen:next });
  };
  return <dialog ref={dialog} className="account-shell account-dialog" aria-labelledby="account-dialog-title"
    onKeyDown={event=>{ if (event.key==='Escape') event.stopPropagation(); }}
    onCancel={event=>{ event.preventDefault(); close(); }}>
    <div className="account-dialog__body">
      <button className="icon-btn account-dialog__close" type="button" aria-label="Cerrar autenticación" onClick={close}><Icon name="close"/></button>
      <div className="account-content">
        <h2 id="account-dialog-title" ref={heading} tabIndex={-1}>{accountTitles[screen]}</h2>
        <p className="account-description">{accountCopy[screen]}</p>
        <AccountForm key={screen} screen={screen} isCurrent={()=>active.current}
          onSwitch={change} onComplete={user=>auth.completePrompt(id,user)} />
      </div>
    </div>
  </dialog>;
}
