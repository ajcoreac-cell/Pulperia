import React, { useState } from 'react';
import { Lock, Mail, LogIn, Store } from 'lucide-react';
import { supabase } from '../lib/supabase';

export default function LoginModulo({ nombreNegocio = 'Mi Pulpería' }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [cargando, setCargando] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  async function iniciarSesion(e) {
    e.preventDefault();
    if (!supabase) return;
    setCargando(true);
    setErrorMsg('');

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    setCargando(false);
    if (error) {
      setErrorMsg('Correo o contraseña incorrectos.');
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-900 via-emerald-700 to-teal-600 flex items-center justify-center p-4">
      <div className="bg-white/95 backdrop-blur-md w-full max-w-sm rounded-3xl shadow-2xl p-7 space-y-6 border border-white/20">
        <div className="text-center space-y-2">
          <div className="w-16 h-16 bg-gradient-to-tr from-emerald-600 to-teal-500 text-white rounded-2xl flex items-center justify-center mx-auto shadow-lg shadow-emerald-600/30">
            <Store size={30} />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            {nombreNegocio}
          </h1>
          <p className="text-xs font-medium text-slate-500">
            Panel móvil de ventas e inventario
          </p>
        </div>

        {errorMsg && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-xs font-semibold px-3.5 py-2.5 rounded-2xl text-center">
            {errorMsg}
          </div>
        )}

        <form onSubmit={iniciarSesion} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 ml-1">
              Correo electrónico
            </label>
            <div className="relative">
              <Mail size={18} className="absolute left-3.5 top-3.5 text-slate-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="usuario@correo.com"
                className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 transition"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 ml-1">
              Contraseña
            </label>
            <div className="relative">
              <Lock size={18} className="absolute left-3.5 top-3.5 text-slate-400" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 transition"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={cargando}
            className="w-full bg-gradient-to-r from-emerald-600 to-teal-600 text-white py-3.5 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/30 active:scale-[0.98] transition disabled:opacity-60"
          >
            <LogIn size={18} />
            {cargando ? 'Ingresando...' : 'Entrar al sistema'}
          </button>
        </form>
      </div>
    </div>
  );
}
