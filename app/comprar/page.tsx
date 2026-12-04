'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { crearPedido, ApiError, DatosCliente, ItemCarrito } from '../../lib/api';

const FORM_VACIO: DatosCliente = { nombre: '', apellidos: '', telefono: '', email: '', direccion: '' };

export default function ComprarPage() {
  const [cart, setCart] = useState<ItemCarrito[]>([]);
  const [form, setForm] = useState<DatosCliente>(FORM_VACIO);
  const [enviando, setEnviando] = useState(false);
  const [errores, setErrores] = useState<string[]>([]);
  const router = useRouter();

  useEffect(() => {
    setCart(JSON.parse(localStorage.getItem('cart') || '[]'));
  }, []);

  // Total solo informativo: el valor definitivo lo calcula el servidor.
  const total = cart.reduce((sum, item) => sum + item.precio_nuevo * item.quantity, 0);

  const cambiar = (campo: keyof DatosCliente) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [campo]: e.target.value });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) {
      setErrores(['Tu carrito está vacío.']);
      return;
    }
    setEnviando(true);
    setErrores([]);
    try {
      const pedido = await crearPedido(form, cart);
      localStorage.removeItem('cart');
      window.dispatchEvent(new Event('cartUpdated'));
      alert(`¡Gracias por tu compra! Pedido N° ${pedido.id} por $${pedido.total}. Tu pizza ya se está preparando en el horno. 🍕🔥`);
      router.push('/');
    } catch (err) {
      const apiErr = err as ApiError;
      setErrores([apiErr.message, ...(apiErr.details || [])]);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="container my-5">
      <div className="row justify-content-center">
        <div className="col-md-8">
          <div className="card shadow-sm border-0 p-4">
            <h3 className="fw-bold mb-3">📍 Datos para la Entrega</h3>

            {errores.length > 0 && (
              <div className="alert alert-danger" role="alert">
                <strong>{errores[0]}</strong>
                {errores.length > 1 && (
                  <ul className="mb-0 mt-1">
                    {errores.slice(1).map((m, i) => (
                      <li key={i}>{m}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label">Nombre</label>
                  <input type="text" className="form-control" required value={form.nombre} onChange={cambiar('nombre')} />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Apellidos</label>
                  <input type="text" className="form-control" required value={form.apellidos} onChange={cambiar('apellidos')} />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Teléfono de contacto</label>
                  <input type="tel" className="form-control" required value={form.telefono} onChange={cambiar('telefono')} />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Correo electrónico</label>
                  <input type="email" className="form-control" required value={form.email} onChange={cambiar('email')} />
                </div>
                <div className="col-12">
                  <label className="form-label">Dirección (Calle y Número)</label>
                  <input type="text" className="form-control" required value={form.direccion} onChange={cambiar('direccion')} />
                </div>
              </div>

              <hr className="my-4" />

              <div className="d-flex justify-content-between align-items-center mb-3">
                <h4 className="fw-bold mb-0">Total del Pedido:</h4>
                <h3 className="text-danger fw-bold mb-0">${total}</h3>
              </div>

              <button type="submit" className="btn btn-success btn-lg w-100 fw-bold" disabled={enviando}>
                {enviando ? 'Enviando pedido...' : 'Confirmar y Pagar'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
