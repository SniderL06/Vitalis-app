// =====================================================
// VITALIS – Configuración de Firebase y Modo Híbrido
// =====================================================

// 1. Ve a https://console.firebase.google.com
// 2. Crea un proyecto y copia tu configuración aquí:
const firebaseConfig = {
  apiKey: "TU_API_KEY",
  authDomain: "TU_PROJECT.firebaseapp.com",
  projectId: "TU_PROJECT_ID",
  storageBucket: "TU_PROJECT.appspot.com",
  messagingSenderId: "TU_SENDER_ID",
  appId: "TU_APP_ID"
};

// Correos que tendrán automáticamente permisos de ADMINISTRADOR:
const ADMIN_EMAILS = [
  "admin@vitalis.com",
  "coach@vitalis.com"
];

// Detección automática: ¿Firebase está configurado o usamos Modo Local / Demo?
let isFirebaseReady = false;
let db = null;
let auth = null;

try {
  if (typeof firebase !== 'undefined' && firebaseConfig.apiKey && firebaseConfig.apiKey !== "TU_API_KEY") {
    firebase.initializeApp(firebaseConfig);
    db = firebase.firestore();
    auth = firebase.auth();
    isFirebaseReady = true;
    console.log("🔥 VITALIS: Conectado a Firebase Firestore exitosamente");
  } else {
    console.warn("⚡ VITALIS: Ejecutando en Modo Local / Demo (localStorage). Configura firebase-config.js para producción.");
  }
} catch (e) {
  console.warn("Error inicializando Firebase:", e);
}

// ── Adaptador Unificado de Datos (Firebase Firestore con Fallback a localStorage) ──
const VitalisData = {
  // --- Autenticación ---
  async getCurrentUser() {
    if (isFirebaseReady && auth.currentUser) {
      const snap = await db.collection('users').doc(auth.currentUser.uid).get();
      return snap.exists ? snap.data() : { id: auth.currentUser.uid, email: auth.currentUser.email, name: auth.currentUser.displayName || 'Usuario', role: 'user' };
    }
    return JSON.parse(sessionStorage.getItem('vitalis_session') || 'null');
  },

  async login(email, password) {
    if (isFirebaseReady) {
      const userCred = await auth.signInWithEmailAndPassword(email, password);
      const uid = userCred.user.uid;
      const snap = await db.collection('users').doc(uid).get();
      let userData = snap.data();
      if (!userData) {
        userData = { id: uid, email, name: userCred.user.displayName || email.split('@')[0], role: ADMIN_EMAILS.includes(email.toLowerCase()) ? 'admin' : 'user' };
        await db.collection('users').doc(uid).set(userData);
      }
      sessionStorage.setItem('vitalis_session', JSON.stringify(userData));
      return userData;
    } else {
      const users = JSON.parse(localStorage.getItem('vitalis_users') || '[]');
      const user = users.find(u => u.email.toLowerCase() === email.toLowerCase() && u.password === password);
      if (!user) throw new Error("Correo o contraseña incorrectos");
      sessionStorage.setItem('vitalis_session', JSON.stringify(user));
      return user;
    }
  },

  async register(name, email, password) {
    const role = ADMIN_EMAILS.includes(email.toLowerCase()) ? 'admin' : 'user';
    if (isFirebaseReady) {
      const userCred = await auth.createUserWithEmailAndPassword(email, password);
      await userCred.user.updateProfile({ displayName: name });
      const userData = {
        id: userCred.user.uid,
        name,
        email,
        role,
        createdAt: new Date().toISOString()
      };
      await db.collection('users').doc(userCred.user.uid).set(userData);
      sessionStorage.setItem('vitalis_session', JSON.stringify(userData));
      return userData;
    } else {
      const users = JSON.parse(localStorage.getItem('vitalis_users') || '[]');
      if (users.some(u => u.email.toLowerCase() === email.toLowerCase())) {
        throw new Error("Ya existe una cuenta registrada con este correo");
      }
      const newUser = {
        id: 'usr_' + Date.now(),
        name,
        email,
        password,
        role,
        createdAt: new Date().toISOString()
      };
      users.push(newUser);
      localStorage.setItem('vitalis_users', JSON.stringify(users));
      sessionStorage.setItem('vitalis_session', JSON.stringify(newUser));
      return newUser;
    }
  },

  async logout() {
    if (isFirebaseReady) {
      await auth.signOut();
    }
    sessionStorage.removeItem('vitalis_session');
  },

  // --- Citas (Appointments) ---
  async getAppointments() {
    if (isFirebaseReady) {
      const snap = await db.collection('appointments').get();
      return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    }
    return JSON.parse(localStorage.getItem('vitalis_appointments') || '[]');
  },

  onAppointmentsChanged(callback) {
    if (isFirebaseReady) {
      return db.collection('appointments').onSnapshot(snap => {
        const apts = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        callback(apts);
      });
    } else {
      window.addEventListener('storage', () => callback(this.getAppointments()));
      return null;
    }
  },

  async addAppointment(apt) {
    if (isFirebaseReady) {
      const ref = await db.collection('appointments').add(apt);
      return { id: ref.id, ...apt };
    } else {
      const apts = JSON.parse(localStorage.getItem('vitalis_appointments') || '[]');
      const newApt = { id: 'apt_' + Date.now() + Math.random().toString(36).substr(2, 4), ...apt };
      apts.push(newApt);
      localStorage.setItem('vitalis_appointments', JSON.stringify(apts));
      return newApt;
    }
  },

  async cancelAppointment(aptId) {
    if (isFirebaseReady) {
      await db.collection('appointments').doc(aptId).update({ status: 'cancelled' });
    } else {
      const apts = JSON.parse(localStorage.getItem('vitalis_appointments') || '[]');
      const item = apts.find(a => a.id === aptId);
      if (item) {
        item.status = 'cancelled';
        localStorage.setItem('vitalis_appointments', JSON.stringify(apts));
      }
    }
  },

  async updateAppointment(aptId, updates) {
    if (isFirebaseReady) {
      await db.collection('appointments').doc(aptId).update(updates);
    } else {
      const apts = JSON.parse(localStorage.getItem('vitalis_appointments') || '[]');
      const item = apts.find(a => a.id === aptId);
      if (item) {
        Object.assign(item, updates);
        localStorage.setItem('vitalis_appointments', JSON.stringify(apts));
      }
    }
  },

  // --- Noticias (News) ---
  async getNews() {
    if (isFirebaseReady) {
      const snap = await db.collection('news').orderBy('date', 'desc').get();
      return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    }
    return JSON.parse(localStorage.getItem('vitalis_news') || '[]');
  },

  async saveNews(newsItem) {
    if (isFirebaseReady) {
      if (newsItem.id) {
        await db.collection('news').doc(newsItem.id).set(newsItem, { merge: true });
      } else {
        await db.collection('news').add(newsItem);
      }
    } else {
      const news = JSON.parse(localStorage.getItem('vitalis_news') || '[]');
      if (newsItem.id) {
        const idx = news.findIndex(n => n.id === newsItem.id);
        if (idx !== -1) news[idx] = newsItem;
      } else {
        newsItem.id = 'news_' + Date.now();
        news.unshift(newsItem);
      }
      localStorage.setItem('vitalis_news', JSON.stringify(news));
    }
  },

  async deleteNews(newsId) {
    if (isFirebaseReady) {
      await db.collection('news').doc(newsId).delete();
    } else {
      let news = JSON.parse(localStorage.getItem('vitalis_news') || '[]');
      news = news.filter(n => n.id !== newsId);
      localStorage.setItem('vitalis_news', JSON.stringify(news));
    }
  },

  // --- Galería (Gallery) ---
  async getGallery() {
    if (isFirebaseReady) {
      const snap = await db.collection('gallery').orderBy('createdAt', 'desc').get();
      return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    }
    return JSON.parse(localStorage.getItem('vitalis_gallery') || '[]');
  },

  async addPhotos(photos) {
    if (isFirebaseReady) {
      for (const p of photos) {
        await db.collection('gallery').add(p);
      }
    } else {
      const gal = JSON.parse(localStorage.getItem('vitalis_gallery') || '[]');
      photos.forEach(p => {
        gal.unshift({ id: 'img_' + Date.now() + Math.random().toString(36).substr(2, 4), ...p });
      });
      localStorage.setItem('vitalis_gallery', JSON.stringify(gal));
    }
  },

  async deletePhoto(photoId) {
    if (isFirebaseReady) {
      await db.collection('gallery').doc(photoId).delete();
    } else {
      let gal = JSON.parse(localStorage.getItem('vitalis_gallery') || '[]');
      gal = gal.filter(g => g.id !== photoId);
      localStorage.setItem('vitalis_gallery', JSON.stringify(gal));
    }
  },

  // --- Usuarios (Admin) ---
  async getUsers() {
    if (isFirebaseReady) {
      const snap = await db.collection('users').get();
      return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    }
    return JSON.parse(localStorage.getItem('vitalis_users') || '[]');
  },

  // --- Inicialización demo predeterminada ---
  initDefaults() {
    const existingUsers = JSON.parse(localStorage.getItem('vitalis_users') || '[]');
    if (existingUsers.length === 0) {
      localStorage.setItem('vitalis_users', JSON.stringify([
        {
          id: 'admin_root',
          name: 'Coach Vitalis',
          email: 'admin@vitalis.com',
          password: 'admin',
          role: 'admin',
          createdAt: new Date().toISOString()
        }
      ]));
    }

    const existingNews = JSON.parse(localStorage.getItem('vitalis_news') || '[]');
    if (existingNews.length === 0) {
      localStorage.setItem('vitalis_news', JSON.stringify([
        {
          id: 'news_1',
          title: 'Cupos ampliados: ¡5 personas por sesión!',
          content: 'Para garantizar la mejor supervisión y flexibilidad, ahora admitimos hasta 5 personas por hora con atención personalizada de nuestro coach.',
          type: 'announcement',
          pinned: true,
          date: new Date().toISOString()
        },
        {
          id: 'news_2',
          title: 'Horario regular de atención',
          content: 'Atendemos de Lunes a Sábado de 7:00 AM a 7:00 PM. Recuerda agendar con anticipación.',
          type: 'info',
          pinned: false,
          date: new Date().toISOString()
        }
      ]));
    }
  }
};

VitalisData.initDefaults();
