/**
 * app.js — Lógica principal de CitaScholar
 */

/* ========== STATE ========== */
let currentUser = null;
let selectedFormat = 'APA';
let selectedSearchFormat = 'APA';
let deleteTargetId = null;

/* ========== INIT ========== */
document.addEventListener('DOMContentLoaded', () => {
  const session = DB.getSession();
  if (session) {
    currentUser = session;
    enterApp();
  }
});

/* ========== AUTH ========== */
function switchTab(tab) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));
  event.currentTarget.classList.add('active');
  document.getElementById(tab + 'Form').classList.add('active');
}

function register() {
  const name     = document.getElementById('regName').value.trim();
  const email    = document.getElementById('regEmail').value.trim();
  const password = document.getElementById('regPassword').value;
  const inst     = document.getElementById('regInstitution').value.trim();
  const errEl    = document.getElementById('registerError');

  if (!name || !email || !password) {
    showAuthError(errEl, 'Por favor completa todos los campos obligatorios.'); return;
  }
  if (password.length < 6) {
    showAuthError(errEl, 'La contraseña debe tener al menos 6 caracteres.'); return;
  }

  const res = DB.createUser({ name, email, password, institution: inst });
  if (res.error) { showAuthError(errEl, res.error); return; }

  const loginRes = DB.loginUser(email, password);
  currentUser = loginRes.user;
  enterApp();
}

function login() {
  const email    = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;
  const errEl    = document.getElementById('loginError');

  if (!email || !password) { showAuthError(errEl, 'Ingresa tu correo y contraseña.'); return; }

  const res = DB.loginUser(email, password);
  if (res.error) { showAuthError(errEl, res.error); return; }

  currentUser = res.user;
  enterApp();
}

function logout() {
  DB.logout();
  currentUser = null;
  document.getElementById('app').classList.add('hidden');
  document.getElementById('authOverlay').classList.remove('hidden');
  document.getElementById('authOverlay').classList.add('active');
  clearForm();
}

function showAuthError(el, msg) {
  el.textContent = msg;
  el.classList.remove('hidden');
  setTimeout(() => el.classList.add('hidden'), 4000);
}

function enterApp() {
  document.getElementById('authOverlay').classList.add('hidden');
  document.getElementById('authOverlay').classList.remove('active');
  document.getElementById('app').classList.remove('hidden');

  // Set user info in sidebar
  document.getElementById('userName').textContent = currentUser.name;
  document.getElementById('userInstitution').textContent = currentUser.institution || 'Sin institución';
  document.getElementById('userAvatar').textContent = currentUser.name.charAt(0).toUpperCase();

  showSection('generator');
}

/* ========== NAV ========== */
function showSection(name) {
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));

  document.getElementById(name + 'Section').classList.add('active');
  document.querySelector(`[data-section="${name}"]`)?.classList.add('active');

  if (name === 'history') renderHistory();
  if (name === 'search') {
    document.getElementById('searchResults').innerHTML = '';
    document.getElementById('globalSearch').value = '';
  }
}

/* ========== FORMAT SELECTION ========== */
function selectFormat(fmt) {
  selectedFormat = fmt;
  document.querySelectorAll('[data-format]').forEach(p => {
    p.classList.toggle('active', p.dataset.format === fmt);
  });
}

function selectSearchFormat(fmt) {
  selectedSearchFormat = fmt;
  document.querySelectorAll('[data-sfmt]').forEach(p => {
    p.classList.toggle('active', p.dataset.sfmt === fmt);
  });
  searchGlobal();
}

/* ========== CITATION GENERATORS ========== */

function formatCitation(fmt, d) {
  const url     = d.url     ? ` Recuperado de ${d.url}${d.accessDate ? ' [Acceso: ' + d.accessDate + ']' : ''}` : '';
  const edition = d.edition ? ` (${d.edition})` : '';
  const inst    = d.institution ? ` ${d.institution}.` : '';

  switch (fmt) {

    case 'APA':
      // Apellido, N. (Año). Título de la obra (edición). Editorial. URL
      return `${d.author} (${d.year}). ${d.title}${edition}. ${d.publisher}.${inst}${url}`;

    case 'IEEE':
      // [N] N. Apellido, "Título," Editorial, País, año.
      return `${d.author}, "${d.title},"${edition} ${d.publisher}, ${d.country}, ${d.year}.${inst}${url}`;

    case 'ACM':
      // Apellido, N. Año. Título. Editorial, País. DOI/URL
      return `${d.author}. ${d.year}. ${d.title}${edition}. ${d.publisher}, ${d.country}.${inst}${url}`;

    case 'Chicago':
      // Apellido, Nombre. Título. Ciudad: Editorial, año.
      return `${d.author}. ${d.title}${edition}. ${d.country}: ${d.publisher}, ${d.year}.${inst}${url}`;

    case 'Harvard':
      // Apellido, N. (año) Título, edición. Ciudad: Editorial.
      return `${d.author} (${d.year}) ${d.title}${edition}. ${d.country}: ${d.publisher}.${inst}${url}`;

    default:
      return `${d.author} (${d.year}). ${d.title}. ${d.publisher}.`;
  }
}

/* ========== GENERATE ========== */
function generateCitation() {
  const d = getFormData();
  if (!d) return;

  const text = formatCitation(selectedFormat, d);

  // Save to DB
  const editId = document.getElementById('editingId').dataset.id;
  let saved;

  if (editId) {
    saved = DB.updateCitation(editId, { ...d, format: selectedFormat, generatedText: text, userId: currentUser.id });
    document.getElementById('editingId').dataset.id = '';
    document.getElementById('editingId').classList.add('hidden');
    showToast('Cita actualizada correctamente', 'success');
  } else {
    saved = DB.addCitation({ ...d, format: selectedFormat, generatedText: text, userId: currentUser.id });
    showToast('Cita generada y guardada', 'success');
  }

  // Show result
  document.getElementById('resultFormat').textContent = selectedFormat;
  document.getElementById('resultCitation').textContent = text;
  document.getElementById('resultArea').textContent = d.area;
  document.getElementById('resultSubject').textContent = d.subject;
  document.getElementById('resultPanel').classList.remove('hidden');
  document.getElementById('resultPanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function getFormData() {
  const area      = document.getElementById('fieldArea').value;
  const subject   = document.getElementById('fieldSubject').value.trim();
  const title     = document.getElementById('fieldTitle').value.trim();
  const author    = document.getElementById('fieldAuthor').value.trim();
  const year      = document.getElementById('fieldYear').value.trim();
  const publisher = document.getElementById('fieldPublisher').value.trim();
  const country   = document.getElementById('fieldCountry').value.trim();

  if (!area || !subject || !title || !author || !year || !publisher || !country) {
    showToast('Por favor completa los campos obligatorios (*)', 'error'); return null;
  }

  return {
    area, subject, title, author, year,
    publisher, country,
    institution: document.getElementById('fieldInstitution').value.trim(),
    url:         document.getElementById('fieldUrl').value.trim(),
    accessDate:  document.getElementById('fieldAccessDate').value,
    edition:     document.getElementById('fieldEdition').value.trim(),
  };
}

function clearForm() {
  ['fieldArea','fieldSubject','fieldTitle','fieldAuthor','fieldYear',
   'fieldPublisher','fieldCountry','fieldInstitution','fieldUrl',
   'fieldAccessDate','fieldEdition'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.tagName === 'SELECT' ? el.value = '' : el.value = '';
  });
  document.getElementById('editingId').dataset.id = '';
  document.getElementById('editingId').classList.add('hidden');
  document.getElementById('resultPanel').classList.add('hidden');
  document.getElementById('titleSuggestions').classList.add('hidden');
}

function copyToClipboard() {
  const text = document.getElementById('resultCitation').textContent;
  navigator.clipboard.writeText(text).then(() => showToast('Copiado al portapapeles', 'success'));
}

/* ========== AUTOCOMPLETE SUGGESTIONS ========== */
function searchExistingCitations() {
  const query = document.getElementById('fieldTitle').value.trim();
  const box   = document.getElementById('titleSuggestions');
  if (query.length < 2) { box.classList.add('hidden'); return; }

  const results = DB.searchByTitle(query);
  if (!results.length) { box.classList.add('hidden'); return; }

  box.innerHTML = results.map(c => `
    <div class="suggestion-item" onclick="fillFromSuggestion(${JSON.stringify(c).split('"').join('&quot;')})">
      <span class="suggestion-title">${c.title}</span>
      <span class="suggestion-meta">${c.author} · ${c.year}</span>
    </div>
  `).join('');
  box.classList.remove('hidden');
}

function fillFromSuggestion(c) {
  document.getElementById('fieldTitle').value     = c.title;
  document.getElementById('fieldAuthor').value    = c.author;
  document.getElementById('fieldYear').value      = c.year;
  document.getElementById('fieldPublisher').value = c.publisher;
  document.getElementById('fieldCountry').value   = c.country;
  if (c.institution) document.getElementById('fieldInstitution').value = c.institution;
  if (c.url)         document.getElementById('fieldUrl').value         = c.url;
  if (c.edition)     document.getElementById('fieldEdition').value     = c.edition;
  document.getElementById('titleSuggestions').classList.add('hidden');
}

// Close suggestions on outside click
document.addEventListener('click', e => {
  if (!e.target.closest('.field-group')) {
    document.getElementById('titleSuggestions')?.classList.add('hidden');
  }
});

/* ========== HISTORY ========== */
function renderHistory() {
  const fmt    = document.getElementById('historyFormatFilter').value;
  const search = document.getElementById('historySearch').value.toLowerCase();
  let cits     = DB.getUserCitations(currentUser.id);

  if (fmt)    cits = cits.filter(c => c.format === fmt);
  if (search) cits = cits.filter(c => c.title.toLowerCase().includes(search) || c.author.toLowerCase().includes(search));

  const container = document.getElementById('historyList');

  if (!cits.length) {
    container.innerHTML = `
      <div class="empty-state">
        <svg viewBox="0 0 24 24"><path d="M9 12h6M9 16h6M7 8h10M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/></svg>
        <h3>Sin referencias</h3>
        <p>Tus citas generadas aparecerán aquí.</p>
      </div>`;
    return;
  }

  container.innerHTML = cits.map(c => buildCard(c, true)).join('');
}

/* ========== GLOBAL SEARCH ========== */
function searchGlobal() {
  const query = document.getElementById('globalSearch').value.trim();
  const container = document.getElementById('searchResults');

  if (query.length < 2) { container.innerHTML = ''; return; }

  const allByTitle = DB.getCitationsByTitle(query);

  if (!allByTitle.length) {
    // Partial match
    const partial = DB.searchByTitle(query).flatMap(c =>
      DB.getCitationsByTitle(c.title).filter(x => x.format === selectedSearchFormat)
    );
    if (!partial.length) {
      container.innerHTML = `<div class="empty-state"><h3>Sin resultados</h3><p>No se encontraron referencias con ese título.</p></div>`;
      return;
    }
    renderSearchResults(partial);
    return;
  }

  const filtered = allByTitle.filter(c => c.format === selectedSearchFormat);
  if (!filtered.length) {
    container.innerHTML = `<div class="empty-state"><h3>Sin resultados en ${selectedSearchFormat}</h3><p>Este libro existe en otros formatos. Cambia el formato para verlo.</p></div>`;
    return;
  }
  renderSearchResults(filtered);
}

function renderSearchResults(cits) {
  document.getElementById('searchResults').innerHTML = cits.map(c => buildCard(c, false)).join('');
}

/* ========== CARD BUILDER ========== */
function buildCard(c, isOwned) {
  const date = new Date(c.createdAt).toLocaleDateString('es-MX', { day:'2-digit', month:'short', year:'numeric' });
  const editBtn  = isOwned ? `<button class="icon-btn" onclick="editCitation('${c.id}')" title="Editar">
    <svg viewBox="0 0 24 24"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4Z"/></svg>
  </button>` : '';
  const delBtn   = isOwned ? `<button class="icon-btn" onclick="openDeleteModal('${c.id}')" title="Eliminar">
    <svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>
  </button>` : '';
  const copyBtn  = `<button class="icon-btn" onclick="copyCard('${c.id}')" title="Copiar">
    <svg viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
  </button>`;

  return `
  <div class="citation-card" id="card-${c.id}">
    <div class="card-header">
      <div>
        <div class="card-title">${c.title}</div>
        <div class="card-meta" style="margin-top:0.35rem">
          <span class="card-badge">${c.format}</span>
          <span class="card-tag">${c.area}</span>
          <span class="card-tag">${c.subject}</span>
        </div>
      </div>
      <div class="card-actions">${copyBtn}${editBtn}${delBtn}</div>
    </div>
    <div class="card-citation">${c.generatedText}</div>
    <div class="card-info">
      <span>✍️ ${c.author}</span>
      <span>📅 ${c.year}</span>
      <span>📁 Generada: ${date}</span>
      ${c.url ? `<span>🔗 <a href="${c.url}" target="_blank" style="color:var(--accent)">Ver fuente</a></span>` : ''}
    </div>
  </div>`;
}

/* ========== EDIT ========== */
function editCitation(id) {
  const cits = DB.getUserCitations(currentUser.id);
  const c    = cits.find(x => x.id === id);
  if (!c) return;

  showSection('generator');

  document.getElementById('fieldArea').value        = c.area;
  document.getElementById('fieldSubject').value     = c.subject;
  document.getElementById('fieldTitle').value       = c.title;
  document.getElementById('fieldAuthor').value      = c.author;
  document.getElementById('fieldYear').value        = c.year;
  document.getElementById('fieldPublisher').value   = c.publisher;
  document.getElementById('fieldCountry').value     = c.country;
  document.getElementById('fieldInstitution').value = c.institution || '';
  document.getElementById('fieldUrl').value         = c.url || '';
  document.getElementById('fieldAccessDate').value  = c.accessDate || '';
  document.getElementById('fieldEdition').value     = c.edition || '';

  selectFormat(c.format);

  const editIdEl = document.getElementById('editingId');
  editIdEl.dataset.id = id;
  editIdEl.classList.remove('hidden');

  document.querySelector('.citation-form').scrollIntoView({ behavior: 'smooth' });
}

/* ========== DELETE ========== */
function openDeleteModal(id) {
  deleteTargetId = id;
  document.getElementById('deleteModal').classList.remove('hidden');
}
function closeDeleteModal() {
  deleteTargetId = null;
  document.getElementById('deleteModal').classList.add('hidden');
}
function confirmDelete() {
  if (!deleteTargetId) return;
  DB.deleteCitation(deleteTargetId);
  document.getElementById('card-' + deleteTargetId)?.remove();
  closeDeleteModal();
  showToast('Referencia eliminada', 'success');

  // If history list empty, re-render
  if (!document.querySelector('.citation-card')) renderHistory();
}

/* ========== COPY CARD ========== */
function copyCard(id) {
  const cits = DB.getCitationsByTitle('');
  // search in all user citations + global
  const allCits = [...DB.getUserCitations(currentUser?.id || ''), ...DB.searchByTitle('').flatMap(c => DB.getCitationsByTitle(c.title))];
  const c = allCits.find(x => x.id === id);
  if (c) {
    navigator.clipboard.writeText(c.generatedText).then(() => showToast('Copiado al portapapeles', 'success'));
  }
}

/* ========== TOAST ========== */
let toastTimer;
function showToast(msg, type = '') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'toast' + (type ? ' ' + type : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 3000);
}
