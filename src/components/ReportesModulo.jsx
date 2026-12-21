import React, { useState, useEffect } from 'react';
import {
  TrendingUp, Wallet, AlertTriangle, Users,
  ShoppingBag, Smartphone, ArrowDownLeft, RefreshCw
} from 'lucide-react';
import { supabase } from '../lib/supabase';

export default function ReportesModulo({
  productos,
  clientes,
  operadoras,
  moneda = 'C$',
}) {
  const [periodo, setPeriodo] = useState('HOY'); // 'HOY' | 'SEMANA' | 'MES'
  const [cargando, setCargando] = useState(false);

  const [ventas, setVentas] = useState([]);
  const [detalles, setDetalles] = useState([]);
  const [abonos, setAbonos] = useState([]);
  const [compras, setCompras] = useState([]);
  const [recargasCompras, setRecargasCompras] = useState([]);

  useEffect(() => {
    cargarReporte();
  }, [periodo]);

  function obtenerFechaInicio() {
    const ahora = new Date();
    const inicio = new Date(ahora);
    if (periodo === 'HOY') {
      inicio.setHours(0, 0, 0, 0);
    } else if (periodo === 'SEMANA') {
      inicio.setDate(ahora.getDate() - 6);
      inicio.setHours(0, 0, 0, 0);
    } else {
      inicio.setDate(1);
      inicio.setHours(0, 0, 0, 0);
    }
    return inicio.toISOString();
  }

  async function cargarReporte() {
    if (!supabase) return;
    setCargando(true);
    const desde = obtenerFechaInicio();

    const [vRes, aRes, cRes, rcRes] = await Promise.all([
      supabase.from('ventas').select('id, tipo_pago, total, fecha').gte('fecha', desde),
      supabase.from('abonos_clientes').select('monto, fecha').gte('fecha', desde),
      supabase.from('compras').select('total, fecha').gte('fecha', desde),
      supabase.from('recargas_compras').select('monto_pagado, saldo_acreditado, fecha').gte('fecha', desde),
    ]);

    const ventasData = vRes.data || [];
    setVentas(ventasData);
    setAbonos(aRes.data || []);
    setCompras(cRes.data || []);
    setRecargasCompras(rcRes.data || []);

    if (ventasData.length > 0) {
      const ids = ventasData.map((v) => v.id);
      const { data: detData } = await supabase
        .from('ventas_detalle')
        .select('descripcion, cantidad, subtotal')
        .in('venta_id', ids);
      setDetalles(detData || []);
    } else {
      setDetalles([]);
    }

    setCargando(false);
  }

  // Cálculos principales
  const ventasContado = ventas
    .filter((v) => v.tipo_pago === 'CONTADO')
    .reduce((acc, v) => acc + Number(v.total), 0);

  const ventasFiado = ventas
    .filter((v) => v.tipo_pago === 'FIADO')
    .reduce((acc, v) => acc + Number(v.total), 0);

  const totalVentas = ventasContado + ventasFiado;
  const totalAbonos = abonos.reduce((acc, a) => acc + Number(a.monto), 0);
  const totalComprasProd = compras.reduce((acc, c) => acc + Number(c.total), 0);
  const totalComprasSaldo = recargasCompras.reduce(
    (acc, r) => acc + Number(r.monto_pagado),
    0
  );
  const totalEgresos = totalComprasProd + totalComprasSaldo;
  const cajaNeta = ventasContado + totalAbonos - totalEgresos;

  // Alertas globales (independientes del período)
  const stockBajoCount = productos.filter(
    (p) => Number(p.stock_actual) <= Number(p.stock_minimo)
  ).length;
  const totalPorCobrar = clientes.reduce(
    (acc, c) => acc + Number(c.saldo_pendiente || 0),
    0
  );

  // Top 5 productos / recargas más vendidos
  const mapaProductos = {};
  for (const d of detalles) {
    const key = d.descripcion;
    if (!mapaProductos[key]) {
      mapaProductos[key] = { nombre: key, cantidad: 0, total: 0 };
    }
    mapaProductos[key].cantidad += Number(d.cantidad);
    mapaProductos[key].total += Number(d.subtotal);
  }
  const topProductos = Object.values(mapaProductos)
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);

  return (
    <div className="space-y-3">
      {/* Selector de período */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-1.5 flex-1">
          {[
            { id: 'HOY', label: 'Hoy' },
            { id: 'SEMANA', label: '7 días' },
            { id: 'MES', label: 'Este mes' },
          ].map((p) => (
            <button
              key={p.id}
              onClick={() => setPeriodo(p.id)}
              className={`flex-1 py-2 rounded-xl text-xs font-bold border transition ${
                periodo === p.id
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <button
          onClick={cargarReporte}
          className="p-2 bg-white border border-slate-200 rounded-xl text-slate-600"
          aria-label="Recargar reporte"
        >
          <RefreshCw size={16} className={cargando ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* Tarjeta destacada: Flujo neto en caja */}
      <div className="bg-emerald-700 text-white p-4 rounded-2xl shadow-md space-y-1">
        <div className="flex items-center justify-between">
          <span className="text-xs text-emerald-100 font-medium">
            Flujo neto en caja (efectivo)
          </span>
          <Wallet size={18} className="text-emerald-200" />
        </div>
        <p className="text-2xl font-bold">
          {moneda}{cajaNeta.toFixed(2)}
        </p>
        <p className="text-[11px] text-emerald-100">
          Contado + Abonos − Compras (mercadería y saldo)
        </p>
      </div>

      {/* Grid de KPIs */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm">
          <p className="text-[11px] text-slate-500 flex items-center gap-1">
            <TrendingUp size={13} className="text-emerald-600" /> Ventas totales
          </p>
          <p className="text-lg font-bold text-slate-800 mt-0.5">
            {moneda}{totalVentas.toFixed(2)}
          </p>
          <p className="text-[10px] text-slate-400">
            {ventas.length} {ventas.length === 1 ? 'venta' : 'ventas'}
          </p>
        </div>

        <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm">
          <p className="text-[11px] text-slate-500 flex items-center gap-1">
            <ArrowDownLeft size={13} className="text-blue-600" /> Abonos recibidos
          </p>
          <p className="text-lg font-bold text-blue-700 mt-0.5">
            {moneda}{totalAbonos.toFixed(2)}
          </p>
          <p className="text-[10px] text-slate-400">
            Fiado del período: {moneda}{ventasFiado.toFixed(2)}
          </p>
        </div>

        <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm">
          <p className="text-[11px] text-slate-500 flex items-center gap-1">
            <ShoppingBag size={13} className="text-amber-600" /> Compras
          </p>
          <p className="text-lg font-bold text-slate-800 mt-0.5">
            {moneda}{totalEgresos.toFixed(2)}
          </p>
          <p className="text-[10px] text-slate-400">
            Prod: {moneda}{totalComprasProd.toFixed(0)} • Saldo: {moneda}{totalComprasSaldo.toFixed(0)}
          </p>
        </div>

        <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm">
          <p className="text-[11px] text-slate-500 flex items-center gap-1">
            <Smartphone size={13} className="text-emerald-600" /> Saldo recargas
          </p>
          <div className="mt-1 space-y-0.5 text-xs font-semibold text-slate-700">
            {operadoras.map((op) => (
              <div key={op.id} className="flex justify-between">
                <span>{op.nombre}:</span>
                <span className="text-emerald-700">
                  {moneda}{Number(op.saldo_actual).toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Alertas actuales */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="bg-red-50 border border-red-200 p-3 rounded-xl flex items-center gap-2">
          <AlertTriangle size={18} className="text-red-600 shrink-0" />
          <div>
            <p className="text-xs font-bold text-red-800">{stockBajoCount} productos</p>
            <p className="text-[10px] text-red-600">En stock mínimo</p>
          </div>
        </div>

        <div className="bg-amber-50 border border-amber-200 p-3 rounded-xl flex items-center gap-2">
          <Users size={18} className="text-amber-600 shrink-0" />
          <div>
            <p className="text-xs font-bold text-amber-900">
              {moneda}{totalPorCobrar.toFixed(2)}
            </p>
            <p className="text-[10px] text-amber-700">Fiados por cobrar</p>
          </div>
        </div>
      </div>

      {/* Top 5 más vendidos */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm space-y-2.5">
        <h3 className="font-bold text-sm text-slate-800">Más vendidos del período</h3>
        {topProductos.length === 0 ? (
          <p className="text-xs text-slate-400 py-3 text-center">
            Aún no hay ventas en este período.
          </p>
        ) : (
          <div className="space-y-2">
            {topProductos.map((item, idx) => (
              <div
                key={item.nombre}
                className="flex items-center justify-between text-xs border-b last:border-0 pb-2 last:pb-0"
              >
                <div className="flex items-center gap-2 min-w-0 pr-2">
                  <span className="w-5 h-5 rounded-full bg-emerald-50 text-emerald-700 font-bold flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{item.nombre}</p>
                    <p className="text-[10px] text-slate-400">
                      Cant: {Number(item.cantidad.toFixed(2))}
                    </p>
                  </div>
                </div>
                <span className="font-bold text-emerald-700 shrink-0">
                  {moneda}{item.total.toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
