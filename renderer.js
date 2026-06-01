const snippetList = document.getElementById('snippet-list');
const emptyState = document.getElementById('empty-state');
const toast = document.getElementById('toast');
const addBtn = document.getElementById('add-btn');
const sortAlphaBtn = document.getElementById('sort-alpha-btn');
const editor = document.getElementById('editor');
const editorForm = document.getElementById('editor-form');
const editorTitle = document.getElementById('editor-title');
const labelInput = document.getElementById('label-input');
const textInput = document.getElementById('text-input');
const encryptedInput = document.getElementById('encrypted-input');
const encryptionNote = document.getElementById('encryption-note');
const deleteBtn = document.getElementById('delete-btn');

let snippets = [];
let editingId = null;
let toastTimer = null;
let dragId = null;

async function init() {
  const encryptionAvailable = await window.clickCopy.isEncryptionAvailable();
  if (!encryptionAvailable) {
    encryptedInput.disabled = true;
    encryptionNote.textContent =
      'OS encryption is unavailable here. Snippets will be stored as plain text on disk.';
    encryptionNote.classList.remove('hidden');
  }

  await refresh();
  bindEvents();
}

function bindEvents() {
  addBtn.addEventListener('click', () => openEditor());
  sortAlphaBtn.addEventListener('click', onSortAlpha);
  deleteBtn.addEventListener('click', onDelete);

  editorForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    await saveEditor();
  });

  document.querySelectorAll('[data-close]').forEach((button) => {
    button.addEventListener('click', () => editor.close());
  });

  snippetList.addEventListener('dragover', onDragOver);
  snippetList.addEventListener('drop', onDrop);
}

async function refresh() {
  snippets = await window.clickCopy.listSnippets();
  renderGrid();
}

function renderGrid() {
  snippetList.innerHTML = '';

  if (snippets.length === 0) {
    emptyState.classList.remove('hidden');
    return;
  }

  emptyState.classList.add('hidden');

  for (const snippet of snippets) {
    const row = document.createElement('div');
    row.className = 'snippet-row';
    row.dataset.id = snippet.id;
    row.title = snippet.encrypted ? snippet.label : `${snippet.label} — ${snippet.preview || ''}`;

    row.innerHTML = `
      <span class="snippet-drag" draggable="true" aria-label="Drag to reorder" title="Drag to reorder">⠿</span>
      <button type="button" class="snippet-copy">
        <span class="snippet-label">${escapeHtml(snippet.label)}</span>
        <span class="snippet-preview">${escapeHtml(snippet.preview || '')}</span>
        ${snippet.encrypted ? '<span class="snippet-badge">enc</span>' : ''}
      </button>
      <button type="button" class="snippet-edit">edit</button>
    `;

    const dragHandle = row.querySelector('.snippet-drag');
    const copyBtn = row.querySelector('.snippet-copy');
    const editBtn = row.querySelector('.snippet-edit');

    dragHandle.addEventListener('dragstart', (event) => {
      dragId = snippet.id;
      row.classList.add('dragging');
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', snippet.id);
    });

    dragHandle.addEventListener('dragend', () => {
      dragId = null;
      row.classList.remove('dragging');
      snippetList.querySelectorAll('.snippet-row').forEach((item) => {
        item.classList.remove('drag-over');
      });
    });

    copyBtn.addEventListener('click', () => copySnippet(snippet.id, row));
    editBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      openEditor(snippet.id);
    });

    snippetList.appendChild(row);
  }
}

function onDragOver(event) {
  event.preventDefault();
  event.dataTransfer.dropEffect = 'move';

  const target = event.target.closest('.snippet-row');
  if (!target || target.dataset.id === dragId) {
    return;
  }

  snippetList.querySelectorAll('.snippet-row').forEach((row) => {
    row.classList.toggle('drag-over', row === target);
  });

  const draggingRow = snippetList.querySelector('.snippet-row.dragging');
  if (!draggingRow) {
    return;
  }

  const targetRect = target.getBoundingClientRect();
  const after = event.clientY > targetRect.top + targetRect.height / 2;
  snippetList.insertBefore(draggingRow, after ? target.nextSibling : target);
}

async function onDrop(event) {
  event.preventDefault();
  snippetList.querySelectorAll('.snippet-row').forEach((row) => {
    row.classList.remove('drag-over');
  });

  const orderedIds = [...snippetList.querySelectorAll('.snippet-row')].map((row) => row.dataset.id);
  snippets = await window.clickCopy.reorderSnippets(orderedIds);
  renderGrid();
  showToast('Order saved');
}

async function copySnippet(id, row) {
  await window.clickCopy.copySnippet(id);
  row.classList.add('copied');
  showToast('Copied to clipboard');
  setTimeout(() => row.classList.remove('copied'), 700);
}

async function onSortAlpha() {
  snippets = await window.clickCopy.sortAlpha();
  renderGrid();
  showToast('Sorted A–Z');
}

async function openEditor(id = null) {
  editingId = id;
  editorTitle.textContent = id ? 'Edit snippet' : 'Add snippet';
  deleteBtn.classList.toggle('hidden', !id);

  if (id) {
    const snippet = await window.clickCopy.getSnippet(id);
    labelInput.value = snippet.label;
    textInput.value = snippet.text;
    encryptedInput.checked = snippet.encrypted;
  } else {
    labelInput.value = '';
    textInput.value = '';
    encryptedInput.checked = false;
  }

  editor.showModal();
  labelInput.focus();
}

async function saveEditor() {
  const payload = {
    id: editingId,
    label: labelInput.value.trim(),
    text: textInput.value,
    encrypted: encryptedInput.checked,
  };

  if (!payload.label || !payload.text) {
    return;
  }

  snippets = await window.clickCopy.saveSnippet(payload);
  editor.close();
  renderGrid();
  showToast(editingId ? 'Snippet updated' : 'Snippet added');
  editingId = null;
}

async function onDelete() {
  if (!editingId) {
    return;
  }
  snippets = await window.clickCopy.deleteSnippet(editingId);
  editor.close();
  renderGrid();
  showToast('Snippet deleted');
  editingId = null;
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add('hidden'), 1400);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

init();
