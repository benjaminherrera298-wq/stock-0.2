/**
 * AlfaControl — Sistema de Stock de Alfajores
 * script.js — Lógica principal
 *
 * Módulos:
 *  1. Estado global y persistencia (LocalStorage)
 *  2. Navegación entre secciones
 *  3. Gestión de productos (CRUD)
 *  4. Registro y validación de ventas
 *  5. Dashboard y gráficos (Chart.js via CDN)
 *  6. Historial de ventas
 *  7. Modo oscuro
 *  8. Notificaciones Toast
 *  9. Modales de confirmación y edición
 */

// ================================================================
// 1. ESTADO GLOBAL Y PERSISTENCIA (Firebase)
// ================================================================

/** Claves de LocalStorage (solo para tema) */
const LS_THEME = 'alfa_theme';

/** Umbral de stock bajo (unidades) */
const STOCK_BAJO = 5;

/** Estado en memoria */
let state = {
  productos: [],  // [{ id, nombre, precio, stock }]
  ventas:    [],  // [{ id, compradorNombre, productoId, productoNombre, cantidad, precioUnit, total, fecha }]
};

/** Bandera para saber si Firebase está disponible */
let firebaseDisponible = false;

/** Carga datos desde Firebase al iniciar */
function cargarDatos() {
  // Verificar si Firebase está configurado
  if (typeof firebase !== 'undefined' && window.FirebaseDB) {
    firebaseDisponible = true;
    console.log('Firebase disponible - sincronización en la nube activada');
  } else {
    console.warn('Firebase no disponible - usando modo local');
  }
}

/** Guarda productos en Firebase o LocalStorage */
function guardarProductos() {
  if (firebaseDisponible) {
    try {
      window.FirebaseDB.guardarProductos(state.productos);
    } catch (e) {
      console.error('Error guardando en Firebase:', e);
    }
  } else {
    localStorage.setItem('alfa_productos', JSON.stringify(state.productos));
  }
}

/** Guarda ventas en Firebase o LocalStorage */
function guardarVentas() {
  if (firebaseDisponible) {
    try {
      window.FirebaseDB.guardarVentas(state.ventas);
    } catch (e) {
      console.error('Error guardando en Firebase:', e);
    }
  } else {
    localStorage.setItem('alfa_ventas', JSON.stringify(state.ventas));
  }
}

/** Carga datos iniciales desde Firebase o LocalStorage */
function cargarDatosIniciales() {
  return new Promise((resolve) => {
    if (firebaseDisponible) {
      // Esperar un momento para recibir datos de Firebase
      setTimeout(() => {
        // Intentar cargar desde localStorage si no hay datos
        if (state.productos.length === 0) {
          const p = localStorage.getItem('alfa_productos');
          if (p) state.productos = JSON.parse(p);
        }
        if (state.ventas.length === 0) {
          const v = localStorage.getItem('alfa_ventas');
          if (v) state.ventas = JSON.parse(v);
        }
        resolve();
      }, 500);
    } else {
      // Cargar desde LocalStorage
      try {
        const p = localStorage.getItem('alfa_productos');
        const v = localStorage.getItem('alfa_ventas');
        state.productos = p ? JSON.parse(p) : [];
        state.ventas = v ? JSON.parse(v) : [];
      } catch (e) {
        console.error('Error cargando LocalStorage:', e);
        state = { productos: [], ventas: [] };
      }
      resolve();
    }
  });
}

/** Establece listeners para sincronización en tiempo real */
function iniciarSincronizacion() {
  if (!firebaseDisponible) return;
  
  try {
    // Escuchar cambios en productos
    window.FirebaseDB.escucharProductos((productos) => {
      state.productos = productos || [];
      // Refrescar UI si hay secciones activas
      const seccionActiva = document.querySelector('.section.active');
      if (seccionActiva) {
        const nombre = seccionActiva.id.replace('section-', '');
        if (nombre === 'stock') renderizarTablaProductos();
        if (nombre === 'ventas') actualizarSeccionVentas();
        if (nombre === 'dashboard') actualizarDashboard();
      }
    });

    // Escuchar cambios en ventas
    window.FirebaseDB.escucharVentas((ventas) => {
      state.ventas = ventas || [];
      // Refrescar UI si hay secciones activas
      const seccionActiva = document.querySelector('.section.active');
      if (seccionActiva) {
        const nombre = seccionActiva.id.replace('section-', '');
        if (nombre === 'dashboard') actualizarDashboard();
        if (nombre === 'historial') renderizarHistorial();
      }
    });
  } catch (e) {
    console.error('Error iniciando sincronización:', e);
  }
}

/** Genera un ID único simple */
function generarId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

// ================================================================
// 2. NAVEGACIÓN ENTRE SECCIONES
// ================================================================

/** Muestra la sección indicada y actualiza tabs */
function mostrarSeccion(nombre) {
  // Ocultar todas las secciones
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  // Mostrar la sección objetivo
  const seccion = document.getElementById('section-' + nombre);
  if (seccion) seccion.classList.add('active');

  // Actualizar tabs del navbar
  document.querySelectorAll('.nav-tab').forEach(t => {
    t.classList.toggle('active', t.dataset.section === nombre);
  });
  // Actualizar tabs mobile
  document.querySelectorAll('.mob-tab').forEach(t => {
    t.classList.toggle('active', t.dataset.section === nombre);
  });

  // Refrescar la sección que se muestra
  if (nombre === 'dashboard')  actualizarDashboard();
  if (nombre === 'stock')      renderizarTablaProductos();
  if (nombre === 'ventas')     actualizarSeccionVentas();
  if (nombre === 'historial')  renderizarHistorial();
}

/** Inicializa los listeners de navegación */
function initNavegacion() {
  document.querySelectorAll('.nav-tab, .mob-tab').forEach(btn => {
    btn.addEventListener('click', () => mostrarSeccion(btn.dataset.section));
  });
}

// ================================================================
// 3. GESTIÓN DE PRODUCTOS (CRUD)
// ================================================================

/** Agrega un nuevo producto */
function agregarProducto(nombre, precio, stock) {
  const nuevo = {
    id:     generarId(),
    nombre: nombre.trim(),
    precio: parseFloat(precio),
    stock:  parseInt(stock),
  };
  state.productos.unshift(nuevo);
  guardarProductos();
  return nuevo;
}

/** Elimina un producto por ID */
function eliminarProducto(id) {
  state.productos = state.productos.filter(p => p.id !== id);
  guardarProductos();
}

/** Actualiza un producto existente */
function actualizarProducto(id, nombre, precio, stock) {
  const prod = state.productos.find(p => p.id === id);
  if (!prod) return;
  prod.nombre = nombre.trim();
  prod.precio = parseFloat(precio);
  prod.stock  = parseInt(stock);
  guardarProductos();
}

/** Renderiza la tabla de productos con búsqueda y filtros */
function renderizarTablaProductos() {
  const busqueda = document.getElementById('searchStock').value.toLowerCase();
  const filtro   = document.querySelector('.chip.active')?.dataset?.filter || 'all';

  let prods = state.productos.filter(p => {
    // Filtro de búsqueda
    if (!p.nombre.toLowerCase().includes(busqueda)) return false;
    // Filtro de estado
    if (filtro === 'ok')    return p.stock > STOCK_BAJO;
    if (filtro === 'low')   return p.stock > 0 && p.stock <= STOCK_BAJO;
    if (filtro === 'empty') return p.stock === 0;
    return true;
  });

  const tbody     = document.getElementById('tbodyProductos');
  const empty     = document.getElementById('productosEmpty');
  const tableWrap = document.getElementById('productosTableWrap');

  tbody.innerHTML = '';

  if (prods.length === 0) {
    empty.classList.remove('hidden');
    tableWrap.classList.add('hidden');
    return;
  }
  empty.classList.add('hidden');
  tableWrap.classList.remove('hidden');

  prods.forEach(p => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><span class="prod-name">${escaparHTML(p.nombre)}</span></td>
      <td><span class="precio">$${p.precio.toFixed(2)}</span></td>
      <td><strong>${p.stock}</strong></td>
      <td>${badgeEstado(p.stock)}</td>
      <td>
        <div class="acciones">
          <button class="btn-table edit" title="Editar" data-id="${p.id}">
            <i class="fa-solid fa-pen"></i>
          </button>
          <button class="btn-table del" title="Eliminar" data-id="${p.id}">
            <i class="fa-solid fa-trash"></i>
          </button>
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  });

  // Listeners de editar / eliminar
  tbody.querySelectorAll('.btn-table.edit').forEach(btn => {
    btn.addEventListener('click', () => abrirModalEditar(btn.dataset.id));
  });
  tbody.querySelectorAll('.btn-table.del').forEach(btn => {
    btn.addEventListener('click', () => confirmarEliminarProducto(btn.dataset.id));
  });
}

/** Genera el badge de estado según la cantidad */
function badgeEstado(stock) {
  if (stock === 0)         return `<span class="badge badge-vacio"><i class="fa-solid fa-circle-xmark"></i> Sin Stock</span>`;
  if (stock <= STOCK_BAJO) return `<span class="badge badge-bajo"><i class="fa-solid fa-triangle-exclamation"></i> Stock Bajo</span>`;
  return `<span class="badge badge-ok"><i class="fa-solid fa-circle-check"></i> OK</span>`;
}

/** Inicializa el formulario de agregar producto */
function initFormProducto() {
  document.getElementById('btnAgregarProd').addEventListener('click', () => {
    const nombre = document.getElementById('prodNombre').value;
    const precio = document.getElementById('prodPrecio').value;
    const stock  = document.getElementById('prodStock').value;

    // Validaciones
    if (!nombre.trim())               return showToast('Ingresá el nombre del producto', 'warning');
    if (isNaN(precio) || precio < 0)  return showToast('El precio debe ser un número válido', 'warning');
    if (isNaN(stock)  || stock < 0)   return showToast('La cantidad debe ser un número válido', 'warning');
    if (state.productos.some(p => p.nombre.toLowerCase() === nombre.trim().toLowerCase()))
      return showToast('Ya existe un producto con ese nombre', 'error');

    agregarProducto(nombre, precio, stock);
    // Limpiar form
    document.getElementById('prodNombre').value = '';
    document.getElementById('prodPrecio').value = '';
    document.getElementById('prodStock').value  = '';
    renderizarTablaProductos();
    showToast('✅ Producto agregado exitosamente', 'success');
  });

  // Buscador
  document.getElementById('searchStock').addEventListener('input', renderizarTablaProductos);

  // Filtros (chips)
  document.querySelectorAll('.chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      renderizarTablaProductos();
    });
  });
}

// ── MODAL EDITAR ─────────────────────────────────────────────────

let editandoId = null;

function abrirModalEditar(id) {
  const prod = state.productos.find(p => p.id === id);
  if (!prod) return;
  editandoId = id;
  document.getElementById('editNombre').value = prod.nombre;
  document.getElementById('editPrecio').value = prod.precio;
  document.getElementById('editStock').value  = prod.stock;
  document.getElementById('editModal').classList.remove('hidden');
}

function cerrarModalEditar() {
  editandoId = null;
  document.getElementById('editModal').classList.add('hidden');
}

function initModalEditar() {
  document.getElementById('editCancel').addEventListener('click', cerrarModalEditar);
  document.getElementById('editModal').addEventListener('click', e => {
    if (e.target === document.getElementById('editModal')) cerrarModalEditar();
  });

  document.getElementById('editSave').addEventListener('click', () => {
    if (!editandoId) return;
    const nombre = document.getElementById('editNombre').value;
    const precio = document.getElementById('editPrecio').value;
    const stock  = document.getElementById('editStock').value;

    if (!nombre.trim())               return showToast('Ingresá el nombre', 'warning');
    if (isNaN(precio) || precio < 0)  return showToast('Precio inválido', 'warning');
    if (isNaN(stock)  || stock < 0)   return showToast('Stock inválido', 'warning');

    // Verificar nombre duplicado (ignorando el mismo producto)
    const dup = state.productos.find(p => p.id !== editandoId && p.nombre.toLowerCase() === nombre.trim().toLowerCase());
    if (dup) return showToast('Ya existe un producto con ese nombre', 'error');

    actualizarProducto(editandoId, nombre, precio, stock);
    cerrarModalEditar();
    renderizarTablaProductos();
    actualizarSeccionVentas();
    showToast('Producto actualizado', 'success');
  });
}

// ── MODAL CONFIRMAR ELIMINAR ─────────────────────────────────────

let confirmarCallback = null;

function mostrarConfirm(titulo, mensaje, callback) {
  document.getElementById('confirmTitle').textContent = titulo;
  document.getElementById('confirmMsg').textContent   = mensaje;
  confirmarCallback = callback;
  document.getElementById('confirmModal').classList.remove('hidden');
}

function confirmarEliminarProducto(id) {
  const prod = state.productos.find(p => p.id === id);
  if (!prod) return;
  mostrarConfirm(
    '¿Eliminar producto?',
    `Vas a eliminar "${prod.nombre}". Esta acción no se puede deshacer.`,
    () => {
      eliminarProducto(id);
      renderizarTablaProductos();
      actualizarSeccionVentas();
      showToast('Producto eliminado', 'info');
    }
  );
}

function initModalConfirm() {
  document.getElementById('confirmCancel').addEventListener('click', () => {
    document.getElementById('confirmModal').classList.add('hidden');
    confirmarCallback = null;
  });
  document.getElementById('confirmOk').addEventListener('click', () => {
    if (confirmarCallback) confirmarCallback();
    document.getElementById('confirmModal').classList.add('hidden');
    confirmarCallback = null;
  });
  document.getElementById('confirmModal').addEventListener('click', e => {
    if (e.target === document.getElementById('confirmModal')) {
      document.getElementById('confirmModal').classList.add('hidden');
      confirmarCallback = null;
    }
  });
}

// ================================================================
// 4. REGISTRO Y VALIDACIÓN DE VENTAS
// ================================================================

/** Llena el select de productos en el formulario de ventas */
function actualizarSelectProductos() {
  const select = document.getElementById('ventaProducto');
  const selected = select.value;
  select.innerHTML = '<option value="">— Seleccioná un producto —</option>';
  state.productos
    .filter(p => p.stock > 0)
    .forEach(p => {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = `${p.nombre} (stock: ${p.stock}) — $${p.precio.toFixed(2)}`;
      select.appendChild(opt);
    });
  // Restaurar selección si sigue disponible
  if (selected) select.value = selected;
  actualizarPreviewVenta();
}

/** Muestra el stock disponible y actualiza el preview */
function actualizarPreviewVenta() {
  const prodId = document.getElementById('ventaProducto').value;
  const cant   = parseInt(document.getElementById('ventaCantidad').value) || 0;
  const hint   = document.getElementById('stockDisponible');

  if (!prodId) {
    hint.textContent = '';
    document.getElementById('prevProducto').textContent = '—';
    document.getElementById('prevCantidad').textContent = '—';
    document.getElementById('prevTotal').textContent    = '$0.00';
    return;
  }

  const prod = state.productos.find(p => p.id === prodId);
  if (!prod) return;

  hint.textContent = `Disponible: ${prod.stock} unidades`;
  hint.style.color = prod.stock <= STOCK_BAJO ? 'var(--amarillo)' : 'var(--text-3)';

  document.getElementById('prevProducto').textContent = prod.nombre;
  document.getElementById('prevCantidad').textContent = cant;
  document.getElementById('prevTotal').textContent    = '$' + (prod.precio * cant).toFixed(2);
}

/** Renderiza la vista rápida de stock en la sección ventas */
function renderizarStockQuick() {
  const lista = document.getElementById('stockQuickList');
  lista.innerHTML = '';

  if (state.productos.length === 0) {
    lista.innerHTML = '<p class="empty-state" style="padding:20px;">No hay productos cargados</p>';
    return;
  }

  state.productos.forEach(p => {
    const div = document.createElement('div');
    const clase = p.stock === 0 ? 'vacio' : p.stock <= STOCK_BAJO ? 'bajo' : 'ok';
    div.className = `stock-item ${clase}`;
    div.innerHTML = `
      <span class="stock-item-name">${escaparHTML(p.nombre)}</span>
      <span class="stock-item-qty">${p.stock}</span>
    `;
    lista.appendChild(div);
  });
}

/** Actualiza todo lo de la sección ventas */
function actualizarSeccionVentas() {
  actualizarSelectProductos();
  renderizarStockQuick();
}

/** Registra una venta */
function registrarVenta(compradorNombre, productoId, cantidad) {
  const prod = state.productos.find(p => p.id === productoId);
  if (!prod) return null;

  const venta = {
    id:              generarId(),
    compradorNombre: compradorNombre.trim(),
    productoId:      productoId,
    productoNombre:  prod.nombre,
    cantidad:        cantidad,
    precioUnit:      prod.precio,
    total:           prod.precio * cantidad,
    fecha:           new Date().toISOString(),
  };

  // Descontar stock
  prod.stock -= cantidad;

  state.ventas.unshift(venta);
  guardarVentas();
  guardarProductos();
  return venta;
}

/** Inicializa el formulario de ventas */
function initFormVentas() {
  const selectProd = document.getElementById('ventaProducto');
  const inputCant  = document.getElementById('ventaCantidad');

  selectProd.addEventListener('change', actualizarPreviewVenta);
  inputCant.addEventListener('input',  actualizarPreviewVenta);

  // Botones +/-
  document.getElementById('qtyPlus').addEventListener('click', () => {
    inputCant.value = parseInt(inputCant.value || 0) + 1;
    actualizarPreviewVenta();
  });
  document.getElementById('qtyMinus').addEventListener('click', () => {
    const v = parseInt(inputCant.value || 0);
    if (v > 1) { inputCant.value = v - 1; actualizarPreviewVenta(); }
  });

  document.getElementById('btnRegistrarVenta').addEventListener('click', () => {
    const comprador = document.getElementById('ventaComprador').value;
    const prodId    = document.getElementById('ventaProducto').value;
    const cantidad  = parseInt(document.getElementById('ventaCantidad').value);

    // Validaciones
    if (!comprador.trim()) return showToast('Ingresá el nombre del comprador', 'warning');
    if (!prodId)           return showToast('Seleccioná un producto', 'warning');
    if (!cantidad || cantidad < 1) return showToast('La cantidad debe ser al menos 1', 'warning');

    const prod = state.productos.find(p => p.id === prodId);
    if (!prod) return showToast('Producto no encontrado', 'error');
    if (cantidad > prod.stock) {
      return showToast(`Solo hay ${prod.stock} unidades disponibles de "${prod.nombre}"`, 'error');
    }

    const venta = registrarVenta(comprador, prodId, cantidad);
    if (!venta) return showToast('Error al registrar la venta', 'error');

    // Limpiar form
    document.getElementById('ventaComprador').value = '';
    document.getElementById('ventaProducto').value  = '';
    document.getElementById('ventaCantidad').value  = 1;
    actualizarSeccionVentas();
    actualizarPreviewVenta();

    showToast(`✅ Venta registrada — $${venta.total.toFixed(2)}`, 'success');

    // Advertencia si quedó poco stock
    if (prod.stock <= STOCK_BAJO) {
      setTimeout(() => showToast(`⚠️ Stock bajo: "${prod.nombre}" tiene ${prod.stock} unidades`, 'warning'), 600);
    }
  });
}

// ================================================================
// 5. DASHBOARD Y GRÁFICOS
// ================================================================

/** Referencias a las instancias de los gráficos (para destruir y recrear) */
let chartVentasInst = null;
let chartStockInst  = null;

/** Carga Chart.js dinámicamente si no está disponible */
function cargarChartJS() {
  return new Promise((resolve, reject) => {
    if (window.Chart) return resolve();
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.min.js';
    script.onload  = resolve;
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

/** Actualiza todas las métricas del dashboard */
async function actualizarDashboard() {
  // ── KPIs ──────────────────────────────────────────────────────
  const totalUnidades = state.ventas.reduce((acc, v) => acc + v.cantidad, 0);
  const totalDinero   = state.ventas.reduce((acc, v) => acc + v.total, 0);
  const stockTotal    = state.productos.reduce((acc, p) => acc + p.stock, 0);

  // Producto más vendido
  const ventasPorProd = {};
  state.ventas.forEach(v => {
    ventasPorProd[v.productoNombre] = (ventasPorProd[v.productoNombre] || 0) + v.cantidad;
  });
  const topProd = Object.entries(ventasPorProd).sort((a, b) => b[1] - a[1])[0];

  document.getElementById('kpiUnidades').textContent = totalUnidades;
  document.getElementById('kpiDinero').textContent   = '$' + totalDinero.toFixed(2);
  document.getElementById('kpiStock').textContent    = stockTotal;
  document.getElementById('kpiTop').textContent      = topProd ? topProd[0] : '—';

  // ── ALERTAS ───────────────────────────────────────────────────
  renderizarAlertas();

  // ── GRÁFICOS ──────────────────────────────────────────────────
  try {
    await cargarChartJS();
    renderizarGraficos(ventasPorProd);
  } catch (e) {
    console.warn('No se pudo cargar Chart.js:', e);
  }
}

/** Renderiza las alertas de stock bajo en el dashboard */
function renderizarAlertas() {
  const lista = document.getElementById('alertasList');
  const prods = state.productos.filter(p => p.stock <= STOCK_BAJO);

  if (prods.length === 0) {
    lista.innerHTML = '<p class="empty-state">✅ Todo el stock está en buen nivel</p>';
    return;
  }

  lista.innerHTML = '';
  prods.forEach(p => {
    const div = document.createElement('div');
    const clase = p.stock === 0 ? 'alerta-sin-stock' : 'alerta-bajo';
    const icono = p.stock === 0 ? 'fa-circle-xmark' : 'fa-triangle-exclamation';
    const txt   = p.stock === 0 ? 'SIN STOCK' : `Solo ${p.stock} unidades`;
    div.className = `alerta-item ${clase}`;
    div.innerHTML = `<i class="fa-solid ${icono}"></i> <strong>${escaparHTML(p.nombre)}</strong> — ${txt}`;
    lista.appendChild(div);
  });
}

/** Renderiza o actualiza los gráficos */
function renderizarGraficos(ventasPorProd) {
  const isDark = document.documentElement.dataset.theme === 'dark';
  const textColor = isDark ? '#C8A07A' : '#7A5C3A';
  const gridColor = isDark ? 'rgba(200,135,58,0.1)' : 'rgba(92,51,23,0.08)';

  // ── GRÁFICO VENTAS (barras) ────────────────────────────────────
  const ctxV = document.getElementById('chartVentas').getContext('2d');
  const emptyV = document.getElementById('chartVentasEmpty');

  const labelsV = Object.keys(ventasPorProd);
  const dataV   = Object.values(ventasPorProd);

  if (labelsV.length === 0) {
    document.getElementById('chartVentas').classList.add('hidden');
    emptyV.classList.remove('hidden');
  } else {
    document.getElementById('chartVentas').classList.remove('hidden');
    emptyV.classList.add('hidden');

    if (chartVentasInst) chartVentasInst.destroy();
    chartVentasInst = new Chart(ctxV, {
      type: 'bar',
      data: {
        labels: labelsV,
        datasets: [{
          label: 'Unidades vendidas',
          data: dataV,
          backgroundColor: labelsV.map((_, i) => {
            const colores = ['#C8873A','#2E9E6B','#3A7DC8','#D4A017','#9C6320','#4EC99A'];
            return colores[i % colores.length] + 'CC';
          }),
          borderColor: labelsV.map((_, i) => {
            const colores = ['#C8873A','#2E9E6B','#3A7DC8','#D4A017','#9C6320','#4EC99A'];
            return colores[i % colores.length];
          }),
          borderWidth: 2,
          borderRadius: 6,
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: isDark ? '#2A1A0A' : '#FFF',
            titleColor: textColor,
            bodyColor:  textColor,
            borderColor: '#C8873A',
            borderWidth: 1,
          }
        },
        scales: {
          x: {
            ticks: { color: textColor, font: { family: 'DM Sans', size: 11 }, maxRotation: 30 },
            grid: { color: gridColor },
          },
          y: {
            ticks: { color: textColor, font: { family: 'DM Sans', size: 11 }, stepSize: 1 },
            grid: { color: gridColor },
            beginAtZero: true,
          }
        }
      }
    });
  }

  // ── GRÁFICO STOCK (dona) ──────────────────────────────────────
  const ctxS = document.getElementById('chartStock').getContext('2d');
  const emptyS = document.getElementById('chartStockEmpty');

  const prodsConStock = state.productos.filter(p => p.stock > 0);

  if (prodsConStock.length === 0) {
    document.getElementById('chartStock').classList.add('hidden');
    emptyS.classList.remove('hidden');
  } else {
    document.getElementById('chartStock').classList.remove('hidden');
    emptyS.classList.add('hidden');

    if (chartStockInst) chartStockInst.destroy();
    const coloresDona = ['#C8873A','#2E9E6B','#3A7DC8','#D4A017','#9C6320','#D94040','#4EC99A','#6AAEED'];
    chartStockInst = new Chart(ctxS, {
      type: 'doughnut',
      data: {
        labels: prodsConStock.map(p => p.nombre),
        datasets: [{
          data: prodsConStock.map(p => p.stock),
          backgroundColor: prodsConStock.map((_, i) => coloresDona[i % coloresDona.length] + 'CC'),
          borderColor:     prodsConStock.map((_, i) => coloresDona[i % coloresDona.length]),
          borderWidth: 2,
          hoverOffset: 6,
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: { color: textColor, font: { family: 'DM Sans', size: 11 }, padding: 12, boxWidth: 12 }
          },
          tooltip: {
            backgroundColor: isDark ? '#2A1A0A' : '#FFF',
            titleColor: textColor,
            bodyColor:  textColor,
            borderColor: '#C8873A',
            borderWidth: 1,
          }
        },
        cutout: '60%',
      }
    });
  }
}

// ================================================================
// 6. HISTORIAL DE VENTAS
// ================================================================

/** Renderiza el historial con búsqueda */
function renderizarHistorial(busqueda = '') {
  const busq = (busqueda || document.getElementById('searchHistorial').value).toLowerCase();

  let ventas = state.ventas.filter(v =>
    v.compradorNombre.toLowerCase().includes(busq) ||
    v.productoNombre.toLowerCase().includes(busq)
  );

  const tbody     = document.getElementById('tbodyHistorial');
  const empty     = document.getElementById('historialEmpty');
  const tableWrap = document.getElementById('historialTableWrap');

  // Métricas financieras
  const totalRec   = state.ventas.reduce((a, v) => a + v.total, 0);
  const numVentas  = state.ventas.length;
  const ticketProm = numVentas > 0 ? totalRec / numVentas : 0;

  document.getElementById('finTotal').textContent    = '$' + totalRec.toFixed(2);
  document.getElementById('finNumVentas').textContent = numVentas;
  document.getElementById('finTicket').textContent   = '$' + ticketProm.toFixed(2);

  tbody.innerHTML = '';

  if (ventas.length === 0) {
    empty.classList.remove('hidden');
    tableWrap.classList.add('hidden');
    return;
  }
  empty.classList.add('hidden');
  tableWrap.classList.remove('hidden');

  ventas.forEach(v => {
    const tr = document.createElement('tr');
    const fecha = new Date(v.fecha);
    const fechaStr = fecha.toLocaleDateString('es-AR', { day:'2-digit', month:'2-digit', year:'numeric' })
                   + ' ' + fecha.toLocaleTimeString('es-AR', { hour:'2-digit', minute:'2-digit' });
    tr.innerHTML = `
      <td style="white-space:nowrap;color:var(--text-2);font-size:.82rem;">${fechaStr}</td>
      <td><strong>${escaparHTML(v.compradorNombre)}</strong></td>
      <td>${escaparHTML(v.productoNombre)}</td>
      <td style="text-align:center;font-weight:700;">${v.cantidad}</td>
      <td><span class="precio">$${v.precioUnit.toFixed(2)}</span></td>
      <td><span class="precio" style="font-size:.95rem;">$${v.total.toFixed(2)}</span></td>
    `;
    tbody.appendChild(tr);
  });
}

/** Limpia el historial de ventas */
function limpiarHistorial() {
  mostrarConfirm(
    '¿Limpiar historial?',
    'Se eliminarán todas las ventas del historial. El stock no se verá afectado.',
    () => {
      state.ventas = [];
      guardarVentas();
      renderizarHistorial();
      showToast('Historial limpiado', 'info');
    }
  );
}

function initHistorial() {
  document.getElementById('searchHistorial').addEventListener('input', () => renderizarHistorial());
  document.getElementById('btnLimpiarHistorial').addEventListener('click', limpiarHistorial);
}

// ================================================================
// 7. MODO OSCURO
// ================================================================

function initModoOscuro() {
  const btn  = document.getElementById('themeToggle');
  const html = document.documentElement;

  // Cargar tema guardado
  const temaGuardado = localStorage.getItem(LS_THEME);
  if (temaGuardado) {
    html.dataset.theme = temaGuardado;
    actualizarIconTema(temaGuardado);
  }

  btn.addEventListener('click', () => {
    const esOscuro = html.dataset.theme === 'dark';
    const nuevoTema = esOscuro ? 'light' : 'dark';
    html.dataset.theme = nuevoTema;
    localStorage.setItem(LS_THEME, nuevoTema);
    actualizarIconTema(nuevoTema);
    // Redibujar gráficos si el dashboard está activo
    const dashActive = document.getElementById('section-dashboard').classList.contains('active');
    if (dashActive) actualizarDashboard();
  });
}

function actualizarIconTema(tema) {
  const icon = document.querySelector('#themeToggle i');
  icon.className = tema === 'dark' ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
}

// ================================================================
// 8. NOTIFICACIONES TOAST
// ================================================================

/**
 * Muestra una notificación toast
 * @param {string} mensaje - Texto a mostrar
 * @param {'success'|'error'|'warning'|'info'} tipo
 */
function showToast(mensaje, tipo = 'info') {
  const iconos = {
    success: 'fa-circle-check',
    error:   'fa-circle-xmark',
    warning: 'fa-triangle-exclamation',
    info:    'fa-circle-info',
  };
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = `toast toast-${tipo}`;
  toast.innerHTML = `<i class="fa-solid ${iconos[tipo]}"></i> ${mensaje}`;

  // Click para cerrar
  toast.addEventListener('click', () => cerrarToast(toast));

  container.appendChild(toast);

  // Auto-cerrar después de 3.5s
  setTimeout(() => cerrarToast(toast), 3500);
}

function cerrarToast(toast) {
  if (toast.classList.contains('removing')) return;
  toast.classList.add('removing');
  setTimeout(() => toast.remove(), 300);
}

// ================================================================
// 9. UTILIDADES
// ================================================================

/** Escapa HTML para evitar XSS */
function escaparHTML(str) {
  const div = document.createElement('div');
  div.appendChild(document.createTextNode(str));
  return div.innerHTML;
}

// ================================================================
// 10. AUTENTICACIÓN / LOGIN
// ================================================================

const CONTRASENA = '3812005';
const LS_SESION = 'alfa_sesion';

/** Verifica si la sesión está activa */
function verificarSesion() {
  return localStorage.getItem(LS_SESION) === 'activa';
}

/** Inicia sesión si la contraseña es correcta */
function iniciarSesion() {
  const input = document.getElementById('loginPassword');
  const password = input.value.trim();
  const errorMsg = document.getElementById('loginError');

  if (password === CONTRASENA) {
    localStorage.setItem(LS_SESION, 'activa');
    document.getElementById('loginOverlay').classList.add('hidden');
    initApp();
  } else {
    errorMsg.classList.remove('hidden');
    input.value = '';
    input.focus();
  }
}

/** Cierra sesión */
function cerrarSesion() {
  localStorage.removeItem(LS_SESION);
  location.reload();
}

/** Inicializa la aplicación completa */
function initApp() {
  // Cargar datos guardados
  cargarDatos();

  // Inicializar sincronización con Firebase
  iniciarSincronizacion();

  // Cargar datos iniciales (Firebase o LocalStorage)
  cargarDatosIniciales().then(() => {
    // Inicializar módulos
    initNavegacion();
    initFormProducto();
    initModalEditar();
    initModalConfirm();
    initFormVentas();
    initHistorial();
    initModoOscuro();

    // Mostrar sección inicial (dashboard)
    mostrarSeccion('dashboard');

    console.log('🍪 BhControl iniciado correctamente');
    if (firebaseDisponible) {
      console.log('📡 Sincronización en la nube activada');
    }
  });
}

// ================================================================
// INICIALIZACIÓN PRINCIPAL
// ================================================================

document.addEventListener('DOMContentLoaded', () => {
  // Verificar si ya hay sesión activa
  if (verificarSesion()) {
    document.getElementById('loginOverlay').classList.add('hidden');
    initApp();
  } else {
    // Mostrar pantalla de login
    const loginOverlay = document.getElementById('loginOverlay');
    const loginInput = document.getElementById('loginPassword');
    const btnLogin = document.getElementById('btnLogin');

    // Click en botón de ingresar
    btnLogin.addEventListener('click', iniciarSesion);

    // Enter en el input de contraseña
    loginInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') iniciarSesion();
    });

    // Focus automático en el input
    setTimeout(() => loginInput.focus(), 300);
  }
});
