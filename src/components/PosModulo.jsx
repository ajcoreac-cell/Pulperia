import React, { useState } from 'react';
import {
  Search, Plus, Minus, Trash2, ShoppingCart,
  X, CheckCircle2, MessageCircle, Smartphone, Scale, UserPlus
} from 'lucide-react';
import { supabase } from '../lib/supabase';

const FRACCIONES = [
  { label: '1/4', valor: 0.25 },
  { label: '1/2', valor: 0.5 },
  { label: '3/4', valor: 0.75 },
  { label: '1', valor: 1 },
];

export default function PosModulo({
  productos,
  clientes,
  operadoras = [],
  paquetes = [],
  config,
  onRefresh,
}) {
  const moneda = config.moneda || 'C$';
  const [busqueda, setBusqueda] = useState('');
  const [carrito, setCarrito] = useState([]);

  // Modal para productos por monto (verduras)
  const [montoLibreModal, setMontoLibreModal] = useState(null);
  const [montoInput, setMontoInput] = useState('10');

  // Modal para productos por PESO (libra) o LITRO (decimales / fracciones)
  const [fraccionModal, setFraccionModal] = useState(null);
  const [cantidadFraccion, setCantidadFraccion] = useState('1');

  // Modal de recargas dentro del mismo PDV
  const [modalRecarga, setModalRecarga] = useState(false);
  const [opSeleccionadaId, setOpSeleccionadaId] = useState('');
  const [saldoLibreMonto, setSaldoLibreMonto] = useState('');
  const [saldoLibrePrecio, setSaldoLibrePrecio] = useState('');

  // Modal de cobro
  const [modalCobro, setModalCobro] = useState(false);
  const [tipoPago, setTipoPago] = useState('CONTADO'); // 'CONTADO' | 'FIADO'
  const [efectivoRecibido, setEfectivoRecibido] = useState('');
  const [clienteId, setClienteId] = useState('');
  const [fechaLimite, setFechaLimite] = useState('');
  const [procesando, setProcesando] = useState(false);

  // Alta rápida de cliente desde el modal de fiado
  const [mostrarNuevoCliente, setMostrarNuevoCliente] = useState(false);
  const [nuevoClienteNombre, setNuevoClienteNombre] = useState('');
  const [nuevoClienteTel, setNuevoClienteTel] = useState('');
  const [creandoCliente, setCreandoCliente] = useState(false);
  const [clientesLocales, setClientesLocales] = useState([]);

  // Resumen post-venta
  const [ultimaVenta, setUltimaVenta] = useState(null);

  const listaClientes = [
    ...clientes,
    ...clientesLocales.filter((loc) => !clientes.some((c) => c.id === loc.id)),
  ].sort((a, b) => a.nombre.localeCompare(b.nombre));

  const productosFiltrados = productos.filter((p) =>
    p.nombre.toLowerCase().includes(busqueda.toLowerCase())
  );

  const totalCarrito = carrito.reduce((acc, item) => acc + item.subtotal, 0);
  const vuelto =
    tipoPago === 'CONTADO' && Number(efectivoRecibido) >= totalCarrito
      ? Number(efectivoRecibido) - totalCarrito
      : 0;

  // Agregar producto normal al carrito
  function agregarProducto(prod) {
    if (prod.tipo_venta === 'MONTO') {
      setMontoLibreModal(prod);
      setMontoInput('10');
      return;
    }

    // Si es por PESO (libra) o LITRO, abrir selector decimal/fracción
    if (prod.tipo_venta === 'PESO' || prod.tipo_venta === 'LITRO') {
      setFraccionModal(prod);
      setCantidadFraccion('0.5');
      return;
    }

    setCarrito((prev) => {
      const existe = prev.find((i) => i.key === `p-${prod.id}`);
      if (existe) {
        const nuevaCant = existe.cantidad + 1;
        return prev.map((i) =>
          i.key === `p-${prod.id}`
            ? { ...i, cantidad: nuevaCant, subtotal: nuevaCant * i.precio }
            : i
        );
      }
      return [
        ...prev,
        {
          key: `p-${prod.id}`,
          producto_id: prod.id,
          paquete_recarga_id: null,
          operadora_id: null,
          costo_saldo: 0,
          descripcion: prod.nombre,
          tipo_venta: prod.tipo_venta,
          unidad_venta: prod.unidad_venta,
          stock_actual: Number(prod.stock_actual),
          cantidad: 1,
          precio: Number(prod.precio_venta),
          subtotal: Number(prod.precio_venta),
        },
      ];
    });
  }

  // Confirmar cantidad decimal (libra o litro)
  function confirmarFraccion(e) {
    e?.preventDefault();
    const cant = parseFloat(cantidadFraccion);
    if (!fraccionModal || !cant || cant <= 0) return;

    const precioUnit = Number(fraccionModal.precio_venta);
    const subtotal = +(cant * precioUnit).toFixed(2);
    const uni = fraccionModal.unidad_venta || (fraccionModal.tipo_venta === 'LITRO' ? 'litro' : 'libra');

    setCarrito((prev) => [
      ...prev,
      {
        key: `f-${fraccionModal.id}-${Date.now()}`,
        producto_id: fraccionModal.id,
        paquete_recarga_id: null,
        operadora_id: null,
        costo_saldo: 0,
        descripcion: `${fraccionModal.nombre} (${cant} ${uni})`,
        tipo_venta: fraccionModal.tipo_venta,
        unidad_venta: uni,
        stock_actual: Number(fraccionModal.stock_actual),
        cantidad: cant,
        precio: precioUnit,
        subtotal,
      },
    ]);
    setFraccionModal(null);
    setCantidadFraccion('1');
  }

  function confirmarMontoLibre() {
    const val = parseFloat(montoInput);
    if (!val || val <= 0) return;
    setCarrito((prev) => [
      ...prev,
      {
        key: `m-${montoLibreModal.id}-${Date.now()}`,
        producto_id: montoLibreModal.id,
        paquete_recarga_id: null,
        operadora_id: null,
        costo_saldo: 0,
        descripcion: `${montoLibreModal.nombre} (${moneda}${val})`,
        tipo_venta: 'MONTO',
        unidad_venta: 'monto',
        stock_actual: Number(montoLibreModal.stock_actual),
        cantidad: 1,
        precio: val,
        subtotal: val,
      },
    ]);
    setMontoLibreModal(null);
    setMontoInput('');
  }

  // Abrir modal de recargas
  function abrirModalRecarga() {
    setOpSeleccionadaId(operadoras[0]?.id || '');
    setSaldoLibreMonto('');
    setSaldoLibrePrecio('');
    setModalRecarga(true);
  }

  // Agregar paquete de recarga al carrito
  function agregarPaqueteAlCarrito(pq) {
    const op = operadoras.find((o) => o.id === pq.operadora_id);
    if (!op) return;

    const costoSaldo = Number(pq.costo_saldo);
    const yaEnCarrito = carrito
      .filter((i) => i.operadora_id === op.id)
      .reduce((acc, i) => acc + i.costo_saldo * i.cantidad, 0);

    if (yaEnCarrito + costoSaldo > Number(op.saldo_actual)) {
      alert(
        `Saldo insuficiente en ${op.nombre}. Disponible: ${moneda}${Number(
          op.saldo_actual
        ).toFixed(2)}`
      );
      return;
    }

    setCarrito((prev) => [
      ...prev,
      {
        key: `r-${pq.id}-${Date.now()}`,
        producto_id: null,
        paquete_recarga_id: pq.id,
        operadora_id: op.id,
        costo_saldo: costoSaldo,
        descripcion: `${op.nombre} - ${pq.nombre}`,
        tipo_venta: 'RECARGA',
        unidad_venta: 'recarga',
        stock_actual: 0,
        cantidad: 1,
        precio: Number(pq.precio_venta),
        subtotal: Number(pq.precio_venta),
      },
    ]);
    setModalRecarga(false);
  }

  // Agregar saldo libre al carrito
  function agregarSaldoLibreAlCarrito(e) {
    e.preventDefault();
    const op = operadoras.find((o) => o.id === opSeleccionadaId);
    const costoSaldo = Number(saldoLibreMonto);
    const precio = Number(saldoLibrePrecio || saldoLibreMonto);
    if (!op || !costoSaldo || costoSaldo <= 0) return;

    const yaEnCarrito = carrito
      .filter((i) => i.operadora_id === op.id)
      .reduce((acc, i) => acc + i.costo_saldo * i.cantidad, 0);

    if (yaEnCarrito + costoSaldo > Number(op.saldo_actual)) {
      alert(
        `Saldo insuficiente en ${op.nombre}. Disponible: ${moneda}${Number(
          op.saldo_actual
        ).toFixed(2)}`
      );
      return;
    }

    setCarrito((prev) => [
      ...prev,
      {
        key: `rl-${op.id}-${Date.now()}`,
        producto_id: null,
        paquete_recarga_id: null,
        operadora_id: op.id,
        costo_saldo: costoSaldo,
        descripcion: `Recarga libre ${op.nombre} (${moneda}${costoSaldo})`,
        tipo_venta: 'RECARGA',
        unidad_venta: 'recarga',
        stock_actual: 0,
        cantidad: 1,
        precio,
        subtotal: precio,
      },
    ]);
    setModalRecarga(false);
  }

  function cambiarCantidad(key, delta) {
    setCarrito((prev) =>
      prev
        .map((item) => {
          if (item.key !== key) return item;
          const nueva = Math.max(0, +(item.cantidad + delta).toFixed(3));
          if (nueva === 0) return null;
          return { ...item, cantidad: nueva, subtotal: +(nueva * item.precio).toFixed(2) };
        })
        .filter(Boolean)
    );
  }

  function eliminarItem(key) {
    setCarrito((prev) => prev.filter((i) => i.key !== key));
  }

  function abrirCobro() {
    setTipoPago('CONTADO');
    setEfectivoRecibido('');
    setClienteId(listaClientes[0]?.id || '');
    setFechaLimite('');
    setMostrarNuevoCliente(false);
    setModalCobro(true);
  }

  async function crearClienteRapido() {
    if (!supabase || !nuevoClienteNombre.trim()) return;
    setCreandoCliente(true);

    const { data, error } = await supabase
      .from('clientes')
      .insert([
        {
          nombre: nuevoClienteNombre.trim(),
          telefono: nuevoClienteTel.trim() || null,
          saldo_pendiente: 0,
        },
      ])
      .select()
      .single();

    setCreandoCliente(false);
    if (error) {
      alert('Error al crear cliente: ' + error.message);
      return;
    }

    setClientesLocales((prev) => [...prev, data]);
    setClienteId(data.id);
    setNuevoClienteNombre('');
    setNuevoClienteTel('');
    setMostrarNuevoCliente(false);
    onRefresh();
  }

  async function confirmarVenta(e) {
    e.preventDefault();
    if (!supabase || carrito.length === 0) return;

    if (tipoPago === 'FIADO' && !clienteId) {
      alert('Selecciona un cliente para registrar el fiado.');
      return;
    }

    if (tipoPago === 'CONTADO') {
      const recibido = Number(efectivoRecibido);
      if (!efectivoRecibido || Number.isNaN(recibido) || recibido < totalCarrito) {
        alert(`El efectivo recibido debe ser igual o mayor a ${moneda}${totalCarrito.toFixed(2)}.`);
        return;
      }
    }

    setProcesando(true);

    // 1. Insertar cabecera de venta
    const { data: venta, error: errVenta } = await supabase
      .from('ventas')
      .insert([
        {
          cliente_id: tipoPago === 'FIADO' ? clienteId : null,
          tipo_pago: tipoPago,
          total: totalCarrito,
          fecha_limite_pago: tipoPago === 'FIADO' && fechaLimite ? fechaLimite : null,
          estado: tipoPago === 'CONTADO' ? 'PAGADA' : 'PENDIENTE',
        },
      ])
      .select()
      .single();

    if (errVenta) {
      setProcesando(false);
      alert('Error al registrar la venta: ' + errVenta.message);
      return;
    }

    // 2. Insertar detalle de venta (productos + recargas)
    const detalles = carrito.map((item) => ({
      venta_id: venta.id,
      producto_id: item.producto_id,
      paquete_recarga_id: item.paquete_recarga_id,
      descripcion: item.descripcion,
      cantidad: item.cantidad,
      precio_unitario: item.precio,
      subtotal: item.subtotal,
    }));

    await supabase.from('ventas_detalle').insert(detalles);

    // 3. Descontar stock agrupado por producto
    const descuentoStock = {};
    for (const item of carrito) {
      if (item.producto_id && item.tipo_venta !== 'MONTO') {
        descuentoStock[item.producto_id] =
          (descuentoStock[item.producto_id] || 0) + item.cantidad;
      }
    }

    for (const [prodId, cantDescontar] of Object.entries(descuentoStock)) {
      const prod = productos.find((p) => p.id === prodId);
      if (prod) {
        const nuevoStock = Math.max(0, +(Number(prod.stock_actual) - cantDescontar).toFixed(3));
        await supabase
          .from('productos')
          .update({ stock_actual: nuevoStock })
          .eq('id', prodId);
      }
    }

    // 4. Descontar saldo de recargas por operadora
    const descuentoPorOp = {};
    for (const item of carrito) {
      if (item.tipo_venta === 'RECARGA' && item.operadora_id) {
        descuentoPorOp[item.operadora_id] =
          (descuentoPorOp[item.operadora_id] || 0) + item.costo_saldo * item.cantidad;
      }
    }

    for (const [opId, montoDesc] of Object.entries(descuentoPorOp)) {
      const op = operadoras.find((o) => o.id === opId);
      if (op) {
        const nuevoSaldo = Math.max(0, +(Number(op.saldo_actual) - montoDesc).toFixed(2));
        await supabase
          .from('recargas_operadoras')
          .update({ saldo_actual: nuevoSaldo, updated_at: new Date().toISOString() })
          .eq('id', opId);
      }
    }

    // 5. Si es FIADO, sumar al saldo_pendiente del cliente
    let clienteFiado = null;
    if (tipoPago === 'FIADO' && clienteId) {
      clienteFiado = listaClientes.find((c) => c.id === clienteId);
      if (clienteFiado) {
        const nuevoSaldo = +(Number(clienteFiado.saldo_pendiente) + totalCarrito).toFixed(2);
        await supabase
          .from('clientes')
          .update({
            saldo_pendiente: nuevoSaldo,
            fecha_pago_sugerida: fechaLimite || clienteFiado.fecha_pago_sugerida,
          })
          .eq('id', clienteId);
      }
    }

    setProcesando(false);
    setModalCobro(false);
    setUltimaVenta({
      total: totalCarrito,
      tipoPago,
      vuelto,
      cliente: clienteFiado,
      items: [...carrito],
    });
    setCarrito([]);
    onRefresh();
  }

  function enviarComprobanteWhatsApp() {
    if (!ultimaVenta?.cliente?.telefono) return;
    const tel = ultimaVenta.cliente.telefono.replace(/\D/g, '');
    const detalleTexto = ultimaVenta.items
      .map((i) => `- ${i.cantidad}x ${i.descripcion}: ${moneda}${i.subtotal.toFixed(2)}`)
      .join('\n');
    const msg = `Hola ${ultimaVenta.cliente.nombre}, comprobante de ${config.nombre_negocio}:\n${detalleTexto}\n\nTotal (${ultimaVenta.tipoPago}): ${moneda}${ultimaVenta.total.toFixed(2)}\n¡Gracias por su compra!`;
    window.open(`https://wa.me/${tel}?text=${encodeURIComponent(msg)}`, '_blank');
  }

  const paquetesDeOp = paquetes.filter((p) => p.operadora_id === opSeleccionadaId);

  return (
    <div className="space-y-3">
      {/* Buscador + botón de Recargas integrado */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search size={18} className="absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar producto (pan, aceite, tomate...)"
            className="w-full pl-10 pr-3 py-2.5 bg-white border border-slate-200 rounded-2xl text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
          />
        </div>
        <button
          onClick={abrirModalRecarga}
          className="px-3.5 py-2.5 bg-gradient-to-r from-rose-500 to-pink-500 text-white rounded-2xl text-xs font-bold flex items-center gap-1.5 shadow-sm active:scale-95 transition shrink-0"
        >
          <Smartphone size={15} />
          Recarga
        </button>
      </div>

      {/* Cuadrícula de productos */}
      <div className="grid grid-cols-2 gap-2.5">
        {productosFiltrados.map((prod) => (
          <button
            key={prod.id}
            onClick={() => agregarProducto(prod)}
            className="bg-white p-3.5 rounded-2xl border border-slate-200 text-left shadow-sm active:scale-95 transition flex flex-col justify-between"
          >
            <div>
              <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-orange-50 text-orange-700">
                {prod.tipo_venta === 'MONTO' ? 'Por monto' : prod.unidad_venta}
              </span>
              <p className="font-bold text-sm mt-1.5 line-clamp-2 text-slate-800">
                {prod.nombre}
              </p>
            </div>
            <div className="mt-2.5 flex items-center justify-between">
              <span className="font-extrabold text-orange-600 text-sm">
                {prod.tipo_venta === 'MONTO'
                  ? `${moneda} libre`
                  : `${moneda}${Number(prod.precio_venta).toFixed(2)}`}
              </span>
              <span
                className={`text-[11px] ${
                  Number(prod.stock_actual) <= Number(prod.stock_minimo)
                    ? 'text-red-600 font-bold'
                    : 'text-slate-400'
                }`}
              >
                Stk: {Number(prod.stock_actual)}
              </span>
            </div>
          </button>
        ))}
      </div>

      {productosFiltrados.length === 0 && (
        <div className="text-center py-10 text-slate-400 text-sm">
          No hay productos. Agrégalos en el menú <b>Inventario</b>.
        </div>
      )}

      {/* Barra de carrito flotante */}
      {carrito.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 shadow-2xl p-3 z-20">
          <div className="max-w-3xl mx-auto space-y-2">
            <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
              {carrito.map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between text-xs bg-slate-50 p-2 rounded-xl"
                >
                  <div className="min-w-0 flex-1 pr-2">
                    <p className="font-bold truncate text-slate-800">{item.descripcion}</p>
                    <p className="text-slate-500">
                      {moneda}{item.precio.toFixed(2)} c/u
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {item.tipo_venta === 'UNIDAD' && (
                      <>
                        <button
                          onClick={() => cambiarCantidad(item.key, -1)}
                          className="p-1 rounded-lg bg-white border text-slate-700"
                        >
                          <Minus size={12} />
                        </button>
                        <span className="font-bold w-6 text-center">{item.cantidad}</span>
                        <button
                          onClick={() => cambiarCantidad(item.key, 1)}
                          className="p-1 rounded-lg bg-white border text-slate-700"
                        >
                          <Plus size={12} />
                        </button>
                      </>
                    )}
                    <span className="font-extrabold w-14 text-right text-orange-600">
                      {moneda}{item.subtotal.toFixed(2)}
                    </span>
                    <button
                      onClick={() => eliminarItem(item.key)}
                      className="p-1 text-red-500"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2 border-t">
              <button
                onClick={() => setCarrito([])}
                className="text-xs text-red-600 font-bold px-2 py-2"
              >
                Vaciar
              </button>
              <button
                onClick={abrirCobro}
                className="bg-gradient-to-r from-orange-500 to-amber-500 text-white px-5 py-2.5 rounded-2xl font-bold text-sm shadow-md flex items-center gap-2 active:scale-95 transition"
              >
                <ShoppingCart size={17} />
                Cobrar {moneda}{totalCarrito.toFixed(2)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Fracciones / Decimales para Peso (libra) o Litro */}
      {fraccionModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={confirmarFraccion}
            className="bg-white w-full sm:max-w-xs rounded-t-3xl sm:rounded-3xl p-5 space-y-3.5 shadow-xl"
          >
            <div className="flex items-center justify-between pb-2 border-b">
              <h3 className="font-extrabold text-base flex items-center gap-2">
                <Scale size={18} className="text-orange-500" />
                {fraccionModal.nombre}
              </h3>
              <button
                type="button"
                onClick={() => setFraccionModal(null)}
                className="p-1 rounded-lg hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <p className="text-xs text-slate-500">
              Precio por {fraccionModal.unidad_venta}:{' '}
              <b>{moneda}{Number(fraccionModal.precio_venta).toFixed(2)}</b>
            </p>

            <div className="grid grid-cols-4 gap-2">
              {FRACCIONES.map((f) => {
                const activo = Number(cantidadFraccion) === f.valor;
                return (
                  <button
                    key={f.label}
                    type="button"
                    onClick={() => setCantidadFraccion(String(f.valor))}
                    className={`py-2.5 rounded-xl text-xs font-extrabold border transition ${
                      activo
                        ? 'bg-orange-500 text-white border-orange-500 shadow-sm'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-orange-50'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600">
                Cantidad exacta ({fraccionModal.unidad_venta})
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                inputMode="decimal"
                value={cantidadFraccion}
                onChange={(e) => setCantidadFraccion(e.target.value)}
                className="w-full mt-1 border border-slate-300 rounded-xl px-3 py-2.5 text-lg font-extrabold focus:outline-none focus:ring-2 focus:ring-orange-500"
                autoFocus
              />
            </div>

            <div className="bg-orange-50 border border-orange-100 rounded-xl p-2.5 flex items-center justify-between text-xs">
              <span className="text-orange-800 font-medium">Subtotal:</span>
              <span className="text-base font-extrabold text-orange-600">
                {moneda}
                {((parseFloat(cantidadFraccion) || 0) * Number(fraccionModal.precio_venta)).toFixed(2)}
              </span>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setFraccionModal(null)}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 text-white text-sm font-bold shadow"
              >
                Agregar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Agregar Recarga al Carrito */}
      {modalRecarga && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl max-h-[85vh] overflow-y-auto p-5 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b">
              <h2 className="font-extrabold text-base flex items-center gap-2">
                <Smartphone size={18} className="text-rose-500" />
                Agregar Recarga al Carrito
              </h2>
              <button
                onClick={() => setModalRecarga(false)}
                className="p-1 rounded-lg hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {operadoras.map((op) => {
                const activo = op.id === opSeleccionadaId;
                return (
                  <button
                    key={op.id}
                    type="button"
                    onClick={() => setOpSeleccionadaId(op.id)}
                    className={`p-2.5 rounded-2xl border text-left transition ${
                      activo
                        ? 'bg-rose-50 border-rose-400 text-rose-800'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    <p className="font-bold text-xs">{op.nombre}</p>
                    <p className="text-[11px]">
                      Disp: {moneda}{Number(op.saldo_actual).toFixed(2)}
                    </p>
                  </button>
                );
              })}
            </div>

            <form onSubmit={agregarSaldoLibreAlCarrito} className="bg-slate-50 p-3 rounded-2xl border border-slate-200 space-y-2">
              <p className="text-xs font-bold text-slate-700">Saldo libre</p>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  step="0.01"
                  required
                  value={saldoLibreMonto}
                  onChange={(e) => {
                    setSaldoLibreMonto(e.target.value);
                    setSaldoLibrePrecio(e.target.value);
                  }}
                  placeholder={`Saldo (${moneda})`}
                  className="border border-slate-200 rounded-xl px-3 py-2 text-sm bg-white"
                />
                <input
                  type="number"
                  step="0.01"
                  required
                  value={saldoLibrePrecio}
                  onChange={(e) => setSaldoLibrePrecio(e.target.value)}
                  placeholder={`Cobrar (${moneda})`}
                  className="border border-slate-200 rounded-xl px-3 py-2 text-sm bg-white"
                />
              </div>
              <button
                type="submit"
                className="w-full bg-slate-800 text-white py-2 rounded-xl text-xs font-bold"
              >
                + Sumar saldo libre al carrito
              </button>
            </form>

            <div className="space-y-1.5">
              <p className="text-xs font-bold text-slate-600">Paquetes disponibles</p>
              {paquetesDeOp.map((pq) => (
                <button
                  key={pq.id}
                  type="button"
                  onClick={() => agregarPaqueteAlCarrito(pq)}
                  className="w-full bg-white border border-slate-200 hover:border-rose-300 p-3 rounded-2xl flex items-center justify-between text-left active:scale-[0.98] transition"
                >
                  <div>
                    <p className="text-xs font-bold text-slate-800">{pq.nombre}</p>
                    <p className="text-[11px] text-slate-400">
                      Descuenta: {moneda}{Number(pq.costo_saldo).toFixed(2)}
                    </p>
                  </div>
                  <span className="font-extrabold text-sm text-rose-600">
                    {moneda}{Number(pq.precio_venta).toFixed(2)}
                  </span>
                </button>
              ))}
              {paquetesDeOp.length === 0 && (
                <p className="text-xs text-slate-400 text-center py-3">
                  No hay paquetes para esta operadora.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Monto libre (verduras) */}
      {montoLibreModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-5 w-full max-w-xs space-y-3 shadow-xl">
            <h3 className="font-extrabold text-base">{montoLibreModal.nombre}</h3>
            <p className="text-xs text-slate-500">
              Ingresa el monto en {moneda} que pide el cliente:
            </p>
            <input
              type="number"
              inputMode="decimal"
              value={montoInput}
              onChange={(e) => setMontoInput(e.target.value)}
              className="w-full border border-slate-300 rounded-xl px-3 py-2 text-lg font-bold focus:outline-none focus:ring-2 focus:ring-orange-500"
              autoFocus
            />
            <div className="flex gap-2">
              <button
                onClick={() => setMontoLibreModal(null)}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold"
              >
                Cancelar
              </button>
              <button
                onClick={confirmarMontoLibre}
                className="flex-1 py-2.5 rounded-xl bg-orange-500 text-white text-sm font-bold"
              >
                Agregar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Finalizar Cobro (Contado / Fiado) */}
      {modalCobro && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={confirmarVenta}
            className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-3"
          >
            <div className="flex items-center justify-between pb-2 border-b">
              <h2 className="font-extrabold text-base">Finalizar Venta</h2>
              <button type="button" onClick={() => setModalCobro(false)}>
                <X size={20} />
              </button>
            </div>

            <div className="text-center py-2.5 bg-orange-50 rounded-2xl border border-orange-100">
              <p className="text-xs text-orange-700 font-semibold">Total a cobrar</p>
              <p className="text-2xl font-extrabold text-orange-600">
                {moneda}{totalCarrito.toFixed(2)}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTipoPago('CONTADO')}
                className={`py-2.5 rounded-xl text-sm font-bold border transition ${
                  tipoPago === 'CONTADO'
                    ? 'bg-orange-500 text-white border-orange-500'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                Contado
              </button>
              <button
                type="button"
                onClick={() => setTipoPago('FIADO')}
                className={`py-2.5 rounded-xl text-sm font-bold border transition ${
                  tipoPago === 'FIADO'
                    ? 'bg-amber-500 text-white border-amber-500'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                Fiado / Crédito
              </button>
            </div>

            {tipoPago === 'CONTADO' ? (
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-600">
                  Efectivo recibido ({moneda}) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min={totalCarrito}
                  required
                  value={efectivoRecibido}
                  onChange={(e) => setEfectivoRecibido(e.target.value)}
                  placeholder={`Mínimo ${totalCarrito.toFixed(2)}`}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-base font-bold focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
                {efectivoRecibido !== '' && Number(efectivoRecibido) < totalCarrito && (
                  <p className="text-xs font-bold text-red-600 text-right">
                    Faltan {moneda}{(totalCarrito - Number(efectivoRecibido)).toFixed(2)}
                  </p>
                )}
                {Number(efectivoRecibido) >= totalCarrito && (
                  <p className="text-sm font-extrabold text-emerald-700 text-right">
                    Vuelto: {moneda}{vuelto.toFixed(2)}
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-2.5">
                <div>
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-600">Cliente *</label>
                    <button
                      type="button"
                      onClick={() => setMostrarNuevoCliente(!mostrarNuevoCliente)}
                      className="text-xs font-bold text-amber-600 flex items-center gap-1 hover:underline"
                    >
                      <UserPlus size={13} />
                      {mostrarNuevoCliente ? 'Cancelar' : 'Nuevo'}
                    </button>
                  </div>

                  {mostrarNuevoCliente ? (
                    <div className="mt-1.5 bg-amber-50 border border-amber-200 rounded-xl p-2.5 space-y-2">
                      <input
                        type="text"
                        value={nuevoClienteNombre}
                        onChange={(e) => setNuevoClienteNombre(e.target.value)}
                        placeholder="Nombre del cliente *"
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white"
                      />
                      <input
                        type="tel"
                        value={nuevoClienteTel}
                        onChange={(e) => setNuevoClienteTel(e.target.value)}
                        placeholder="WhatsApp (ej. 50588888888)"
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white"
                      />
                      <button
                        type="button"
                        onClick={crearClienteRapido}
                        disabled={creandoCliente || !nuevoClienteNombre.trim()}
                        className="w-full bg-amber-500 text-white py-2 rounded-lg text-xs font-bold disabled:opacity-50"
                      >
                        {creandoCliente ? 'Guardando...' : 'Guardar y seleccionar'}
                      </button>
                    </div>
                  ) : (
                    <select
                      required
                      value={clienteId}
                      onChange={(e) => setClienteId(e.target.value)}
                      className="w-full mt-1 border border-slate-200 rounded-xl px-3 py-2 text-sm bg-white"
                    >
                      <option value="">Selecciona un cliente...</option>
                      {listaClientes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nombre} (Debe: {moneda}{Number(c.saldo_pendiente).toFixed(2)})
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-600">
                    Fecha límite de pago (opcional)
                  </label>
                  <input
                    type="date"
                    value={fechaLimite}
                    onChange={(e) => setFechaLimite(e.target.value)}
                    className="w-full mt-1 border border-slate-200 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={
                procesando ||
                (tipoPago === 'CONTADO' && Number(efectivoRecibido) < totalCarrito)
              }
              className="w-full bg-gradient-to-r from-orange-500 to-amber-500 text-white py-3 rounded-2xl font-bold text-sm shadow active:scale-[0.98] transition disabled:opacity-50"
            >
              {procesando ? 'Registrando...' : 'Confirmar Venta'}
            </button>
          </form>
        </div>
      )}

      {/* Modal: Venta completada */}
      {ultimaVenta && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-5 w-full max-w-xs text-center space-y-3 shadow-xl">
            <CheckCircle2 size={44} className="text-emerald-600 mx-auto" />
            <h3 className="font-extrabold text-lg">¡Venta registrada!</h3>
            <p className="text-sm text-slate-600">
              Total: <b>{moneda}{ultimaVenta.total.toFixed(2)}</b> ({ultimaVenta.tipoPago})
            </p>
            {ultimaVenta.tipoPago === 'CONTADO' && ultimaVenta.vuelto > 0 && (
              <p className="text-sm font-extrabold text-emerald-700">
                Vuelto: {moneda}{ultimaVenta.vuelto.toFixed(2)}
              </p>
            )}
            <div className="space-y-2 pt-2">
              {ultimaVenta.cliente?.telefono && (
                <button
                  onClick={enviarComprobanteWhatsApp}
                  className="w-full bg-green-600 text-white py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2"
                >
                  <MessageCircle size={16} />
                  Enviar comprobante por WhatsApp
                </button>
              )}
              <button
                onClick={() => setUltimaVenta(null)}
                className="w-full bg-slate-100 text-slate-800 py-2.5 rounded-xl text-sm font-bold"
              >
                Listo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
