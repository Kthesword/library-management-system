/* ===== LibraVault - Library Management System ===== */

// State
let books = JSON.parse(localStorage.getItem('lv_books') || '[]');
let members = JSON.parse(localStorage.getItem('lv_members') || '[]');
let logs = JSON.parse(localStorage.getItem('lv_logs') || '[]');
let activeTab = 'books';
let bookFilter = 'all';
let chatOpen = false;
let chatMessages = [];

// DOM
const $ = id => document.getElementById(id);
const bookList = $('bookList');
const memberList = $('memberList');
const actionLog = $('actionLog');
const toast = $('toast');
const chatFab = $('chatFab');
const chatWindow = $('chatWindow');
const chatBody = $('chatBody');
const chatInput = $('chatInput');

// Persist
const save = () => {
  localStorage.setItem('lv_books', JSON.stringify(books));
  localStorage.setItem('lv_members', JSON.stringify(members));
  localStorage.setItem('lv_logs', JSON.stringify(logs));
};

// Toast
function showToast(msg, isError = false) {
  toast.textContent = msg;
  toast.className = 'toast show' + (isError ? ' error' : '');
  setTimeout(() => toast.className = 'toast', 2600);
}

// Tabs
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('tab-' + btn.dataset.tab).classList.add('active');
    activeTab = btn.dataset.tab;
  });
});

// Nav stats
function updateStats() {
  $('bookCount').textContent = books.length + ' Books';
  $('memberCount').textContent = members.length + ' Members';
}

// ===== BOOKS =====
function addBook() {
  const id = $('bookId').value.trim();
  const title = $('bookTitle').value.trim();
  const author = $('bookAuthor').value.trim();
  if (!id || !title || !author) return showToast('All fields required', true);
  if (books.find(b => b.id === id)) return showToast('Book ID already exists', true);
  books.push({ id, title, author, status: 'Available' });
  save(); renderBooks(); updateStats();
  $('bookId').value = ''; $('bookTitle').value = ''; $('bookAuthor').value = '';
  showToast(`"${title}" added to library`);
}

function removeBook(id) {
  const book = books.find(b => b.id === id);
  if (!book) return;
  if (book.status === 'Borrowed') return showToast('Cannot remove a borrowed book', true);
  books = books.filter(b => b.id !== id);
  save(); renderBooks(); updateStats();
  showToast(`"${book.title}" removed`);
}

function setBookFilter(f) {
  bookFilter = f;
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  document.querySelector(`.filter-btn[onclick*="${f}"]`).classList.add('active');
  renderBooks();
}

function renderBooks() {
  let list = books;
  if (bookFilter === 'available') list = books.filter(b => b.status === 'Available');
  if (bookFilter === 'borrowed') list = books.filter(b => b.status === 'Borrowed');
  $('filterCount').textContent = list.length + ' shown';

  if (!list.length) {
    bookList.innerHTML = '<div class="empty">📚 No books found</div>';
    return;
  }
  bookList.innerHTML = list.map(b => `
    <div class="item-card">
      <div class="item-icon book">📖</div>
      <div class="item-info">
        <h4>${esc(b.title)}</h4>
        <p>by ${esc(b.author)} · ID: ${esc(b.id)}</p>
      </div>
      <span class="item-badge ${b.status === 'Available' ? 'badge-available' : 'badge-borrowed'}">${b.status}</span>
      <div class="item-actions">
        <button class="act-btn" onclick="removeBook('${esc(b.id)}')" title="Remove">✕</button>
      </div>
    </div>
  `).join('');
}

// ===== MEMBERS =====
function addMember() {
  const id = $('memberId').value.trim();
  const name = $('memberName').value.trim();
  if (!id || !name) return showToast('All fields required', true);
  if (members.find(m => m.id === id)) return showToast('Member ID already exists', true);
  members.push({ id, name, borrowedBooks: [] });
  save(); renderMembers(); updateStats();
  $('memberId').value = ''; $('memberName').value = '';
  showToast(`${name} registered`);
}

function renderMembers() {
  if (!members.length) {
    memberList.innerHTML = '<div class="empty">👤 No members registered</div>';
    return;
  }
  memberList.innerHTML = members.map(m => `
    <div class="item-card">
      <div class="item-icon member">👤</div>
      <div class="item-info">
        <h4>${esc(m.name)}</h4>
        <p>ID: ${esc(m.id)} · ${m.borrowedBooks.length} book${m.borrowedBooks.length !== 1 ? 's' : ''} borrowed</p>
      </div>
    </div>
  `).join('');
}

// ===== BORROW / RETURN =====
function borrowBook() {
  const bookId = $('borrowBookId').value.trim();
  const memberId = $('borrowMemberId').value.trim();
  if (!bookId || !memberId) return showToast('Both IDs required', true);
  const book = books.find(b => b.id === bookId);
  const member = members.find(m => m.id === memberId);
  if (!book) return showToast('Book not found', true);
  if (!member) return showToast('Member not found', true);
  if (book.status === 'Borrowed') return showToast('Book already borrowed', true);
  book.status = 'Borrowed';
  member.borrowedBooks.push({ id: book.id, title: book.title });
  const entry = { type: 'borrow', book: book.title, member: member.name, time: new Date().toLocaleString() };
  logs.unshift(entry);
  save(); renderBooks(); renderMembers(); renderLogs();
  $('borrowBookId').value = ''; $('borrowMemberId').value = '';
  showToast(`"${book.title}" borrowed by ${member.name}`);
}

function returnBook() {
  const bookId = $('returnBookId').value.trim();
  const memberId = $('returnMemberId').value.trim();
  if (!bookId || !memberId) return showToast('Both IDs required', true);
  const book = books.find(b => b.id === bookId);
  const member = members.find(m => m.id === memberId);
  if (!book) return showToast('Book not found', true);
  if (!member) return showToast('Member not found', true);
  if (book.status === 'Available') return showToast('Book is not borrowed', true);
  const idx = member.borrowedBooks.findIndex(b => b.id === bookId);
  if (idx === -1) return showToast('This member did not borrow this book', true);
  book.status = 'Available';
  member.borrowedBooks.splice(idx, 1);
  const entry = { type: 'return', book: book.title, member: member.name, time: new Date().toLocaleString() };
  logs.unshift(entry);
  save(); renderBooks(); renderMembers(); renderLogs();
  $('returnBookId').value = ''; $('returnMemberId').value = '';
  showToast(`"${book.title}" returned by ${member.name}`);
}

function renderLogs() {
  if (!logs.length) {
    actionLog.innerHTML = '<div class="empty">📋 No activity yet</div>';
    return;
  }
  actionLog.innerHTML = logs.slice(0, 20).map(l => `
    <div class="item-card">
      <div class="item-icon log">${l.type === 'borrow' ? '📤' : '📥'}</div>
      <div class="item-info">
        <h4>${l.type === 'borrow' ? 'Borrowed' : 'Returned'}: ${esc(l.book)}</h4>
        <p>by ${esc(l.member)} · ${l.time}</p>
      </div>
    </div>
  `).join('');
}

// ===== CHAT =====
const KNOWLEDGE = [
  { keys: ['hello','hi','hey','greet'], answer: 'Hello! I\'m the LibraVault assistant. I can help with managing books, members, borrowing, returning, and library concepts. Ask me anything!' },
  { keys: ['add','book','new book'], answer: 'To add a book, go to the Books tab, fill in the Book ID, Title, and Author fields, then click "+ Add Book". Each book must have a unique ID.' },
  { keys: ['member','register','sign up'], answer: 'To register a member, switch to the Members tab, enter their ID and Name, then click "+ Register". Members can then borrow books from the library.' },
  { keys: ['borrow','checkout','lend'], answer: 'To borrow a book: go to the Borrow/Return tab, enter the Book ID and Member ID, then click "Borrow". The book must be Available and the member must be registered.' },
  { keys: ['return','give back','check in'], answer: 'To return a book: go to the Borrow/Return tab, enter the Book ID and Member ID in the Return section, then click "Return". The book status will change back to Available.' },
  { keys: ['filter','search','find','available','borrowed'], answer: 'Use the filter buttons (All / Available / Borrowed) in the Books tab to quickly filter books by their status. The count badge shows how many books match.' },
  { keys: ['remove','delete','discard'], answer: 'Click the ✕ button on any book card to remove it. Note: borrowed books cannot be removed — they must be returned first.' },
  { keys: ['storage','data','save','persist'], answer: 'All data is stored in your browser\'s localStorage. It persists across page reloads but is specific to this browser. Clearing browser data will reset the library.' },
  { keys: ['library','system','about','what'], answer: 'LibraVault is a modern library management system. It supports adding/removing books, registering members, borrowing/returning books, filtering, and activity logging — all with a glass morphism UI.' },
  { keys: ['glass','design','ui','theme'], answer: 'LibraVault uses a glass morphism design with emerald/cyan colors, backdrop blur effects, and smooth animations. The dark theme reduces eye strain while keeping the interface elegant.' },
  { keys: ['log','history','activity','recent'], answer: 'The Borrow/Return tab shows a log of recent activities. Each borrow and return action is logged with the book title, member name, and timestamp.' },
  { keys: ['help','feature','can you','what can'], answer: 'I can help with: adding/removing books, registering members, borrowing & returning, filtering books, understanding the activity log, and general library management tips!' },
  { keys: ['a2sv','project','go','golang'], answer: 'LibraVault is built as part of the A2SV Projects collection. The backend logic is inspired by the Go-based library management system with Book and Member models.' },
  { keys: ['id','unique','duplicate'], answer: 'Both Book IDs and Member IDs must be unique. The system prevents duplicates — if you try to add a book or member with an existing ID, you\'ll see an error.' },
  { keys: ['status','available','state'], answer: 'Books have two statuses: "Available" (can be borrowed) and "Borrowed" (currently checked out by a member). The status updates automatically with borrow/return actions.' },
];

const SUGGESTED = [
  'How do I add a book?',
  'How to borrow a book?',
  'What is LibraVault?',
  'How does filtering work?',
];

function toggleChat() {
  chatOpen = !chatOpen;
  chatWindow.style.display = chatOpen ? 'flex' : 'none';
  if (chatOpen && !chatMessages.length) {
    chatMessages.push({ role: 'bot', text: 'Welcome to LibraVault! 📚 I can help you manage your library. What would you like to know?' });
    renderChat();
  }
}

function sendChat(text) {
  const msg = (text || chatInput.value).trim();
  if (!msg) return;
  chatInput.value = '';
  chatMessages.push({ role: 'user', text: msg });
  const reply = getAnswer(msg);
  chatMessages.push({ role: 'bot', text: reply });
  renderChat();
}

function getAnswer(q) {
  const low = q.toLowerCase();
  let best = null, bestScore = 0;
  for (const item of KNOWLEDGE) {
    let score = 0;
    for (const k of item.keys) {
      if (low.includes(k)) score += k.length;
    }
    if (score > bestScore) { bestScore = score; best = item; }
  }
  if (best && bestScore >= 2) return best.answer;

  // Dynamic answers
  if (low.includes('how many book')) return `The library currently has ${books.length} book${books.length !== 1 ? 's' : ''} (${books.filter(b=>b.status==='Available').length} available, ${books.filter(b=>b.status==='Borrowed').length} borrowed).`;
  if (low.includes('how many member')) return `There are ${members.length} registered member${members.length !== 1 ? 's' : ''}.`;

  return 'I\'m not sure about that. Try asking about adding books, registering members, borrowing, returning, or filtering. Type "help" for a full list of features!';
}

function renderChat() {
  chatBody.innerHTML = chatMessages.map(m =>
    `<div class="chat-msg ${m.role === 'bot' ? 'msg-bot' : 'msg-user'}">${esc(m.text)}</div>`
  ).join('');
  chatBody.scrollTop = chatBody.scrollHeight;

  $('chatSuggestions').innerHTML = SUGGESTED.map(s =>
    `<button onclick="sendChat('${s}')">${s}</button>`
  ).join('');
}

chatInput.addEventListener('keydown', e => { if (e.key === 'Enter') sendChat(); });

// Escape HTML
function esc(s) { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

// Init
renderBooks(); renderMembers(); renderLogs(); updateStats();
