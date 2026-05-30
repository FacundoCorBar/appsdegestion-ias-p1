# 🧾 POS — Sistema de Punto de Venta

Aplicación web de gestión comercial con punto de venta, productos, clientes, ventas y configuración persistente.

## 🚀 Cómo correr en desarrollo

```bash
npm install
npm run dev
```

Abre `http://localhost:5173` en el navegador.

## 👤 Usuarios de prueba

| Usuario    | Contraseña | Rol           |
|------------|------------|---------------|
| `admin`    | `admin`    | Administrador |
| `vendedor` | `1234`     | Vendedor      |

## 🏗️ Build de producción

```bash
npm run build
```

Genera la carpeta `dist/` con todo listo para servir.

---

# 📦 Convertir la app en instalador local

La app es una **SPA web**, pero se puede empaquetar como aplicación de escritorio instalable para Windows (.exe), macOS (.dmg) o Linux (.AppImage / .deb). Te dejamos **3 opciones**:

## ✅ Opción 1 · Electron (recomendada para principiantes)

[Electron](https://www.electronjs.org/) es el estándar de la industria. Slack, VS Code y Discord usan Electron.

### Paso a paso

```bash
# 1. Instala Electron y electron-builder
npm install --save-dev electron electron-builder concurrently wait-on cross-env
```

### 2. Crea el archivo `electron/main.cjs`

```js
const { app, BrowserWindow } = require("electron");
const path = require("path");

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    icon: path.join(__dirname, "../public/icon.png"),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  if (process.env.NODE_ENV === "development") {
    win.loadURL("http://localhost:5173");
    win.webContents.openDevTools();
  } else {
    win.loadFile(path.join(__dirname, "../dist/index.html"));
  }
}

app.whenReady().then(createWindow);
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
```

### 3. Agrega al `package.json`

```json
{
  "main": "electron/main.cjs",
  "scripts": {
    "electron:dev": "concurrently \"npm run dev\" \"wait-on http://localhost:5173 && cross-env NODE_ENV=development electron .\"",
    "electron:build": "npm run build && electron-builder"
  },
  "build": {
    "appId": "com.miempresa.pos",
    "productName": "Mi POS",
    "files": ["dist/**/*", "electron/**/*"],
    "directories": { "output": "release" },
    "win":   { "target": ["nsis"],       "icon": "public/icon.png" },
    "mac":   { "target": ["dmg"],        "icon": "public/icon.png" },
    "linux": { "target": ["AppImage"],   "icon": "public/icon.png" }
  }
}
```

### 4. Genera el instalador

```bash
# Desarrollo local (ventana de escritorio con hot-reload)
npm run electron:dev

# Build + instalador
npm run electron:build
```

Los archivos quedarán en la carpeta `release/`:

- `Mi POS Setup 1.0.0.exe` (Windows)
- `Mi POS-1.0.0.dmg` (macOS)
- `Mi POS-1.0.0.AppImage` (Linux)

### 5. Instala

**Windows:** doble clic en el `.exe` → siguiente, siguiente, finalizar. Crea acceso directo en escritorio y menú Inicio.

**macOS:** abre el `.dmg` y arrastra a Aplicaciones. La primera vez puede que debas autorizarlo en *Preferencias → Seguridad*.

**Linux:** `chmod +x Mi-POS-1.0.0.AppImage && ./Mi-POS-1.0.0.AppImage`

---

## ⚡ Opción 2 · Tauri (instaladores ultra livianos)

[Tauri](https://tauri.app/) genera instaladores de ~3 MB (Electron genera ~100 MB) porque usa el WebView del sistema operativo en vez de empaquetar Chromium.

Requiere tener Rust instalado. Luego:

```bash
# Dentro del proyecto
npm install --save-dev @tauri-apps/cli
npx tauri init
# (responde las preguntas: nombre, URL = http://localhost:5173, etc.)

# Desarrollo
npx tauri dev

# Build instalador
npx tauri build
```

Los instaladores se generan en `src-tauri/target/release/bundle/`.

### Pros y contras vs Electron

|                    | Electron              | Tauri             |
|--------------------|-----------------------|-------------------|
| Tamaño instalador  | ~100 MB               | ~3–10 MB          |
| Consumo RAM        | Alto                  | Bajo              |
| Facilidad          | Muy fácil             | Requiere Rust     |
| Compatibilidad     | 100% (incluye Chromium) | Depende del SO  |
| Recomendado si...  | Querés algo rápido    | El tamaño importa |

---

## 🌐 Opción 3 · PWA (instalable desde el navegador)

La forma **más simple** de tener una app "instalada" sin generar un `.exe`. Solo necesitas servir la carpeta `dist/` con HTTPS (o localhost).

### Pasos rápidos

1. Subí el build a cualquier hosting con HTTPS (Netlify, Vercel, GitHub Pages).
2. Abrilo en Chrome/Edge.
3. Aparecerá un ícono de "Instalar" en la barra de direcciones → clic.
4. La app se instala como una aplicación nativa (ventana propia, ícono en escritorio, sin barra del navegador).

### Ventajas

- ✅ **Cero** configuración extra
- ✅ Funciona en cualquier sistema operativo
- ✅ Se actualiza sola cuando subís un nuevo build

### Limitación

- Requiere internet la primera vez (después puede funcionar offline con service workers)

---

## 📂 Estructura del proyecto

```
.
├── src/
│   ├── components/   # UI reutilizable (Layout, NumericInput)
│   ├── context/      # Estado global + persistencia (localStorage)
│   ├── pages/        # Páginas del sistema
│   ├── utils/        # Helpers (formato, almacenamiento)
│   ├── App.tsx       # Router principal
│   └── main.tsx      # Entry point
├── electron/         # (lo creás vos) Punto de entrada Electron
├── dist/             # Build de producción
└── release/          # (lo genera electron-builder) Instaladores
```

## 💾 Dónde se guardan los datos

Todo persiste en `localStorage` del navegador (o del WebView embebido en Electron/Tauri), con la clave prefijo `pos_`. Los usuarios pueden exportar un backup JSON desde **Configuración → Respaldo de datos**.

## 📋 Funciones implementadas

- ✅ Login con roles (admin / vendedor)
- ✅ Dashboard con métricas en tiempo real
- ✅ Punto de venta con **actualización inmediata del stock** tras cada venta
- ✅ Validación numérica estricta en todos los campos (precios, stock, DNI, CUIT, teléfono, etc.)
- ✅ Módulo de productos (CRUD completo)
- ✅ Módulo de clientes:
  - **Vendedor** → crear y editar
  - **Admin** → crear, editar y eliminar
- ✅ Historial de ventas
- ✅ Gestión de usuarios (solo admin)
- ✅ Configuración persistente con botón Guardar / Descartar / Restablecer
- ✅ Exportar/importar backup JSON
- ✅ Alertas de stock bajo
