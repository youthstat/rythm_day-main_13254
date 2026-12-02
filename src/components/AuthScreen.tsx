import React, { useRef, useState } from 'react';
import { APP_CONFIG } from '../config/appConfig.ts';
import emblemImg from '../assets/images/daily_studio_emblem_1796024923387.jpg';
import { ArrowRight, Lock } from 'lucide-react';

export const UNLOCK_KEY = 'rytm_dnya_unlocked';

export function isUnlocked(): boolean {
  try {
    return window.localStorage.getItem(UNLOCK_KEY) === '1';
  } catch {
    return false;
  }
}

interface AuthScreenProps {
  onUnlock: () => void;
}

/** Passcode lock screen (single owner workspace). */
export const AuthScreen: React.FC<AuthScreenProps> = ({ onUnlock }) => {
  const [value, setValue] = useState('');
  const [error, setError] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (value.trim() === APP_CONFIG.passcode) {
      try {
        window.localStorage.setItem(UNLOCK_KEY, '1');
      } catch {
        // private browsing — skip persisting unlock flag
      }
      onUnlock();
      return;
    }
    setError(true);
    setValue('');
    inputRef.current?.focus();
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
      <form
        onSubmit={submit}
        className="w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900 p-5 sm:p-6 space-y-5"
      >
        <div className="flex items-center gap-3.5">
          <img
            src={emblemImg}
            alt="Daily Rhythm"
            className="h-12 w-12 rounded-xl object-cover border border-slate-700"
          />
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-50">Daily Rhythm</h1>
            <p className="text-xs text-slate-400">Personal Workspace · B2 → C1</p>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="passcode" className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
            <Lock className="h-3.5 w-3.5 text-emerald-400" /> Passcode
          </label>
          <input
            id="passcode"
            ref={inputRef}
            type="password"
            inputMode="numeric"
            autoComplete="current-password"
            autoFocus
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setError(false);
            }}
            className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 text-base tracking-widest text-slate-100 outline-none focus:border-emerald-600"
          />
          {error && <p className="text-xs text-rose-300">Incorrect passcode. Try again.</p>}
        </div>

        <button
          type="submit"
          className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800"
        >
          Unlock <ArrowRight className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
};
