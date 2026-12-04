// Capa única de comunicación con el backend Spring Boot (API REST).
// La URL base se configura con NEXT_PUBLIC_API_URL (ver .env.local.example).

export const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api';

export interface Pizza {
  id: number;
  nombre: string;
  precio: number;
  desc: string;
  img: string;
  disponible: boolean;
}

export interface ItemCarrito {
  id: number;
  nombre: string;
  precio_nuevo: number;
  imagen: string;
  quantity: number;
}

export interface DatosCliente {
  nombre: string;
  apellidos: string;
  telefono: string;
  email: string;
  direccion: string;
}

export interface PedidoCreado {
  id: number;
  total: number;
  estado: string;
  items: { pizzaId: number; pizzaNombre: string; cantidad: number; precioUnitario: number; subtotal: number }[];
}

/** Error con el mensaje que envía el backend (formato ErrorResponse). */
export class ApiError extends Error {
  constructor(message: string, public status: number, public details: string[] = []) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    });
  } catch {
    throw new ApiError('No se pudo conectar con el servidor. Intenta nuevamente en unos minutos.', 0);
  }
  if (!res.ok) {
    let body: any = null;
    try {
      body = await res.json();
    } catch {
      /* respuesta sin JSON */
    }
    throw new ApiError(body?.message || `Error ${res.status}`, res.status, body?.details || []);
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

export const obtenerPizzas = (opts: { buscar?: string; soloDisponibles?: boolean } = {}) => {
  const params = new URLSearchParams();
  if (opts.buscar) params.set('buscar', opts.buscar);
  if (opts.soloDisponibles) params.set('soloDisponibles', 'true');
  const qs = params.toString();
  return request<Pizza[]>(`/pizzas${qs ? `?${qs}` : ''}`);
};

/** Envía el pedido; el servidor calcula precios y total, solo se mandan ids y cantidades. */
export const crearPedido = (cliente: DatosCliente, carrito: ItemCarrito[]) =>
  request<PedidoCreado>('/pedidos', {
    method: 'POST',
    body: JSON.stringify({
      cliente,
      items: carrito.map((i) => ({ pizzaId: i.id, cantidad: i.quantity })),
    }),
  });
