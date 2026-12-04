import { render, screen, fireEvent } from '@testing-library/react';
import MenuPage from '../app/menu/page';

// Mock de navegación para evitar errores si usas useRouter
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

// Respuesta simulada del backend (GET /api/pizzas)
const PIZZAS_API = [
  { id: 1, nombre: 'Pepperoni Suprema', precio: 8990, desc: 'Doble pepperoni con queso mozzarella.', img: 'x', disponible: true },
  { id: 2, nombre: 'Cuatro Quesos', precio: 9490, desc: 'Mozzarella, Gorgonzola, Parmesano y Provolone.', img: 'x', disponible: true },
  { id: 4, nombre: 'BBQ Chicken', precio: 9990, desc: 'Pollo a la parrilla, cebolla morada y salsa BBQ.', img: 'x', disponible: true },
];

describe('Pruebas unitarias para MenuPage', () => {
  beforeEach(() => {
    localStorage.clear();
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => PIZZAS_API,
    }) as unknown as typeof fetch;
  });

  test('1. Carga el menú desde la API y lo muestra', async () => {
    render(<MenuPage />);

    expect(await screen.findByText('Pepperoni Suprema')).toBeInTheDocument();
    expect(screen.getByText('Cuatro Quesos')).toBeInTheDocument();
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/pizzas'),
      expect.anything()
    );
  });

  test('2. Filtra correctamente las pizzas por ingrediente usando la búsqueda', async () => {
    render(<MenuPage />);
    await screen.findByText('Pepperoni Suprema');

    const inputBusqueda = screen.getByPlaceholderText(/Buscar por ingrediente/i);
    fireEvent.change(inputBusqueda, { target: { value: 'pollo' } });

    expect(screen.getByText('BBQ Chicken')).toBeInTheDocument();
    expect(screen.queryByText('Pepperoni Suprema')).not.toBeInTheDocument();
    expect(screen.queryByText('Cuatro Quesos')).not.toBeInTheDocument();
  });

  test('3. Muestra mensaje "sin resultados" si el ingrediente no existe', async () => {
    render(<MenuPage />);
    await screen.findByText('Pepperoni Suprema');

    const inputBusqueda = screen.getByPlaceholderText(/Buscar por ingrediente/i);
    fireEvent.change(inputBusqueda, { target: { value: 'piña verde' } });

    expect(screen.getByText(/No encontramos pizzas con el ingrediente/i)).toBeInTheDocument();
  });

  test('4. Guarda el producto en localStorage al hacer clic en "Agregar"', async () => {
    render(<MenuPage />);
    await screen.findByText('Pepperoni Suprema');

    const botonesAgregar = screen.getAllByRole('button', { name: /agregar/i });
    fireEvent.click(botonesAgregar[0]);

    const cart = JSON.parse(localStorage.getItem('cart') || '[]');
    expect(cart.length).toBe(1);
    expect(cart[0].nombre).toBe('Pepperoni Suprema');
    expect(cart[0].quantity).toBe(1);
  });

  test('5. Muestra un error si la API no responde', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('offline')) as unknown as typeof fetch;
    render(<MenuPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent(/No se pudo conectar/i);
  });
});
