// ============================================================
// VITALIS – Reglas de Negocio
// Los datos se almacenan en Firebase Firestore.
// Este archivo contiene SOLO la lógica de validación.
// ============================================================

const Rules = {
  HOURS: [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18], // 7am–6pm (sesión 1h, termina máx 7pm)
  MAX_PER_DAY:  1,
  MAX_PER_WEEK: 4,
  MAX_PER_SLOT: 5,  // ← Máximo 5 personas por hora

  // ── Contadores ──────────────────────────────────────────
  // Cuántas personas reservaron este slot (recibe el array ya cargado)
  slotCount(apts, dateStr, hour) {
    return apts.filter(a =>
      a.date === dateStr && a.hour === hour && a.status !== 'cancelled'
    ).length;
  },

  // ¿El slot está lleno (5/5)?
  slotFull(apts, dateStr, hour) {
    return this.slotCount(apts, dateStr, hour) >= this.MAX_PER_SLOT;
  },

  // Citas activas del usuario en una semana ISO
  userWeekCount(apts, userId, isoWeek) {
    return apts.filter(a =>
      a.userId === userId && a.isoWeek === isoWeek && a.status !== 'cancelled'
    ).length;
  },

  // ¿El usuario ya tiene cita ese día?
  userHasAppointmentOnDate(apts, userId, dateStr) {
    return apts.some(a =>
      a.userId === userId && a.date === dateStr && a.status !== 'cancelled'
    );
  },

  // ── Tiempo ──────────────────────────────────────────────
  // ¿Este slot ya pasó? (no se puede reservar)
  isPastSlot(dateStr, hour) {
    const now   = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
    if (dateStr < today) return true;
    if (dateStr === today && hour <= now.getHours()) return true;
    return false;
  },

  // Semana ISO (YYYY-WNN)
  getISOWeek(dateStr) {
    const d    = new Date(dateStr + 'T12:00:00');
    const jan1 = new Date(d.getFullYear(), 0, 1);
    const week = Math.ceil(((d - jan1) / 86400000 + jan1.getDay() + 1) / 7);
    return `${d.getFullYear()}-W${String(week).padStart(2, '0')}`;
  },

  // ¿Es Lunes(1)–Sábado(6)?
  isValidDay(dateStr) {
    const d = new Date(dateStr + 'T12:00:00');
    return d.getDay() >= 1 && d.getDay() <= 6;
  }
};
