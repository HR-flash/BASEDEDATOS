/**
 * db.js — Base de datos simulada con localStorage
 * Estructura:
 *   citascholar_users    → Array<User>
 *   citascholar_citations → Array<Citation>
 *   citascholar_session  → { userId }
 *
 * User: { id, name, email, password, institution, createdAt }
 * Citation: {
 *   id, userId, format, area, subject, title, author,
 *   year, publisher, country, institution, url, accessDate,
 *   edition, generatedText, createdAt, updatedAt
 * }
 */

const DB = (() => {

  const KEYS = {
    USERS:    'citascholar_users',
    CITES:    'citascholar_citations',
    SESSION:  'citascholar_session',
  };

  /* ---------- HELPERS ---------- */
  const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

  const load = (key) => {
    try { return JSON.parse(localStorage.getItem(key)) || []; }
    catch { return []; }
  };

  const loadObj = (key) => {
    try { return JSON.parse(localStorage.getItem(key)) || null; }
    catch { return null; }
  };

  const save = (key, data) => localStorage.setItem(key, JSON.stringify(data));

  /* ---------- USERS ---------- */
  const getUsers = () => load(KEYS.USERS);
  const saveUsers = (u) => save(KEYS.USERS, u);

  const createUser = ({ name, email, password, institution = '' }) => {
    const users = getUsers();
    if (users.find(u => u.email.toLowerCase() === email.toLowerCase())) {
      return { error: 'Ya existe una cuenta con ese correo.' };
    }
    const user = { id: uid(), name, email: email.toLowerCase(), password, institution, createdAt: new Date().toISOString() };
    saveUsers([...users, user]);
    return { user };
  };

  const loginUser = (email, password) => {
    const user = getUsers().find(u => u.email === email.toLowerCase() && u.password === password);
    if (!user) return { error: 'Correo o contraseña incorrectos.' };
    save(KEYS.SESSION, { userId: user.id });
    return { user };
  };

  const logout = () => localStorage.removeItem(KEYS.SESSION);

  const getSession = () => {
    const s = loadObj(KEYS.SESSION);
    if (!s) return null;
    return getUsers().find(u => u.id === s.userId) || null;
  };

  /* ---------- CITATIONS ---------- */
  const getCitations = () => load(KEYS.CITES);
  const saveCitations = (c) => save(KEYS.CITES, c);

  const addCitation = (data) => {
    const cits = getCitations();
    const cit = { ...data, id: uid(), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    saveCitations([cit, ...cits]);
    return cit;
  };

  const updateCitation = (id, updates) => {
    const cits = getCitations().map(c =>
      c.id === id ? { ...c, ...updates, updatedAt: new Date().toISOString() } : c
    );
    saveCitations(cits);
    return cits.find(c => c.id === id);
  };

  const deleteCitation = (id) => {
    saveCitations(getCitations().filter(c => c.id !== id));
  };

  const getUserCitations = (userId) =>
    getCitations().filter(c => c.userId === userId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const searchByTitle = (query) => {
    if (!query || query.length < 2) return [];
    const q = query.toLowerCase();
    // Unique titles that match, group by title
    const all = getCitations();
    const matched = all.filter(c => c.title.toLowerCase().includes(q));
    // Deduplicate by title
    const seen = new Set();
    return matched.filter(c => {
      if (seen.has(c.title.toLowerCase())) return false;
      seen.add(c.title.toLowerCase());
      return true;
    }).slice(0, 8);
  };

  const getCitationsByTitle = (title) =>
    getCitations().filter(c => c.title.toLowerCase() === title.toLowerCase());

  /* ---------- EXPORT DATA (for debugging) ---------- */
  const exportData = () => ({
    users: getUsers().map(u => ({ ...u, password: '***' })),
    citations: getCitations(),
    session: loadObj(KEYS.SESSION),
  });

  return {
    createUser, loginUser, logout, getSession,
    addCitation, updateCitation, deleteCitation,
    getUserCitations, searchByTitle, getCitationsByTitle,
    exportData,
  };
})();
