/**
 * Configuración de Firebase para sincronización en la nube
 * 
 * INSTRUCCIONES PARA CONFIGURAR:
 * 1. Ve a https://console.firebase.google.com/
 * 2. Crea un nuevo proyecto (o usa uno existente)
 * 3. Registra una aplicación web
 * 4. Copia la configuración de Firebase
 * 5. Reemplaza los valores abajo con los tuyos
 * 6. Habilita Realtime Database en Firebase Console
 * 7. Configura las reglas de seguridad como se indica al final
 */

const firebaseConfig = {
  apiKey: "TU_API_KEY_AQUI",
  authDomain: "TU_PROYECTO.firebaseapp.com",
  databaseURL: "https://TU_PROYECTO-default-rtdb.firebaseio.com",
  projectId: "TU_PROYECTO_ID",
  storageBucket: "TU_PROYECTO.appspot.com",
  messagingSenderId: "TU_MESSAGING_SENDER_ID",
  appId: "TU_APP_ID"
};

// Inicializar Firebase
firebase.initializeApp(firebaseConfig);

// Referencia a la base de datos en tiempo real
const database = firebase.database();

// Claves para la base de datos
const DB_PRODUCTOS = 'productos';
const DB_VENTAS = 'ventas';

/**
 * Guarda productos en Firebase
 * @param {Array} productos - Array de productos
 */
function guardarProductosFirebase(productos) {
  return database.ref(DB_PRODUCTOS).set(productos);
}

/**
 * Guarda ventas en Firebase
 * @param {Array} ventas - Array de ventas
 */
function guardarVentasFirebase(ventas) {
  return database.ref(DB_VENTAS).set(ventas);
}

/**
 * Escucha cambios en los productos en tiempo real
 * @param {Function} callback - Función que recibe los productos actualizados
 */
function escucharProductos(callback) {
  database.ref(DB_PRODUCTOS).on('value', (snapshot) => {
    const productos = snapshot.val() || [];
    callback(productos);
  });
}

/**
 * Escucha cambios en las ventas en tiempo real
 * @param {Function} callback - Función que recibe las ventas actualizadas
 */
function escucharVentas(callback) {
  database.ref(DB_VENTAS).on('value', (snapshot) => {
    const ventas = snapshot.val() || [];
    callback(ventas);
  });
}

/**
 * Detiene los listeners de Firebase
 */
function detenerListeners() {
  database.ref(DB_PRODUCTOS).off();
  database.ref(DB_VENTAS).off();
}

/**
 * Actualiza un producto específico en Firebase
 * @param {string} id - ID del producto
 * @param {Object} actualizaciones - Campos a actualizar
 */
function actualizarProductoFirebase(id, actualizaciones) {
  const actualizacionesDb = {};
  actualizacionesDb[`${DB_PRODUCTOS}/${id}`] = actualizaciones;
  return database.ref().update(actualizacionesDb);
}

/**
 * Elimina un producto de Firebase
 * @param {string} id - ID del producto a eliminar
 */
function eliminarProductoFirebase(id) {
  return database.ref(`${DB_PRODUCTOS}/${id}`).remove();
}

/**
 * Agrega una nueva venta a Firebase
 * @param {Object} venta - Objeto de venta a agregar
 */
function agregarVentaFirebase(venta) {
  const nuevaVentaRef = database.ref(DB_VENTAS).push();
  return nuevaVentaRef.set({
    ...venta,
    id: nuevaVentaRef.key
  });
}

// Exportar funciones para usar en pag.js
window.FirebaseDB = {
  guardarProductos: guardarProductosFirebase,
  guardarVentas: guardarVentasFirebase,
  escucharProductos: escucharProductos,
  escucharVentas: escucharVentas,
  detenerListeners: detenerListeners,
  actualizarProducto: actualizarProductoFirebase,
  eliminarProducto: eliminarProductoFirebase,
  agregarVenta: agregarVentaFirebase
};

console.log('Firebase configurado correctamente');

/*
 * REGLAS DE SEGURIDAD PARA FIREBASE REALTIME DATABASE:
 * 
 * Ve a Firebase Console > Realtime Database > Rules y pega esto:
 * 
 * {
 *   "rules": {
 *     ".read": "auth === null",
 *     ".write": "auth === null"
 *   }
 * }
 * 
 * NOTA: Estas reglas permiten lectura y escritura sin autenticación.
 * Para mayor seguridad, deberías implementar Firebase Authentication.
 */