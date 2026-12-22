const CLAVE_CARRITO = "verdea_carrito";
const CLAVE_CUPON = "verdea_cupon";

export function cargarCarrito() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_CARRITO)) || [];
  } catch {
    return [];
  }
}

export function guardarCarrito(carrito) {
  localStorage.setItem(CLAVE_CARRITO, JSON.stringify(carrito));
}

export function cargarCupon() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_CUPON)) || null;
  } catch {
    return null;
  }
}

export function guardarCupon(cupon) {
  localStorage.setItem(CLAVE_CUPON, JSON.stringify(cupon));
}

export function borrarCupon() {
  localStorage.removeItem(CLAVE_CUPON);
}

export function agregarProducto(carrito, producto) {
  const itemExistente = carrito.find((item) => item.id === producto.id);
  const cantidadActual = itemExistente ? itemExistente.cantidad : 0;
  if (cantidadActual >= producto.stock) return { carrito, agregado: false };

  const carritoActualizado = itemExistente
    ? carrito.map((item) => (item.id === producto.id ? { ...item, cantidad: item.cantidad + 1 } : item))
    : [...carrito, { ...producto, cantidad: 1 }];
  return { carrito: carritoActualizado, agregado: true };
}

export function cambiarCantidad(carrito, idProducto, variacion) {
  return carrito
    .map((item) => {
      if (item.id !== idProducto) return item;
      const nuevaCantidad = Math.min(item.cantidad + variacion, item.stock);
      return { ...item, cantidad: nuevaCantidad };
    })
    .filter((item) => item.cantidad > 0);
}

export function eliminarProducto(carrito, idProducto) {
  return carrito.filter((item) => item.id !== idProducto);
}

export function vaciarAlmacenamiento() {
  localStorage.clear();
}

export function calcularTotales(carrito, cupon) {
  const subtotal = carrito.reduce((acumulado, { precio, cantidad }) => acumulado + precio * cantidad, 0);
  const { descuento = 0 } = cupon || {};
  const montoDescuento = Math.round((subtotal * descuento) / 100);
  return { subtotal, montoDescuento, total: subtotal - montoDescuento };
}
