import { obtenerDatos } from "./api.js";
import {
  cargarCarrito, guardarCarrito, cargarCupon, guardarCupon,
  agregarProducto, cambiarCantidad, eliminarProducto, vaciarAlmacenamiento, calcularTotales,
} from "./cart.js";

const estado = {
  productos: [],
  cupones: [],
  carrito: cargarCarrito(),
  cupon: cargarCupon(),
  categoria: "todas",
  busqueda: "",
};

const elementos = {
  catalogo: document.getElementById("catalogo"),
  filtros: document.getElementById("filtros"),
  buscador: document.getElementById("buscador"),
  carrito: document.getElementById("carrito-items"),
  resumen: document.getElementById("resumen"),
  contador: document.getElementById("contador-carrito"),
  cargando: document.getElementById("cargando"),
  errorCarga: document.getElementById("error-carga"),
  formCupon: document.getElementById("form-cupon"),
  inputCupon: document.getElementById("input-cupon"),
  formCompra: document.getElementById("form-compra"),
  botonVaciar: document.getElementById("boton-vaciar"),
};

const formatearPrecio = (valor) =>
  valor.toLocaleString("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 });

const avisar = (texto, tipo = "ok") =>
  Toastify({
    text: texto,
    duration: 2200,
    gravity: "bottom",
    position: "left",
    style: { background: tipo === "ok" ? "#2f4a3a" : "#8c2f2f" },
  }).showToast();

function filtrarProductos() {
  const texto = estado.busqueda.trim().toLowerCase();
  return estado.productos
    .filter(({ categoria }) => estado.categoria === "todas" || categoria === estado.categoria)
    .filter(({ nombre, descripcion }) => !texto || `${nombre} ${descripcion}`.toLowerCase().includes(texto));
}

function renderizarFiltros() {
  const categorias = ["todas", ...new Set(estado.productos.map(({ categoria }) => categoria))];
  elementos.filtros.innerHTML = categorias
    .map((categoria) => `<button class="filtro ${categoria === estado.categoria ? "activo" : ""}" data-categoria="${categoria}">${categoria}</button>`)
    .join("");
}

function renderizarCatalogo() {
  const visibles = filtrarProductos();
  if (!visibles.length) {
    elementos.catalogo.innerHTML = `<p class="vacio">No encontramos productos con ese filtro. Probá con otra búsqueda o categoría.</p>`;
    return;
  }
  elementos.catalogo.innerHTML = visibles
    .map(({ id, nombre, categoria, precio, stock, descripcion }) => {
      const sinStock = stock === 0;
      return `
        <article class="producto">
          <img src="assets/img/${categoria}.svg" alt="${nombre}" width="120" height="120">
          <div class="producto-datos">
            <h3>${nombre}</h3>
            <p>${descripcion}</p>
            <p class="stock ${sinStock ? "agotado" : ""}">${sinStock ? "Sin stock" : `Quedan ${stock}`}</p>
          </div>
          <div class="producto-pie">
            <strong>${formatearPrecio(precio)}</strong>
            <button class="boton" data-agregar="${id}" ${sinStock ? "disabled" : ""}>Agregar</button>
          </div>
        </article>`;
    })
    .join("");
}

function renderizarCarrito() {
  const cantidadTotal = estado.carrito.reduce((acumulado, { cantidad }) => acumulado + cantidad, 0);
  elementos.contador.textContent = cantidadTotal;

  elementos.carrito.innerHTML = estado.carrito.length
    ? estado.carrito
        .map(({ id, nombre, precio, cantidad }) => `
          <li class="item">
            <div>
              <strong>${nombre}</strong>
              <span>${formatearPrecio(precio)} c/u</span>
            </div>
            <div class="cantidad">
              <button data-restar="${id}" aria-label="Restar uno">−</button>
              <span>${cantidad}</span>
              <button data-sumar="${id}" aria-label="Sumar uno">+</button>
              <button class="quitar" data-quitar="${id}" aria-label="Quitar ${nombre}">Quitar</button>
            </div>
          </li>`)
        .join("")
    : `<li class="vacio">Tu carrito está vacío. Elegí algo del catálogo para empezar.</li>`;

  const { subtotal, montoDescuento, total } = calcularTotales(estado.carrito, estado.cupon);
  elementos.resumen.innerHTML = `
    <div><span>Subtotal</span><span>${formatearPrecio(subtotal)}</span></div>
    ${estado.cupon ? `<div><span>Cupón ${estado.cupon.codigo} (−${estado.cupon.descuento}%)</span><span>−${formatearPrecio(montoDescuento)}</span></div>` : ""}
    <div class="total"><span>Total</span><span>${formatearPrecio(total)}</span></div>`;

  elementos.formCompra.querySelector("button[type=submit]").disabled = !estado.carrito.length;
  elementos.botonVaciar.disabled = !estado.carrito.length;
}

function actualizarCarrito(nuevoCarrito) {
  estado.carrito = nuevoCarrito;
  guardarCarrito(nuevoCarrito);
  renderizarCarrito();
}

function manejarAgregar(idProducto) {
  const producto = estado.productos.find(({ id }) => id === idProducto);
  const { carrito, agregado } = agregarProducto(estado.carrito, producto);
  if (!agregado) return avisar(`Ya tenés todo el stock de ${producto.nombre} en el carrito`, "error");
  actualizarCarrito(carrito);
  avisar(`${producto.nombre} agregado`);
}

function manejarCupon(evento) {
  evento.preventDefault();
  const codigo = elementos.inputCupon.value.trim().toUpperCase();
  const cuponEncontrado = estado.cupones.find((cupon) => cupon.codigo === codigo);
  if (!cuponEncontrado) return avisar("El cupón no existe o está mal escrito", "error");
  estado.cupon = cuponEncontrado;
  guardarCupon(cuponEncontrado);
  elementos.formCupon.reset();
  renderizarCarrito();
  avisar(`Cupón ${codigo} aplicado`);
}

async function confirmarCompra(evento) {
  evento.preventDefault();
  const { nombre, email } = Object.fromEntries(new FormData(elementos.formCompra));
  const { total } = calcularTotales(estado.carrito, estado.cupon);

  const { isConfirmed } = await Swal.fire({
    title: "¿Confirmar la compra?",
    text: `Total a pagar: ${formatearPrecio(total)}`,
    icon: "question",
    showCancelButton: true,
    confirmButtonText: "Confirmar",
    cancelButtonText: "Seguir revisando",
    confirmButtonColor: "#2f4a3a",
  });
  if (!isConfirmed) return;

  const detalle = estado.carrito.map(({ nombre: producto, cantidad }) => `${cantidad} × ${producto}`).join("<br>");
  const numeroPedido = `VD-${Date.now().toString().slice(-6)}`;

  vaciarAlmacenamiento();
  estado.cupon = null;
  actualizarCarrito([]);
  elementos.formCompra.reset();

  Swal.fire({
    title: "¡Compra confirmada!",
    html: `<p>Pedido <strong>${numeroPedido}</strong> a nombre de ${nombre}.</p><p>${detalle}</p><p>Total: <strong>${formatearPrecio(total)}</strong></p><p>Enviamos el comprobante a ${email}.</p>`,
    icon: "success",
    confirmButtonColor: "#2f4a3a",
  });
}

async function manejarVaciado() {
  const { isConfirmed } = await Swal.fire({
    title: "¿Vaciar el carrito?",
    text: "Se van a quitar todos los productos y el cupón.",
    icon: "warning",
    showCancelButton: true,
    confirmButtonText: "Vaciar",
    cancelButtonText: "Cancelar",
    confirmButtonColor: "#8c2f2f",
  });
  if (!isConfirmed) return;
  vaciarAlmacenamiento();
  estado.cupon = null;
  actualizarCarrito([]);
}

function registrarEventos() {
  elementos.filtros.addEventListener("click", ({ target }) => {
    if (!target.dataset.categoria) return;
    estado.categoria = target.dataset.categoria;
    renderizarFiltros();
    renderizarCatalogo();
  });

  elementos.buscador.addEventListener("input", ({ target }) => {
    estado.busqueda = target.value;
    renderizarCatalogo();
  });

  elementos.catalogo.addEventListener("click", ({ target }) => {
    if (target.dataset.agregar) manejarAgregar(Number(target.dataset.agregar));
  });

  elementos.carrito.addEventListener("click", ({ target }) => {
    const { sumar, restar, quitar } = target.dataset;
    if (sumar) actualizarCarrito(cambiarCantidad(estado.carrito, Number(sumar), 1));
    if (restar) actualizarCarrito(cambiarCantidad(estado.carrito, Number(restar), -1));
    if (quitar) actualizarCarrito(eliminarProducto(estado.carrito, Number(quitar)));
  });

  elementos.formCupon.addEventListener("submit", manejarCupon);
  elementos.formCompra.addEventListener("submit", confirmarCompra);
  elementos.botonVaciar.addEventListener("click", manejarVaciado);
}

async function iniciar() {
  try {
    const [productos, cupones] = await Promise.all([
      obtenerDatos("data/productos.json"),
      obtenerDatos("data/cupones.json"),
    ]);
    estado.productos = productos;
    estado.cupones = cupones;
    renderizarFiltros();
    renderizarCatalogo();
    renderizarCarrito();
    registrarEventos();
  } catch (error) {
    elementos.errorCarga.hidden = false;
    elementos.errorCarga.textContent = `No pudimos cargar el catálogo. Revisá tu conexión y recargá la página. (${error.message})`;
  } finally {
    elementos.cargando.hidden = true;
  }
}

iniciar();
