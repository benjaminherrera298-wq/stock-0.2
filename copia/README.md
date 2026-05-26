# BhControl - Sistema de Stock de Alfajores

Sistema de gestión de stock y ventas de alfajores con sincronización en la nube.

## Características

- ✅ **Sincronización en tiempo real** entre dispositivos
- ✅ **Login con contraseña** (3812005)
- ✅ Gestión de productos (CRUD)
- ✅ Registro de ventas
- ✅ Dashboard con gráficos
- ✅ Historial de ventas
- ✅ Modo oscuro
- ✅ Responsive (móvil y desktop)

## Configuración de Firebase (Para sincronización en la nube)

Para que los datos se sincronicen entre dispositivos, necesitas configurar Firebase:

### Paso 1: Crear proyecto en Firebase

1. Ve a [Firebase Console](https://console.firebase.google.com/)
2. Inicia sesión con tu cuenta de Google
3. Haz clic en "Agregar proyecto" o "Create a project"
4. Sigue los pasos (puedes usar el plan gratuito "Spark")

### Paso 2: Registrar aplicación web

1. En el proyecto creado, haz clic en el ícono de web (</>)
2. Registra la app con un nombre (ej: "BhControl Web")
3. Copia la configuración que aparece (firebaseConfig)

### Paso 3: Configurar Realtime Database

1. En el menú lateral, ve a "Build" → "Realtime Database"
2. Haz clic en "Create database"
3. Selecciona la ubicación (puede ser Estados Unidos)
4. Elige comenzar en **modo de prueba** (luego configuraremos las reglas)

### Paso 4: Configurar reglas de seguridad

1. En Realtime Database, ve a la pestaña "Rules"
2. Reemplaza las reglas con esto:

```json
{
  "rules": {
    ".read": "auth === null",
    ".write": "auth === null"
  }
}
```

3. Haz clic en "Publish"

### Paso 5: Actualizar firebase-config.js

1. Abre el archivo `firebase-config.js`
2. Reemplaza los valores de `firebaseConfig` con los que copiaste:

```javascript
const firebaseConfig = {
  apiKey: "AIzaSyD...", // Tu API Key
  authDomain: "tu-proyecto.firebaseapp.com",
  databaseURL: "https://tu-proyecto-default-rtdb.firebaseio.com",
  projectId: "tu-proyecto",
  storageBucket: "tu-proyecto.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abc123"
};
```

3. Guarda el archivo

## Modo de uso

### Sin Firebase (solo dispositivo local)

Si no configuras Firebase, el sistema funcionará normalmente pero los datos solo se guardarán en el dispositivo actual (LocalStorage).

### Con Firebase (sincronización en la nube)

1. Una vez configurado Firebase, todos los dispositivos que usen la misma contraseña (3812005) verán los mismos datos
2. Los cambios se sincronizan en tiempo real
3. Puedes agregar productos, registrar ventas, etc. desde cualquier dispositivo y se reflejará en todos

## Estructura de archivos

```
sistema-de-stock/
├── index.html          # Página principal
├── style.css           # Estilos
├── pag.js              # Lógica de la aplicación
├── firebase-config.js  # Configuración de Firebase (¡editar!)
└── README.md           # Este archivo
```

## Contraseña

La contraseña predeterminada es: **3812005**

## Notas importantes

- Firebase tiene un plan gratuito generoso que es suficiente para este proyecto
- Los datos se guardan automáticamente en la nube
- Si Firebase no está configurado, el sistema usa LocalStorage como fallback
- El tema (claro/oscuro) siempre se guarda en LocalStorage

## Soporte

Si tienes problemas con la configuración de Firebase, revisa:
1. Que las reglas de seguridad estén publicadas
2. Que Realtime Database esté habilitado
3. Que la configuración en `firebase-config.js` sea correcta
4. La consola del navegador (F12) para ver errores