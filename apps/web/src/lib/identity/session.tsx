import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';
import { navigate, useRoute } from '../../router';
import { coreRequest, identityEnabled, unverifiedBuyerMode } from '../commerce/core-client';
import { accountPath, type AccountScreen } from './context';

export interface Profile { id: string; name: string; email: string; role: string; verified: boolean; phone?: string; avatar?: string; city?: string; genres?: string[] }
export function canOperateAsBuyer(profile: Profile | null | undefined, allowUnverified = unverifiedBuyerMode): boolean {
  return Boolean(profile && (profile.verified || (allowUnverified && profile.role === 'FAN')));
}
export type PromptScreen = Extract<AccountScreen, 'ingresar' | 'registro' | 'verificar' | 'recuperar'>;
interface Prompt { id: number; screen: PromptScreen; verified: boolean; location: string }
interface Auth {
  profile: Profile | null;
  loading: boolean;
  prompt: Prompt | null;
  openAccount: (screen: PromptScreen) => void;
  closeAccount: () => void;
  reconnect: (resume: () => void) => void;
  requireAccount: (after?: () => void, verified?: boolean, screen?: PromptScreen) => boolean;
  completePrompt: (id: number, user: Profile) => void;
  complete: (profile: Profile, returnTo?: string, verified?: boolean) => void;
  setProfile: (profile: Profile | null) => void;
  logout: () => Promise<void>;
}
const Context = createContext<Auth | null>(null);
const noop = () => {};
const inactive: Auth = {
  profile:null, loading:false, prompt:null, requireAccount:()=>true, openAccount:noop,
  closeAccount:noop, reconnect:noop, completePrompt:noop, complete:noop, setProfile:noop, logout:async()=>{},
};
const currentLocation = () => window.location.pathname + window.location.search + window.location.hash;

export function SessionProvider({ children }: PropsWithChildren) {
  const [profile, setUser] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(identityEnabled);
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const sequence = useRef(0);
  const generation = useRef(0);
  const pending = useRef<{ prompt: Prompt; resume?: () => void } | null>(null);
  const { path, search, hash } = useRoute();
  const location = path + search + hash;
  const setProfile = useCallback((user: Profile | null) => {
    generation.current++;
    setUser(user);
  }, []);
  useEffect(() => {
    if (!identityEnabled) return;
    const version = generation.current;
    let active = true;
    coreRequest<Profile>('/identity/profile').then(user => {
      if (active && version === generation.current) setUser(user);
    }).catch(() => {}).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const closeAccount = useCallback(() => {
    pending.current = null;
    setPrompt(null);
  }, []);
  useEffect(() => {
    if (pending.current && pending.current.prompt.location !== location) closeAccount();
  }, [location, closeAccount]);

  const start = useCallback((screen: PromptScreen, verified = false, resume?: () => void) => {
    if (!identityEnabled || pending.current) return;
    const next = { id: ++sequence.current, screen, verified, location: currentLocation() };
    pending.current = { prompt: next, resume };
    setPrompt(next);
  }, []);
  const reconnect = useCallback((resume:()=>void) => {
    setProfile(null);
    start('ingresar',true,resume);
  }, [setProfile,start]);
  const openAccount = useCallback((screen: PromptScreen) => start(screen), [start]);
  const requireAccount = useCallback((resume?: () => void, verified = false, screen: PromptScreen = 'ingresar') => {
    if (!identityEnabled || (profile && (!verified || canOperateAsBuyer(profile)))) return true;
    start(profile ? 'verificar' : screen, verified, resume);
    return false;
  }, [profile, start]);
  const completePrompt = useCallback((id: number, user: Profile) => {
    const operation = pending.current;
    if (!operation || operation.prompt.id !== id || operation.prompt.location !== currentLocation()) return;
    setProfile(user);
    if (operation.prompt.verified && !canOperateAsBuyer(user)) {
      operation.prompt = { ...operation.prompt, screen:'verificar' };
      setPrompt(operation.prompt);
      return;
    }
    closeAccount();
    operation.resume?.();
  }, [closeAccount, setProfile]);
  const complete = useCallback((user: Profile, returnTo?: string, verified = false) => {
    setProfile(user);
    if (verified && !canOperateAsBuyer(user)) {
      navigate(accountPath('verificar', returnTo, true), { replace:true });
      return;
    }
    navigate(returnTo ?? '/cuenta/perfil', { replace:true });
  }, [setProfile]);
  const logout = useCallback(async () => {
    await coreRequest('/identity/logout', {});
    setProfile(null);
    closeAccount();
  }, [closeAccount, setProfile]);
  const value = useMemo(() => ({ profile, loading, prompt, openAccount, closeAccount, reconnect,
    requireAccount, completePrompt, complete, setProfile, logout }),
  [profile, loading, prompt, openAccount, closeAccount, reconnect, requireAccount, completePrompt, complete, setProfile, logout]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useSession() {
  const auth = useContext(Context);
  if (!identityEnabled) return inactive;
  if (!auth) throw new Error('Falta SessionProvider.');
  return auth;
}
