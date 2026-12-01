// ============================================================
// VITALIS – Reglas de Negocio y Utilidades Compartidas
// Los datos se almacenan en Firebase Firestore (o localStorage en modo demo).
// ============================================================

const Rules = {
  HOURS: [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18], // 7am–6pm (sesión 1h, termina máx 7pm)
  MAX_PER_DAY:  1,
  MAX_PER_WEEK: 4,
  MAX_PER_SLOT: 5,  // Máximo 5 personas por hora

  SERVICE_TYPES: [
    {
      id: 'evaluacion',
      label: 'Evaluación Física',
      icon: '📋',
      color: '#4a90e2',
      bg: 'rgba(74, 144, 226, 0.14)',
      border: 'rgba(74, 144, 226, 0.45)',
      desc: 'Valoración inicial de postura, movilidad y condición física'
    },
    {
      id: 'masaje',
      label: 'Masaje Corporal',
      icon: '💆',
      color: '#b794f4',
      bg: 'rgba(183, 148, 244, 0.14)',
      border: 'rgba(183, 148, 244, 0.45)',
      desc: 'Sesión de descarga muscular, recuperación y relajación'
    },
    {
      id: 'entrenamiento',
      label: 'Entrenamiento Físico',
      icon: '🏋️',
      color: '#d4af37',
      bg: 'rgba(212, 175, 55, 0.14)',
      border: 'rgba(212, 175, 55, 0.45)',
      desc: 'Sesión supervisada de movimiento y salud funcional'
    }
  ],

  getServiceInfo(serviceId) {
    return (
      this.SERVICE_TYPES.find(s => s.id === serviceId || s.label === serviceId) ||
      this.SERVICE_TYPES[2] // Fallback: Entrenamiento Físico
    );
  },

  // ── Formato de Fechas y Horas (siempre en hora local) ────
  formatLocalDate(d) {
    const dt = d instanceof Date ? d : new Date(d);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  },

  formatHour(h) {
    const period = h < 12 ? 'AM' : 'PM';
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${h12}:00 ${period}`;
  },

  formatHourRange(h) {
    return `${this.formatHour(h)} – ${this.formatHour(h + 1)}`;
  },

  // ── Contadores ──────────────────────────────────────────
  slotCount(apts, dateStr, hour) {
    return apts.filter(a =>
      a.date === dateStr && a.hour === hour && a.status !== 'cancelled'
    ).length;
  },

  slotFull(apts, dateStr, hour) {
    return this.slotCount(apts, dateStr, hour) >= this.MAX_PER_SLOT;
  },

  userWeekCount(apts, userId, isoWeek) {
    return apts.filter(a =>
      a.userId === userId && a.status !== 'cancelled' && this.getISOWeek(a.date) === isoWeek
    ).length;
  },

  userHasAppointmentOnDate(apts, userId, dateStr) {
    return apts.some(a =>
      a.userId === userId && a.date === dateStr && a.status !== 'cancelled'
    );
  },

  // ── Bloqueos del Administrador ──────────────────────────
  isDayClosed(blocks, dateStr) {
    if (!Array.isArray(blocks)) return null;
    return blocks.find(b => b.kind === 'day' && b.date === dateStr && b.disabled !== false) || null;
  },

  isHourBlocked(blocks, dateStr, hour) {
    if (!Array.isArray(blocks)) return null;
    return blocks.find(b => b.kind === 'hour' && b.date === dateStr && Number(b.hour) === Number(hour) && b.disabled !== false) || null;
  },

  // ── Tiempo ──────────────────────────────────────────────
  // ¿Este slot ya pasó? (no se puede reservar en horas pasadas o la hora en curso)
  isPastSlot(dateStr, hour) {
    const now   = new Date();
    const today = this.formatLocalDate(now);
    if (dateStr < today) return true;
    if (dateStr === today && hour <= now.getHours()) return true;
    return false;
  },

  // Clave de semana: siempre devuelve la fecha del Lunes de esa semana (YYYY-MM-DD)
  getISOWeek(dateStr) {
    const d = new Date(dateStr + 'T12:00:00');
    const day = d.getDay(); // 0=Dom, 1=Lun, ..., 6=Sab
    const diff = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diff);
    return this.formatLocalDate(d);
  },

  // ¿Es Lunes(1)–Sábado(6)?
  isValidDay(dateStr) {
    const d = new Date(dateStr + 'T12:00:00');
    return d.getDay() >= 1 && d.getDay() <= 6;
  }
};
