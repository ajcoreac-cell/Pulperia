import React, { useState, useEffect } from 'react';
import {
  Menu, X, ShoppingCart, Package, Smartphone,
  Truck, Users, Settings, RefreshCw, BarChart3,
  LogOut, ShieldCheck, ChevronRight, Sparkles
} from 'lucide-react';
import { supabase } from './lib/supabase';

import LoginModulo from './components/LoginModulo';
import PosModulo from './components/PosModulo';
import ReportesModulo from './components/ReportesModulo';
import InventarioModulo from './components/InventarioModulo';
import RecargasModulo from './components/RecargasModulo';
import ProveedoresModulo from './components/ProveedoresModulo';
import FiadosModulo from './components/FiadosModulo';
import ConfigModulo from './components/ConfigModulo';

const MENU_ITEMS = [
  {
    id: 'pos',
    label: 'Punto de Venta',
    icon: ShoppingCart,
    soloAdmin: false,
    colorActivo: 'from-orange-500 to-amber-500',
    badge: 'bg-orange-100 text-orange-600',
    fondoActivo: 'bg-orange-50 text-orange-700 ring-orange-200',
  },
  {
    id: 'reportes',
    label: 'Reportes / Dashboard',
    icon: BarChart3,
    soloAdmin: true,
    colorActivo: 'from-violet-600 to-indigo-600',
    badge: 'bg-violet-100 text-violet-600',
    fondoActivo: 'bg-violet-50 text-violet-700 ring-violet-200',
  },
  {
    id: 'inventario',
    label: 'Inventario',
    icon: Package,
    soloAdmin: false,
    colorActivo: 'from-blue-600 to-cyan-500',
    badge: 'bg-blue-100 text-blue-600',
    fondoActivo: 'bg-blue-50 text-blue-700 ring-blue-200',
  },
  {
    id: 'recargas',
    label: 'Recargas Claro / Tigo',
    icon: Smartphone,
    soloAdmin: false,
    colorActivo: 'from-rose-500 to-pink-500',
    badge: 'bg-rose-100 text-rose-600',
    fondoActivo: 'bg-rose-50 text-rose-700 ring-rose-200',
  },
  {
    id: 'proveedores',
    label: 'Proveedores y Agenda',
    icon: Truck,
    soloAdmin: false,
    colorActivo: 'from-emerald-500 to-teal-500',
    badge: 'bg-emerald-100 text-emerald-600',
    fondoActivo: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  },
  {
    id: 'fiados',
    label: 'Fiados y Abonos',
    icon: Users,
    soloAdmin: false,
    colorActivo: 'from-amber-500 to-orange-500',
    badge: 'bg-amber-100 text-amber-600',
    fondoActivo: 'bg-amber-50 text-amber-700 ring-amber-200',
  },
  {
    id: 'config',
    label: 'Configuración',
    icon: Settings,
    soloAdmin: true,
    colorActivo: 'from-slate-700 to-slate-900',
    badge: 'bg-slate-200 text-slate-700',
    fondoActivo: 'bg-slate-100 text-slate-800 ring-slate-300',
  },
];

export default function App() {
  const [session, setSession] = useState(null);
  const [verificandoSesion, setVerificandoSesion] = useState(true);
  const [perfil, setPerfil] = useState({ nombre: '', rol: 'COLABORADOR' });

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('pos');
  const [cargando, setCargando] = useState(false);

  const [config, setConfig] = useState({
    nombre_negocio: import.meta.env.VITE_BUSINESS_NAME || 'Mi Pulpería',
    moneda: 'C$',
    telefono: '',
    direccion: '',
    mensaje_ticket: '¡Gracias por su compra!',
  });

  const [productos, setProductos] = useState([]);
  const [operadoras, setOperadoras] = useState([]);
  const [paquetes, setPaquetes] = useState([]);
  const [proveedores, setProveedores] = useState([]);
  const [clientes, setClientes] = useState([]);

  const esAdmin = !supabase || perfil.rol === 'ADMIN';
  const menuVisible = MENU_ITEMS.filter((item) => !item.soloAdmin || esAdmin);
  const itemActual = menuVisible.find((m) => m.id === activeTab) || menuVisible[0];

  useEffect(() => {
    if (!supabase) {
      setVerificandoSesion(false);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setVerificandoSesion(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session) {
      cargarPerfil(session.user.id);
      cargarDatos();
    }
  }, [session]);

  async function cargarPerfil(userId) {
    if (!supabase) return;
    const { data } = await supabase
      .from('perfiles')
      .select('nombre, rol')
      .eq('id', userId)
      .maybeSingle();

    if (data) {
      setPerfil(data);
      if (data.rol !== 'ADMIN' && (activeTab === 'reportes' || activeTab === 'config')) {
        setActiveTab('pos');
      }
    } else {
      setPerfil({ nombre: '', rol: 'COLABORADOR' });
    }
  }

  async function cargarDatos() {
    if (!supabase) return;
    setCargando(true);
    try {
      const [cfgRes, prodRes, opRes, paqRes, provRes, cliRes] = await Promise.all([
        supabase.from('configuracion').select('*').limit(1).maybeSingle(),
        supabase.from('productos').select('*').eq('activo', true).order('nombre', { ascending: true }),
        supabase.from('recargas_operadoras').select('*').order('nombre', { ascending: true }),
        supabase.from('recargas_paquetes').select('*, recargas_operadoras(nombre)').eq('activo', true).order('precio_venta', { ascending: true }),
        supabase.from('proveedores').select('*').order('nombre', { ascending: true }),
        supabase.from('clientes').select('*').order('nombre', { ascending: true }),
      ]);

      if (cfgRes.data) setConfig(cfgRes.data);
      if (prodRes.data) setProductos(prodRes.data);
      if (opRes.data) setOperadoras(opRes.data);
      if (paqRes.data) setPaquetes(paqRes.data);
      if (provRes.data) setProveedores(provRes.data);
      if (cliRes.data) setClientes(cliRes.data);
    } finally {
      setCargando(false);
    }
  }

  async function cerrarSesion() {
    if (!supabase) return;
    await supabase.auth.signOut();
    setPerfil({ nombre: '', rol: 'COLABORADOR' });
    setActiveTab('pos');
    setDrawerOpen(false);
  }

  if (verificandoSesion) {
    return (
      <div className="min-h-screen bg-[#f4f6fb] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-11 h-11 border-4 border-indigo-600 border-t-orange-500 rounded-full animate-spin" />
          <p className="text-xs font-bold text-slate-500">Cargando sistema...</p>
        </div>
      </div>
    );
  }

  if (supabase && !session) {
    return <LoginModulo nombreNegocio={config.nombre_negocio} />;
  }

  const nombreUsuario = perfil.nombre || session?.user?.email || 'Usuario';
  const inicialUsuario = nombreUsuario.charAt(0).toUpperCase();

  return (
    <div className="min-h-screen bg-[#f4f6fb] text-slate-800 flex flex-col">
      {/* Header vibrante que cambia de color según la sección activa */}
      <header
        className={`sticky top-0 z-30 bg-gradient-to-r ${itemActual.colorActivo} text-white px-4 py-3.5 shadow-lg transition-all duration-300`}
      >
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setDrawerOpen(true)}
              className="p-2.5 rounded-2xl bg-white/20 hover:bg-white/30 active:scale-95 transition shrink-0 shadow-sm"
              aria-label="Abrir menú"
            >
              <Menu size={22} />
            </button>
            <div className="min-w-0">
              <h1 className="font-extrabold text-base leading-tight tracking-tight truncate">
                {config.nombre_negocio}
              </h1>
              <p className="text-[11px] font-semibold text-white/90 truncate flex items-center gap-1">
                <Sparkles size={11} />
                {itemActual.label}
              </p>
            </div>
          </div>

          <button
            onClick={cargarDatos}
            disabled={cargando}
            className="p-2.5 rounded-2xl bg-white/20 hover:bg-white/30 active:scale-95 transition shrink-0 shadow-sm"
            aria-label="Actualizar datos"
          >
            <RefreshCw size={18} className={cargando ? 'animate-spin' : ''} />
          </button>
        </div>
      </header>

      {/* Menú lateral deslizable (Drawer) con colores vivos por módulo */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm transition-opacity"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative w-80 max-w-[85%] bg-white h-full shadow-2xl flex flex-col">
            {/* Cabecera del Drawer */}
            <div className="p-5 bg-gradient-to-br from-indigo-700 via-violet-700 to-fuchsia-600 text-white">
              <div className="flex items-start justify-between">
                <div className="w-12 h-12 rounded-2xl bg-white/25 backdrop-blur flex items-center justify-center font-extrabold text-xl shadow-md">
                  {inicialUsuario}
                </div>
                <button
                  onClick={() => setDrawerOpen(false)}
                  className="p-2 rounded-xl bg-white/20 hover:bg-white/30 transition"
                >
                  <X size={20} />
                </button>
              </div>
              <div className="mt-3 space-y-1">
                <p className="font-extrabold text-base truncate">{config.nombre_negocio}</p>
                <p className="text-xs text-white/85 truncate">{nombreUsuario}</p>
                <span className="inline-flex items-center gap-1 mt-1 text-[10px] font-bold uppercase tracking-wider bg-black/25 px-2.5 py-1 rounded-full">
                  <ShieldCheck size={12} />
                  {esAdmin ? 'Administrador' : 'Colaborador'}
                </span>
              </div>
            </div>

            {/* Navegación con íconos multicolor */}
            <nav className="flex-1 p-3 space-y-1.5 overflow-y-auto">
              {menuVisible.map(({ id, label, icon: Icon, colorActivo, badge, fondoActivo }) => {
                const activo = activeTab === id;
                return (
                  <button
                    key={id}
                    onClick={() => {
                      setActiveTab(id);
                      setDrawerOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-2xl text-left font-bold text-sm transition active:scale-[0.98] ${
                      activo
                        ? `${fondoActivo} shadow-sm ring-1`
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <span
                        className={`p-2 rounded-xl transition shadow-sm ${
                          activo ? `bg-gradient-to-br ${colorActivo} text-white` : badge
                        }`}
                      >
                        <Icon size={18} />
                      </span>
                      {label}
                    </span>
                    {activo && <ChevronRight size={16} />}
                  </button>
                );
              })}
            </nav>

            {/* Footer del Drawer */}
            <div className="p-3 border-t border-slate-100 space-y-2 bg-slate-50">
              {session && (
                <button
                  onClick={cerrarSesion}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-2xl bg-red-50 border border-red-200 text-red-600 hover:bg-red-100 font-bold text-sm active:scale-[0.98] transition"
                >
                  <LogOut size={17} />
                  Cerrar sesión
                </button>
              )}
              <p className="text-center text-[10px] font-semibold text-slate-400">
                Sistema Pulpería • Base de datos independiente
              </p>
            </div>
          </aside>
        </div>
      )}

      {/* Contenido principal */}
      <main className="flex-1 p-3.5 pb-28 max-w-3xl w-full mx-auto">
        {!supabase && (
          <div className="mb-3 p-3.5 bg-amber-50 border border-amber-200 rounded-2xl text-xs font-semibold text-amber-800 shadow-sm">
            Faltan las variables <code>VITE_SUPABASE_URL</code> y{' '}
            <code>VITE_SUPABASE_ANON_KEY</code> en tu archivo <code>.env</code>.
          </div>
        )}

        {activeTab === 'pos' && (
          <PosModulo
          productos={productos}
          clientes={clientes}
          operadoras={operadoras}
          paquetes={paquetes}
          config={config}
          onRefresh={cargarDatos}
          />
        )}

        {activeTab === 'reportes' && esAdmin && (
          <ReportesModulo
            productos={productos}
            clientes={clientes}
            operadoras={operadoras}
            moneda={config.moneda}
          />
        )}

        {activeTab === 'inventario' && (
          <InventarioModulo
            productos={productos}
            proveedores={proveedores}
            moneda={config.moneda}
            onRefresh={cargarDatos}
          />
        )}

        {activeTab === 'recargas' && (
          <RecargasModulo
            operadoras={operadoras}
            paquetes={paquetes}
            moneda={config.moneda}
            onRefresh={cargarDatos}
          />
        )}

        {activeTab === 'proveedores' && (
          <ProveedoresModulo
            proveedores={proveedores}
            onRefresh={cargarDatos}
          />
        )}

        {activeTab === 'fiados' && (
          <FiadosModulo
            clientes={clientes}
            config={config}
            onRefresh={cargarDatos}
          />
        )}

        {activeTab === 'config' && esAdmin && (
          <ConfigModulo
            config={config}
            onRefresh={cargarDatos}
          />
        )}
      </main>
    </div>
  );
}
