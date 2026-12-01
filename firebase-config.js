// =====================================================
// VITALIS – Configuración Oficial de Firebase Firestore
// Proyecto: vitalis-b81bd
// Soporta Transacciones Atómicas (20+ usuarios simultáneos sin sobreventa)
// y Modo Local/Demo automático si no hay conexión.
// =====================================================

const firebaseConfig = {
  apiKey: "AIzaSyA1Q5wdn3wU99TnM3SnDkgLF-C9RXK1Hx0",
  authDomain: "vitalis-b81bd.firebaseapp.com",
  projectId: "vitalis-b81bd",
  storageBucket: "vitalis-b81bd.firebasestorage.app",
  messagingSenderId: "1013171827194",
  appId: "1:1013171827194:web:b8a1134045bc220dbfb443",
  measurementId: "G-1ES8NKEWSM"
};

// Correos con acceso automático de COACH / ADMINISTRADOR:
const ADMIN_EMAILS = [
  "admin@vitalis.com",
  "coach@vitalis.com"
];

// Inicialización de Firebase
let isFirebaseReady = false;
let db = null;
let auth = null;

try {
  if (typeof firebase !== 'undefined' && firebaseConfig.apiKey) {
    if (!firebase.apps.length) {
      firebase.initializeApp(firebaseConfig);
    }
    db = firebase.firestore();
    auth = firebase.auth();
    isFirebaseReady = true;
    console.log("🔥 VITALIS: Conectado a Firebase Firestore (vitalis-b81bd)");
  }
} catch (e) {
  console.warn("Aviso Firebase:", e);
}

// Espera a que Firebase Auth hidrate la sesión tras recargar página
let _authReadyPromise = null;
function waitForAuthReady() {
  if (!isFirebaseReady || !auth) return Promise.resolve(null);
  if (auth.currentUser) return Promise.resolve(auth.currentUser);
  if (_authReadyPromise) return _authReadyPromise;

  _authReadyPromise = new Promise((resolve) => {
    const timer = setTimeout(() => resolve(auth.currentUser), 2500);
    const unsubscribe = auth.onAuthStateChanged((user) => {
      clearTimeout(timer);
      unsubscribe();
      resolve(user);
    });
  });
  return _authReadyPromise;
}

function _sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

// ── Adaptador de Datos Unificado ──
const VitalisData = {
  // --- Autenticación ---
  async getCurrentUser() {
    if (isFirebaseReady && auth) {
      const fbUser = await waitForAuthReady();
      if (!fbUser) {
        sessionStorage.removeItem('vitalis_session');
        return null;
      }
      try {
        const snap = await db.collection('users').doc(fbUser.uid).get();
        if (snap.exists) {
          const data = snap.data();
          sessionStorage.setItem('vitalis_session', JSON.stringify(data));
          return data;
        }
      } catch (e) {
        console.warn("Leyendo usuario:", e);
      }
      const fallbackUser = {
        id: fbUser.uid,
        email: fbUser.email,
        name: fbUser.displayName || fbUser.email.split('@')[0],
        role: ADMIN_EMAILS.includes((fbUser.email || '').toLowerCase()) ? 'admin' : 'user'
      };
      sessionStorage.setItem('vitalis_session', JSON.stringify(fallbackUser));
      return fallbackUser;
    }
    return JSON.parse(sessionStorage.getItem('vitalis_session') || 'null');
  },

  async login(email, password) {
    if (isFirebaseReady) {
      const userCred = await auth.signInWithEmailAndPassword(email, password);
      const uid = userCred.user.uid;
      let userData = null;
      try {
        const snap = await db.collection('users').doc(uid).get();
        userData = snap.data();
      } catch (e) {}

      if (!userData) {
        userData = {
          id: uid,
          email: userCred.user.email,
          name: userCred.user.displayName || email.split('@')[0],
          role: ADMIN_EMAILS.includes(email.toLowerCase()) ? 'admin' : 'user'
        };
        try {
          await db.collection('users').doc(uid).set(userData);
        } catch (e) {}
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
      try {
        await userCred.user.updateProfile({ displayName: name });
      } catch (e) {}

      const userData = {
        id: userCred.user.uid,
        name,
        email,
        role,
        createdAt: new Date().toISOString()
      };
      try {
        await db.collection('users').doc(userCred.user.uid).set(userData);
      } catch (e) {}
      sessionStorage.setItem('vitalis_session', JSON.stringify(userData));
      return userData;
    } else {
      const users = JSON.parse(localStorage.getItem('vitalis_users') || '[]');
      if (users.some(u => u.email.toLowerCase() === email.toLowerCase())) {
        throw new Error("Ya existe una cuenta con este correo");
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
    if (isFirebaseReady && auth) {
      await auth.signOut();
    }
    _authReadyPromise = null;
    sessionStorage.removeItem('vitalis_session');
  },

  // --- Citas (Appointments) ---
  async getAppointments() {
    if (isFirebaseReady) {
      try {
        const snap = await db.collection('appointments').get();
        return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      } catch (e) {
        console.warn("Error obteniendo citas de Firebase:", e);
      }
    }
    return JSON.parse(localStorage.getItem('vitalis_appointments') || '[]');
  },

  onAppointmentsChanged(callback) {
    if (isFirebaseReady) {
      try {
        return db.collection('appointments').onSnapshot(snap => {
          const apts = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
          callback(apts);
        });
      } catch (e) {}
    }
    window.addEventListener('storage', () => callback(JSON.parse(localStorage.getItem('vitalis_appointments') || '[]')));
    return null;
  },

  /**
   * Reserva Atómica a prueba de concurrencia (20+ usuarios simultáneos).
   * Usa transacciones de Firestore con reintentos ante contención para garantizar
   * que NUNCA se exceda el límite de 5 cupos/hora, 1/día, 4/semana ni se reserve
   * en días u horas deshabilitadas por el coach.
   */
  async bookAppointmentAtomic(aptData) {
    if (Rules.isPastSlot(aptData.date, aptData.hour)) {
      throw new Error('Esta hora ya pasó o está muy próxima. Elige otro horario.');
    }
    if (!Rules.isValidDay(aptData.date)) {
      throw new Error('Solo se atiende de lunes a sábado.');
    }

    if (isFirebaseReady) {
      // Pre-lectura ligera solo para inicializar contadores si hay citas heredadas sin _meta
      let seedSlotCount = 0;
      let seedUserWeekCount = 0;
      let seedUserHasDay = false;
      try {
        const existingSnap = await db.collection('appointments')
          .where('date', '==', aptData.date)
          .get();
        const dayDocs = existingSnap.docs.map(d => d.data()).filter(a => a.status !== 'cancelled');
        seedSlotCount = dayDocs.filter(a => a.hour === aptData.hour).length;
        seedUserHasDay = dayDocs.some(a => a.userId === aptData.userId);

        const userWeekSnap = await db.collection('appointments')
          .where('userId', '==', aptData.userId)
          .get();
        seedUserWeekCount = userWeekSnap.docs
          .map(d => d.data())
          .filter(a => a.status !== 'cancelled' && Rules.getISOWeek(a.date) === aptData.isoWeek).length;
      } catch (e) {}

      const metaBase = db.collection('closedDays').doc('_meta');
      const slotRef = metaBase.collection('slots').doc(`${aptData.date}_${aptData.hour}`);
      const userDayRef = metaBase.collection('userDays').doc(`${aptData.userId}_${aptData.date}`);
      const userWeekRef = metaBase.collection('userWeeks').doc(`${aptData.userId}_${aptData.isoWeek}`);
      const closedDayRef = db.collection('closedDays').doc(`day_${aptData.date}`);
      const blockedHourRef = db.collection('closedDays').doc(`hour_${aptData.date}_${aptData.hour}`);

      const MAX_RETRIES = 8;
      for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
        try {
          const aptRef = db.collection('appointments').doc();
          const result = await db.runTransaction(async (transaction) => {
            // 1. Todas las lecturas primero
            const [slotSnap, userDaySnap, userWeekSnap, closedDaySnap, blockedHourSnap] = await Promise.all([
              transaction.get(slotRef),
              transaction.get(userDayRef),
              transaction.get(userWeekRef),
              transaction.get(closedDayRef),
              transaction.get(blockedHourRef)
            ]);

            // 2. Validar bloqueos del coach
            if (closedDaySnap.exists && closedDaySnap.data().disabled !== false) {
              const reason = closedDaySnap.data().reason || 'Día cerrado por el coach';
              throw new Error(`BUSINESS:Este día no está disponible (${reason}).`);
            }
            if (blockedHourSnap.exists && blockedHourSnap.data().disabled !== false) {
              const reason = blockedHourSnap.data().reason || 'Hora deshabilitada por el coach';
              throw new Error(`BUSINESS:Esta hora fue deshabilitada (${reason}).`);
            }

            // 3. Validar límite diario (1 por día)
            const hasDay = userDaySnap.exists ? !!userDaySnap.data().active : seedUserHasDay;
            if (hasDay) {
              throw new Error('BUSINESS:Ya tienes una cita agendada para este día (máximo 1 diaria).');
            }

            // 4. Validar límite semanal (4 por semana)
            const weekCount = userWeekSnap.exists ? (userWeekSnap.data().count || 0) : seedUserWeekCount;
            if (weekCount >= Rules.MAX_PER_WEEK) {
              throw new Error('BUSINESS:Ya alcanzaste tu límite máximo de 4 horas esta semana.');
            }

            // 5. Validar cupo por hora (máximo 5 personas)
            const currentSlotCount = slotSnap.exists ? (slotSnap.data().count || 0) : seedSlotCount;
            if (currentSlotCount >= Rules.MAX_PER_SLOT) {
              throw new Error('BUSINESS:Este horario acaba de llenarse (5/5 cupos). Por favor elige otra hora.');
            }

            // 6. Escrituras atómicas
            transaction.set(slotRef, {
              date: aptData.date,
              hour: aptData.hour,
              count: currentSlotCount + 1,
              updatedAt: new Date().toISOString()
            });

            transaction.set(userDayRef, {
              active: true,
              appointmentId: aptRef.id,
              userId: aptData.userId,
              date: aptData.date
            });

            transaction.set(userWeekRef, {
              userId: aptData.userId,
              isoWeek: aptData.isoWeek,
              count: weekCount + 1
            });

            transaction.set(aptRef, aptData);
            return { id: aptRef.id, ...aptData };
          });
          return result;
        } catch (err) {
          if (err && typeof err.message === 'string' && err.message.startsWith('BUSINESS:')) {
            throw new Error(err.message.replace('BUSINESS:', ''));
          }
          const isContention = err && (err.code === 'aborted' || err.code === 'failed-precondition' || (err.message || '').includes('aborted'));
          if (isContention && attempt < MAX_RETRIES - 1) {
            // Espera aleatoria (jitter) para evitar colisión entre 20+ peticiones simultáneas
            await _sleep(60 + Math.floor(Math.random() * 140));
            continue;
          }
          throw new Error('Hubo mucha demanda en este instante. Por favor intenta confirmar de nuevo.');
        }
      }
      throw new Error('No se pudo completar la reserva por alta demanda. Intenta de nuevo.');
    }

    // Fallback Modo Local
    const blocks = JSON.parse(localStorage.getItem('vitalis_blocks') || '[]');
    const closedDay = Rules.isDayClosed(blocks, aptData.date);
    if (closedDay) throw new Error(`Este día no está disponible (${closedDay.reason || 'Cerrado'}).`);
    const blockedHour = Rules.isHourBlocked(blocks, aptData.date, aptData.hour);
    if (blockedHour) throw new Error(`Esta hora fue deshabilitada (${blockedHour.reason || 'No disponible'}).`);

    const apts = JSON.parse(localStorage.getItem('vitalis_appointments') || '[]');
    if (Rules.userHasAppointmentOnDate(apts, aptData.userId, aptData.date)) {
      throw new Error('Ya tienes una cita agendada para este día (máximo 1 diaria).');
    }
    if (Rules.userWeekCount(apts, aptData.userId, aptData.isoWeek) >= Rules.MAX_PER_WEEK) {
      throw new Error('Ya alcanzaste tu límite máximo de 4 horas esta semana.');
    }
    if (Rules.slotFull(apts, aptData.date, aptData.hour)) {
      throw new Error('Este horario acaba de llenarse (5/5 cupos). Por favor elige otra hora.');
    }

    const newApt = { id: 'apt_' + Date.now() + Math.random().toString(36).substr(2, 4), ...aptData };
    apts.push(newApt);
    localStorage.setItem('vitalis_appointments', JSON.stringify(apts));
    return newApt;
  },

  async cancelAppointment(aptOrId) {
    const aptId = typeof aptOrId === 'string' ? aptOrId : aptOrId.id;

    if (isFirebaseReady) {
      const aptRef = db.collection('appointments').doc(aptId);
      const metaBase = db.collection('closedDays').doc('_meta');

      await db.runTransaction(async (transaction) => {
        const aptSnap = await transaction.get(aptRef);
        if (!aptSnap.exists) return;
        const apt = aptSnap.data();
        if (apt.status === 'cancelled') return;

        const slotRef = metaBase.collection('slots').doc(`${apt.date}_${apt.hour}`);
        const userDayRef = metaBase.collection('userDays').doc(`${apt.userId}_${apt.date}`);
        const userWeekRef = metaBase.collection('userWeeks').doc(`${apt.userId}_${apt.isoWeek}`);

        const [slotSnap, userDaySnap, userWeekSnap] = await Promise.all([
          transaction.get(slotRef),
          transaction.get(userDayRef),
          transaction.get(userWeekRef)
        ]);

        transaction.update(aptRef, {
          status: 'cancelled',
          cancelledAt: new Date().toISOString()
        });

        if (slotSnap.exists) {
          const nextCount = Math.max(0, (slotSnap.data().count || 0) - 1);
          transaction.update(slotRef, { count: nextCount, updatedAt: new Date().toISOString() });
        }
        if (userDaySnap.exists) {
          transaction.update(userDayRef, { active: false });
        }
        if (userWeekSnap.exists) {
          const nextWeek = Math.max(0, (userWeekSnap.data().count || 0) - 1);
          transaction.update(userWeekRef, { count: nextWeek });
        }
      });
      return;
    }

    const apts = JSON.parse(localStorage.getItem('vitalis_appointments') || '[]');
    const item = apts.find(a => a.id === aptId);
    if (item) {
      item.status = 'cancelled';
      item.cancelledAt = new Date().toISOString();
      localStorage.setItem('vitalis_appointments', JSON.stringify(apts));
    }
  },

  // --- Bloqueos de Días y Horas (Coach Admin) ---
  async getScheduleBlocks() {
    if (isFirebaseReady) {
      try {
        const snap = await db.collection('closedDays').get();
        return snap.docs
          .filter(doc => doc.id !== '_meta')
          .map(doc => ({ id: doc.id, ...doc.data() }))
          .filter(b => b.disabled !== false);
      } catch (e) {
        console.warn("Error leyendo bloqueos:", e);
      }
    }
    return JSON.parse(localStorage.getItem('vitalis_blocks') || '[]').filter(b => b.disabled !== false);
  },

  onScheduleBlocksChanged(callback) {
    if (isFirebaseReady) {
      try {
        return db.collection('closedDays').onSnapshot(snap => {
          const blocks = snap.docs
            .filter(doc => doc.id !== '_meta')
            .map(doc => ({ id: doc.id, ...doc.data() }))
            .filter(b => b.disabled !== false);
          callback(blocks);
        });
      } catch (e) {}
    }
    window.addEventListener('storage', () => {
      const blocks = JSON.parse(localStorage.getItem('vitalis_blocks') || '[]').filter(b => b.disabled !== false);
      callback(blocks);
    });
    return null;
  },

  async disableHours(dateStr, hoursArray, reason) {
    const cleanReason = reason || 'Horario deshabilitado por el coach';
    if (isFirebaseReady) {
      const batch = db.batch();
      hoursArray.forEach(h => {
        const ref = db.collection('closedDays').doc(`hour_${dateStr}_${h}`);
        batch.set(ref, {
          kind: 'hour',
          date: dateStr,
          hour: Number(h),
          reason: cleanReason,
          disabled: true,
          createdAt: new Date().toISOString()
        });
      });
      await batch.commit();
      return;
    }

    const blocks = JSON.parse(localStorage.getItem('vitalis_blocks') || '[]');
    hoursArray.forEach(h => {
      const id = `hour_${dateStr}_${h}`;
      const idx = blocks.findIndex(b => b.id === id);
      const item = { id, kind: 'hour', date: dateStr, hour: Number(h), reason: cleanReason, disabled: true, createdAt: new Date().toISOString() };
      if (idx !== -1) blocks[idx] = item;
      else blocks.push(item);
    });
    localStorage.setItem('vitalis_blocks', JSON.stringify(blocks));
  },

  async enableHour(dateStr, hour) {
    const id = `hour_${dateStr}_${hour}`;
    if (isFirebaseReady) {
      await db.collection('closedDays').doc(id).delete();
      return;
    }
    const blocks = JSON.parse(localStorage.getItem('vitalis_blocks') || '[]').filter(b => b.id !== id);
    localStorage.setItem('vitalis_blocks', JSON.stringify(blocks));
  },

  async disableDateRange(startDateStr, endDateStr, reason) {
    const cleanReason = reason || 'Centro cerrado por el coach';
    const dates = [];
    const cur = new Date(startDateStr + 'T12:00:00');
    const end = new Date((endDateStr || startDateStr) + 'T12:00:00');
    while (cur <= end && dates.length < 60) {
      dates.push(Rules.formatLocalDate(cur));
      cur.setDate(cur.getDate() + 1);
    }

    if (isFirebaseReady) {
      const batch = db.batch();
      dates.forEach(dateStr => {
        const ref = db.collection('closedDays').doc(`day_${dateStr}`);
        batch.set(ref, {
          kind: 'day',
          date: dateStr,
          reason: cleanReason,
          disabled: true,
          createdAt: new Date().toISOString()
        });
      });
      await batch.commit();
      return dates;
    }

    const blocks = JSON.parse(localStorage.getItem('vitalis_blocks') || '[]');
    dates.forEach(dateStr => {
      const id = `day_${dateStr}`;
      const idx = blocks.findIndex(b => b.id === id);
      const item = { id, kind: 'day', date: dateStr, reason: cleanReason, disabled: true, createdAt: new Date().toISOString() };
      if (idx !== -1) blocks[idx] = item;
      else blocks.push(item);
    });
    localStorage.setItem('vitalis_blocks', JSON.stringify(blocks));
    return dates;
  },

  async enableDay(dateStr) {
    const id = `day_${dateStr}`;
    if (isFirebaseReady) {
      await db.collection('closedDays').doc(id).delete();
      return;
    }
    const blocks = JSON.parse(localStorage.getItem('vitalis_blocks') || '[]').filter(b => b.id !== id);
    localStorage.setItem('vitalis_blocks', JSON.stringify(blocks));
  },

  // --- Noticias & Avisos ---
  async getNews() {
    if (isFirebaseReady) {
      try {
        const snap = await db.collection('news').orderBy('date', 'desc').get();
        if (!snap.empty) {
          return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        }
      } catch (e) {}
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
      return;
    }
    const news = JSON.parse(localStorage.getItem('vitalis_news') || '[]');
    if (newsItem.id) {
      const idx = news.findIndex(n => n.id === newsItem.id);
      if (idx !== -1) news[idx] = newsItem;
    } else {
      newsItem.id = 'news_' + Date.now();
      news.unshift(newsItem);
    }
    localStorage.setItem('vitalis_news', JSON.stringify(news));
  },

  async deleteNews(newsId) {
    if (isFirebaseReady) {
      await db.collection('news').doc(newsId).delete();
      return;
    }
    let news = JSON.parse(localStorage.getItem('vitalis_news') || '[]');
    news = news.filter(n => n.id !== newsId);
    localStorage.setItem('vitalis_news', JSON.stringify(news));
  },

  // --- Galería ---
  async getGallery() {
    if (isFirebaseReady) {
      try {
        const snap = await db.collection('gallery').orderBy('createdAt', 'desc').get();
        if (!snap.empty) {
          return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        }
      } catch (e) {}
    }
    return JSON.parse(localStorage.getItem('vitalis_gallery') || '[]');
  },

  async addPhotos(photos) {
    if (isFirebaseReady) {
      for (const p of photos) {
        await db.collection('gallery').add(p);
      }
      return;
    }
    const gal = JSON.parse(localStorage.getItem('vitalis_gallery') || '[]');
    photos.forEach(p => {
      gal.unshift({ id: 'img_' + Date.now() + Math.random().toString(36).substr(2, 4), ...p });
    });
    localStorage.setItem('vitalis_gallery', JSON.stringify(gal));
  },

  async deletePhoto(photoId) {
    if (isFirebaseReady) {
      await db.collection('gallery').doc(photoId).delete();
      return;
    }
    let gal = JSON.parse(localStorage.getItem('vitalis_gallery') || '[]');
    gal = gal.filter(g => g.id !== photoId);
    localStorage.setItem('vitalis_gallery', JSON.stringify(gal));
  },

  // --- Usuarios (Admin) ---
  async getUsers() {
    if (isFirebaseReady) {
      try {
        const snap = await db.collection('users').get();
        return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      } catch (e) {}
    }
    return JSON.parse(localStorage.getItem('vitalis_users') || '[]');
  },

  // Valores predeterminados para demo local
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
          title: 'Servicios disponibles: Evaluación Física, Masaje y Entrenamiento',
          content: 'Al agendar tu visita ya puedes elegir si vienes para Evaluación Física, Masaje Corporal o Entrenamiento Físico.',
          type: 'announcement',
          pinned: true,
          date: new Date().toISOString()
        },
        {
          id: 'news_2',
          title: 'Horario regular de atención',
          content: 'Atendemos de Lunes a Sábado de 7:00 AM a 7:00 PM. Máximo 5 personas por turno.',
          type: 'info',
          pinned: false,
          date: new Date().toISOString()
        }
      ]));
    }
  }
};

VitalisData.initDefaults();
