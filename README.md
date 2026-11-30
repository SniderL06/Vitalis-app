# ⚡ VITALIS — Guía de Despliegue en Vercel & Firebase

Este proyecto es una plataforma web completa de agendación de citas privadas para **VITALIS (Movimiento y Salud Funcional)**, inspirada directamente en el diseño oficial de **vitalis-coach.com**.

---

## 🎯 Especificaciones Técnicas y de Negocio

1. **Capacidad:** Máximo **5 personas por hora**.
2. **Horario:** Lunes a Sábado de **7:00 AM a 7:00 PM** (12 turnos por día).
3. **Límites por Atleta:**
   - Máximo **1 hora por día**.
   - Máximo **4 horas por semana**.
4. **Validación Antifraude / Errores:**
   - No se puede reservar citas en horas pasadas ni con menos de 1 hora de anticipación.
   - Si un cupo se llena (5/5), se bloquea y actualiza en tiempo real.
5. **Cancelación en Vivo:**
   - Tanto el cliente como el coach pueden cancelar una cita y el cupo queda inmediatamente liberado para los demás atletas.
6. **Diseño:**
   - Identidad visual oficial: Negro carbón lujoso, acento dorado, logotipo VITALIS extraído de la web del coach.

---

## 🚀 Despliegue en Vercel (Paso a Paso)

El proyecto incluye el archivo [`vercel.json`](file:///home/sniderl/.gemini/antigravity/scratch/vitalis-app/vercel.json) listo para producción.

### Opción A: Desde GitHub (Recomendada)
1. Sube los archivos de la carpeta `vitalis-app` a un repositorio en **GitHub**.
2. Entra en [vercel.com](https://vercel.com) e inicia sesión.
3. Haz clic en **"Add New Project"** e importa tu repositorio de GitHub.
4. En **Framework Preset**, déjalo en **"Other"**.
5. Haz clic en **"Deploy"**. ¡Tu web estará online con dominio `.vercel.app` en segundos!

### Opción B: Mediante Vercel CLI (Desde la terminal)
```bash
# 1. Instala Vercel si no lo tienes:
npm install -g vercel

# 2. Entra en la carpeta del proyecto:
cd /home/sniderl/.gemini/antigravity/scratch/vitalis-app

# 3. Despliega:
vercel --prod
```

---

## 🔥 Conexión con Firebase Firestore

El sistema funciona de forma **híbrida**:
- **Sin configurar Firebase:** Funciona inmediatamente en modo demo local (`localStorage`).
- **Al configurar Firebase:** Se conecta en tiempo real a Firebase Auth y Cloud Firestore.

### Pasos para conectar tu base de datos:
1. Ve a la consola de [Firebase](https://console.firebase.google.com).
2. Crea un proyecto (ej: `vitalis-citas`).
3. En el menú izquierdo:
   - **Authentication:** Habilita el proveedor **Correo electrónico/contraseña**.
   - **Firestore Database:** Crea una base de datos en modo producción.
   - Pega las reglas del archivo [`firestore.rules`](file:///home/sniderl/.gemini/antigravity/scratch/vitalis-app/firestore.rules) en la pestaña **Reglas**.
4. En la configuración del proyecto (⚙️), agrega una **App Web (`</>`)** y copia las credenciales.
5. Abre [`firebase-config.js`](file:///home/sniderl/.gemini/antigravity/scratch/vitalis-app/firebase-config.js) y reemplaza los valores de `firebaseConfig`:
```javascript
const firebaseConfig = {
  apiKey: "TU_API_KEY_REAL",
  authDomain: "tu-proyecto.firebaseapp.com",
  projectId: "tu-proyecto-id",
  storageBucket: "tu-proyecto.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abcdef"
};
```
6. Agrega el correo del maestro/coach en `ADMIN_EMAILS` dentro de `firebase-config.js`:
```javascript
const ADMIN_EMAILS = [
  "admin@vitalis.com",
  "correo_del_coach@gmail.com"
];
```

---

## 🔑 Credenciales Demo por defecto

- **Usuario Coach (Administrador):**
  - Correo: `admin@vitalis.com`
  - Contraseña: `admin`
- **Atletas:**
  - Se registran directamente desde el botón **"Registrarse"** en la página de inicio.
