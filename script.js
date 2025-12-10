// ============================================
// SUPABASE CONFIGURATION
// ============================================
// IMPORTANT: Replace these values with your Supabase project credentials
// 1. Go to your Supabase project dashboard
// 2. Navigate to Settings > API
// 3. Copy your Project URL and anon public key
// 4. Paste them below:

const SUPABASE_URL = 'https://jhsvgfihlayopaqupvze.supabase.co';  // Replace with your Supabase URL
const SUPABASE_KEY = 'sb_publishable_LdwR0ifYjFpxlawvyjst3A_sVmQ3QDQ';  // Replace with your Supabase anon key
// Supabase Configuration

// Initialize Supabase client
// Supabase Configuration
// استبدل هذه البيانات بمعلومات قاعدة البيانات الخاصة بك

// Initialize Supabase client
let supabase;
try {
    supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
} catch (error) {
    console.error('Error initializing Supabase client:', error);
    alert('حدث خطأ في الاتصال بقاعدة البيانات. يرجى التحقق من بيانات الاتصال.');
}

// Application State
let currentNotebookId = null;
let currentNotebookName = '';
let currentNotes = [];
let currentSortOrder = 'updated_at_desc';
let currentTagFilter = null;
let notebooks = [];
let allTags = new Set();

// DOM Elements
const notebooksList = document.getElementById('notebooks-list');
const notesList = document.getElementById('notes-list');
const selectedNotebookTitle = document.getElementById('selected-notebook-title');
const notebooksCount = document.getElementById('notebooks-count');
const notesCount = document.getElementById('notes-count');
const notebookStats = document.getElementById('notebook-stats');
const addNotebookBtn = document.getElementById('add-notebook');
const addNoteBtn = document.getElementById('add-note');
const fabAddBtn = document.getElementById('fab-add');
const noteSearchInput = document.getElementById('note-search');
const sortNotesBtn = document.getElementById('sort-notes');
const tagsContainer = document.getElementById('tags-container');

// Modal Elements
const addNotebookModal = document.getElementById('add-notebook-modal');
const addNoteModal = document.getElementById('add-note-modal');
const confirmDeleteModal = document.getElementById('confirm-delete-modal');
const newNotebookNameInput = document.getElementById('new-notebook-name');
const newNoteTitleInput = document.getElementById('new-note-title');
const newNoteContentInput = document.getElementById('new-note-content');
const newNoteTagsInput = document.getElementById('new-note-tags');
const deleteMessage = document.getElementById('delete-message');

// Delete confirmation variables
let itemToDelete = null;
let deleteType = null;

// Initialize the application
document.addEventListener('DOMContentLoaded', () => {
    if (!supabase) {
        alert('لم يتم تهيئة قاعدة البيانات. يرجى التحقق من بيانات الاتصال.');
        return;
    }
    
    loadNotebooks();
    setupEventListeners();
    setupSortButton();
});

// Set up event listeners
function setupEventListeners() {
    // Add notebook button
    addNotebookBtn.addEventListener('click', () => {
        newNotebookNameInput.value = '';
        addNotebookModal.classList.add('active');
        newNotebookNameInput.focus();
    });
    
    // FAB button
    fabAddBtn.addEventListener('click', () => {
        if (currentNotebookId) {
            newNoteTitleInput.value = '';
            newNoteContentInput.value = '';
            newNoteTagsInput.value = '';
            addNoteModal.classList.add('active');
            newNoteTitleInput.focus();
        } else {
            addNotebookModal.classList.add('active');
            newNotebookNameInput.focus();
        }
    });
    
    // Save notebook modal button
    document.getElementById('save-notebook').addEventListener('click', createNotebook);
    document.getElementById('cancel-notebook').addEventListener('click', () => {
        addNotebookModal.classList.remove('active');
    });
    
    // Add note button
    addNoteBtn.addEventListener('click', () => {
        newNoteTitleInput.value = '';
        newNoteContentInput.value = '';
        newNoteTagsInput.value = '';
        addNoteModal.classList.add('active');
        newNoteTitleInput.focus();
    });
    
    // Save note modal button
    document.getElementById('save-note').addEventListener('click', createNote);
    document.getElementById('cancel-note').addEventListener('click', () => {
        addNoteModal.classList.remove('active');
    });
    
    // Delete confirmation modal
    document.getElementById('confirm-delete').addEventListener('click', confirmDelete);
    document.getElementById('cancel-delete').addEventListener('click', () => {
        confirmDeleteModal.classList.remove('active');
        itemToDelete = null;
        deleteType = null;
    });
    
    // Search functionality
    noteSearchInput.addEventListener('input', debounce(filterNotes, 300));
    
    // Close note detail view
    document.getElementById('close-detail').addEventListener('click', () => {
        document.getElementById('note-detail').classList.remove('active');
    });
    
    // Modal close buttons
    document.querySelectorAll('.modal-close').forEach(btn => {
        btn.addEventListener('click', () => {
            btn.closest('.modal').classList.remove('active');
        });
    });
    
    // Modal close on outside click
    document.querySelectorAll('.modal-overlay').forEach(overlay => {
        overlay.addEventListener('click', () => {
            overlay.closest('.modal').classList.remove('active');
        });
    });
    
    // Enter key in modals
    newNotebookNameInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') createNotebook();
    });
    
    newNoteTitleInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            createNote();
        }
    });
    
    // Sort button
    sortNotesBtn.addEventListener('click', toggleSortOrder);
}

// Setup sort button text
function setupSortButton() {
    updateSortButtonText();
}

// Update sort button text based on current order
function updateSortButtonText() {
    let text = 'ترتيب حسب';
    let icon = 'fas fa-sort-amount-down';
    
    switch(currentSortOrder) {
        case 'created_at_desc':
            text = 'الأحدث أولاً';
            icon = 'fas fa-calendar-plus';
            break;
        case 'created_at_asc':
            text = 'الأقدم أولاً';
            icon = 'fas fa-calendar-minus';
            break;
        case 'updated_at_desc':
            text = 'آخر تحديث';
            icon = 'fas fa-history';
            break;
        case 'updated_at_asc':
            text = 'أقدم تحديث';
            icon = 'fas fa-clock';
            break;
    }
    
    sortNotesBtn.innerHTML = `<i class="${icon}"></i> ${text}`;
}

// ========== NOTEBOOK CRUD OPERATIONS ==========

// CREATE: Create a new notebook
async function createNotebook() {
    const name = newNotebookNameInput.value.trim();
    
    if (!name) {
        showToast('يرجى إدخال اسم للدفتر', 'warning');
        return;
    }
    
    try {
        const { data, error } = await supabase
            .from('notebooks')
            .insert([{ name }])
            .select();
            
        if (error) throw error;
        
        addNotebookModal.classList.remove('active');
        showToast('تم إنشاء الدفتر بنجاح', 'success');
        loadNotebooks();
        
        if (data && data.length > 0) {
            selectNotebook(data[0].id, data[0].name);
        }
    } catch (error) {
        console.error('Error creating notebook:', error);
        showToast('فشل في إنشاء الدفتر', 'error');
    }
}

// READ: Load all notebooks
async function loadNotebooks() {
    try {
        notebooksList.innerHTML = `
            <div class="loading">
                <div class="spinner"></div>
                <span>جاري تحميل الدفاتر...</span>
            </div>
        `;
        
        const { data, error } = await supabase
            .from('notebooks')
            .select('*')
            .order('created_at', { ascending: false });
            
        if (error) throw error;
        
        notebooks = data || [];
        updateNotebooksCount();
        renderNotebooks();
    } catch (error) {
        console.error('Error loading notebooks:', error);
        notebooksList.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">
                    <i class="fas fa-exclamation-circle"></i>
                </div>
                <p>حدث خطأ في تحميل الدفاتر</p>
            </div>
        `;
    }
}

// Update notebooks count
function updateNotebooksCount() {
    notebooksCount.textContent = `${notebooks.length} دفاتر`;
}

// Render notebooks in the sidebar
function renderNotebooks() {
    if (notebooks.length === 0) {
        notebooksList.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">
                    <i class="fas fa-book"></i>
                </div>
                <h3>لا توجد دفاتر</h3>
                <p>أنشئ دفترك الأول لتبدأ</p>
            </div>
        `;
        return;
    }
    
    notebooksList.innerHTML = '';
    
    notebooks.forEach(notebook => {
        const isActive = notebook.id === currentNotebookId;
        const date = formatArabicDate(notebook.created_at);
        
        const notebookElement = document.createElement('div');
        notebookElement.className = `notebook-item ${isActive ? 'active' : ''}`;
        notebookElement.dataset.id = notebook.id;
        
        notebookElement.innerHTML = `
            <div class="notebook-icon">
                <i class="fas fa-book"></i>
            </div>
            <div class="notebook-info">
                <div class="notebook-name">${escapeHtml(notebook.name)}</div>
                <div class="notebook-date">${date}</div>
            </div>
            <div class="notebook-actions">
                <button class="btn-icon edit-notebook" title="تعديل الاسم">
                    <i class="fas fa-edit"></i>
                </button>
                <button class="btn-icon danger delete-notebook" title="حذف الدفتر">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        `;
        
        // Click to select notebook
        notebookElement.addEventListener('click', (e) => {
            if (!e.target.closest('.notebook-actions')) {
                selectNotebook(notebook.id, notebook.name);
            }
        });
        
        // Edit notebook
        const editBtn = notebookElement.querySelector('.edit-notebook');
        editBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            editNotebookName(notebookElement, notebook);
        });
        
        // Delete notebook
        const deleteBtn = notebookElement.querySelector('.delete-notebook');
        deleteBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            showDeleteConfirmation('notebook', notebook.id, notebook.name);
        });
        
        notebooksList.appendChild(notebookElement);
    });
}

// UPDATE: Edit notebook name inline
function editNotebookName(element, notebook) {
    const nameElement = element.querySelector('.notebook-name');
    const originalName = notebook.name;
    
    // Create input field
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'edit-input';
    input.value = originalName;
    
    // Replace name with input
    nameElement.innerHTML = '';
    nameElement.appendChild(input);
    input.focus();
    input.select();
    
    // Create save/cancel buttons
    const editActions = document.createElement('div');
    editActions.className = 'edit-actions';
    editActions.innerHTML = `
        <button class="btn btn-gradient save-edit">
            <i class="fas fa-check"></i> حفظ
        </button>
        <button class="btn btn-outline cancel-edit">
            <i class="fas fa-times"></i> إلغاء
        </button>
    `;
    
    element.appendChild(editActions);
    
    // Save edit
    const saveBtn = editActions.querySelector('.save-edit');
    saveBtn.addEventListener('click', async () => {
        const newName = input.value.trim();
        if (!newName) {
            showToast('اسم الدفتر لا يمكن أن يكون فارغاً', 'warning');
            return;
        }
        
        if (newName === originalName) {
            cancelEdit();
            return;
        }
        
        try {
            const { error } = await supabase
                .from('notebooks')
                .update({ name: newName })
                .eq('id', notebook.id);
                
            if (error) throw error;
            
            notebook.name = newName;
            if (notebook.id === currentNotebookId) {
                currentNotebookName = newName;
                selectedNotebookTitle.textContent = currentNotebookName;
            }
            
            showToast('تم تحديث اسم الدفتر', 'success');
            cancelEdit();
            renderNotebooks();
        } catch (error) {
            console.error('Error updating notebook:', error);
            showToast('فشل في تحديث الدفتر', 'error');
        }
    });
    
    // Cancel edit
    const cancelBtn = editActions.querySelector('.cancel-edit');
    cancelBtn.addEventListener('click', cancelEdit);
    
    function cancelEdit() {
        nameElement.textContent = originalName;
        element.removeChild(editActions);
    }
    
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            saveBtn.click();
        } else if (e.key === 'Escape') {
            cancelEdit();
        }
    });
}

// DELETE: Show delete confirmation
function showDeleteConfirmation(type, id, name) {
    itemToDelete = id;
    deleteType = type;
    
    if (type === 'notebook') {
        deleteMessage.textContent = `هل أنت متأكد من حذف الدفتر "${name}"؟ سيتم حذف جميع الملاحظات الموجودة فيه أيضاً.`;
    } else if (type === 'note') {
        deleteMessage.textContent = `هل أنت متأكد من حذف الملاحظة "${name}"؟`;
    }
    
    confirmDeleteModal.classList.add('active');
}

// Confirm and execute delete
async function confirmDelete() {
    if (!itemToDelete || !deleteType) return;
    
    try {
        if (deleteType === 'notebook') {
            const { error: notesError } = await supabase
                .from('notes')
                .delete()
                .eq('notebook_id', itemToDelete);
                
            if (notesError) throw notesError;
            
            const { error: notebookError } = await supabase
                .from('notebooks')
                .delete()
                .eq('id', itemToDelete);
                
            if (notebookError) throw notebookError;
            
            if (itemToDelete === currentNotebookId) {
                currentNotebookId = null;
                currentNotebookName = '';
                selectedNotebookTitle.textContent = 'اختر دفتراً';
                notebookStats.textContent = '0 ملاحظة';
                addNoteBtn.disabled = true;
                notesList.innerHTML = `
                    <div class="empty-state">
                        <div class="empty-icon">
                            <i class="fas fa-clipboard-list"></i>
                        </div>
                        <h3>لم يتم اختيار دفتر</h3>
                        <p>اختر دفتراً من الشريط الجانبي لعرض ملاحظاته</p>
                    </div>
                `;
                document.getElementById('note-detail').classList.remove('active');
            }
            
        } else if (deleteType === 'note') {
            const { error } = await supabase
                .from('notes')
                .delete()
                .eq('id', itemToDelete);
                
            if (error) throw error;
            
            currentNotes = currentNotes.filter(note => note.id !== itemToDelete);
            renderNotes();
            document.getElementById('note-detail').classList.remove('active');
        }
        
        confirmDeleteModal.classList.remove('active');
        showToast('تم الحذف بنجاح', 'success');
        
        itemToDelete = null;
        deleteType = null;
        
        loadNotebooks();
        
    } catch (error) {
        console.error('Error deleting item:', error);
        showToast('فشل في الحذف', 'error');
    }
}

// Select a notebook to view its notes
async function selectNotebook(id, name) {
    currentNotebookId = id;
    currentNotebookName = name;
    currentTagFilter = null;
    
    selectedNotebookTitle.textContent = name;
    addNoteBtn.disabled = false;
    
    document.querySelectorAll('.notebook-item').forEach(item => {
        item.classList.remove('active');
        if (parseInt(item.dataset.id) === id) {
            item.classList.add('active');
        }
    });
    
    loadNotes();
}

// ========== NOTES CRUD OPERATIONS ==========

// CREATE: Create a new note
async function createNote() {
    const title = newNoteTitleInput.value.trim();
    const content = newNoteContentInput.value.trim();
    const tags = newNoteTagsInput.value.trim();
    
    if (!title) {
        showToast('يرجى إدخال عنوان للملاحظة', 'warning');
        return;
    }
    
    try {
        const now = new Date().toISOString();
        const { data, error } = await supabase
            .from('notes')
            .insert([{
                notebook_id: currentNotebookId,
                title,
                content,
                tags,
                created_at: now,
                updated_at: now
            }])
            .select();
            
        if (error) throw error;
        
        addNoteModal.classList.remove('active');
        showToast('تم إنشاء الملاحظة بنجاح', 'success');
        loadNotes();
        
        if (data && data.length > 0) {
            showNoteDetail(data[0]);
        }
    } catch (error) {
        console.error('Error creating note:', error);
        showToast('فشل في إنشاء الملاحظة', 'error');
    }
}

// READ: Load notes for the selected notebook
async function loadNotes() {
    if (!currentNotebookId) return;
    
    try {
        notesList.innerHTML = `
            <div class="loading">
                <div class="spinner"></div>
                <span>جاري تحميل الملاحظات...</span>
            </div>
        `;
        
        let query = supabase
            .from('notes')
            .select('*')
            .eq('notebook_id', currentNotebookId);
        
        // Apply sorting - FIXED HERE
        const [field, order] = currentSortOrder.split('_');
        const isAscending = order === 'asc';
        
        // استخدم الحقل الصحيح للتريب
        if (field === 'updated') {
            // تصحيح: استخدم updated_at بدلاً من updated
            query = query.order('updated_at', { ascending: isAscending });
        } else if (field === 'created') {
            // تصحيح: استخدم created_at بدلاً من created
            query = query.order('created_at', { ascending: isAscending });
        } else {
            query = query.order(field, { ascending: isAscending });
        }
        
        const { data, error } = await query;
            
        if (error) throw error;
        
        currentNotes = data || [];
        updateNotesCount();
        extractTagsFromNotes();
        filterNotes();
    } catch (error) {
        console.error('Error loading notes:', error);
        notesList.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">
                    <i class="fas fa-exclamation-circle"></i>
                </div>
                <p>حدث خطأ في تحميل الملاحظات</p>
            </div>
        `;
    }
}

// Update notes count
function updateNotesCount() {
    notesCount.textContent = `${currentNotes.length} ملاحظة`;
    notebookStats.textContent = `${currentNotes.length} ملاحظة`;
}

// Render notes in the main area
function renderNotes(notesToRender = currentNotes) {
    if (notesToRender.length === 0) {
        notesList.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">
                    <i class="fas fa-sticky-note"></i>
                </div>
                <h3>لا توجد ملاحظات</h3>
                <p>${noteSearchInput.value || currentTagFilter ? 'جرب تغيير البحث أو الفلتر' : 'أنشئ ملاحظتك الأولى لتبدأ'}</p>
            </div>
        `;
        return;
    }
    
    notesList.innerHTML = '';
    
    notesToRender.forEach(note => {
        const noteElement = document.createElement('div');
        noteElement.className = 'note-card slide-in-up';
        
        const contentPreview = note.content.length > 100 
            ? note.content.substring(0, 100) + '...' 
            : note.content;
        
        const createdDate = formatArabicDate(note.created_at);
        const updatedDate = formatArabicDate(note.updated_at);
        
        const tags = note.tags ? note.tags.split(',').map(tag => tag.trim()).filter(tag => tag) : [];
        
        noteElement.innerHTML = `
            <div class="note-card-header">
                <div>
                    <div class="note-title">${escapeHtml(note.title)}</div>
                    <div class="note-date">
                        <span>تاريخ الإنشاء: ${createdDate}</span>
                        <span> | </span>
                        <span>آخر تحديث: ${updatedDate}</span>
                    </div>
                </div>
                <div class="note-actions">
                    <button class="btn-icon edit-note" title="تعديل الملاحظة">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn-icon delete-note" title="حذف الملاحظة">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
            <div class="note-content">${escapeHtml(contentPreview)}</div>
            <div class="note-footer">
                <div class="note-tags">
                    ${tags.map(tag => `<span class="tag">${escapeHtml(tag)}</span>`).join('')}
                </div>
                <button class="btn btn-outline view-note" style="padding: 0.25rem 0.75rem; font-size: 0.75rem;">
                    <i class="fas fa-eye"></i>
                    عرض
                </button>
            </div>
        `;
        
        // View note button
        const viewBtn = noteElement.querySelector('.view-note');
        viewBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            showNoteDetail(note);
        });
        
        // Edit note button
        const editBtn = noteElement.querySelector('.edit-note');
        editBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            showNoteDetail(note, true);
        });
        
        // Delete note button
        const deleteBtn = noteElement.querySelector('.delete-note');
        deleteBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            showDeleteConfirmation('note', note.id, note.title);
        });
        
        // Card click to view details
        noteElement.addEventListener('click', (e) => {
            if (!e.target.closest('.btn') && !e.target.closest('.btn-icon')) {
                showNoteDetail(note);
            }
        });
        
        notesList.appendChild(noteElement);
    });
}

// Show note detail view
function showNoteDetail(note, editMode = false) {
    const detailElement = document.getElementById('note-detail');
    const detailContent = detailElement.querySelector('.detail-content');
    
    const tags = note.tags ? note.tags.split(',').map(tag => tag.trim()).filter(tag => tag) : [];
    
    if (editMode) {
        detailContent.innerHTML = `
            <div class="form-group">
                <label for="edit-note-title">عنوان الملاحظة</label>
                <input type="text" id="edit-note-title" class="input-field" value="${escapeHtml(note.title)}">
            </div>
            <div class="form-group">
                <label for="edit-note-content">المحتوى</label>
                <textarea id="edit-note-content" class="textarea-field" rows="8">${escapeHtml(note.content)}</textarea>
            </div>
            <div class="form-group">
                <label for="edit-note-tags">الوسوم</label>
                <input type="text" id="edit-note-tags" class="input-field" value="${escapeHtml(note.tags || '')}">
            </div>
            <div class="edit-actions">
                <button class="btn btn-gradient" id="save-note-detail">
                    <i class="fas fa-save"></i>
                    حفظ التعديلات
                </button>
                <button class="btn btn-outline" id="cancel-note-detail">
                    <i class="fas fa-times"></i>
                    إلغاء
                </button>
            </div>
        `;
        
        const saveBtn = detailContent.querySelector('#save-note-detail');
        const cancelBtn = detailContent.querySelector('#cancel-note-detail');
        
        saveBtn.addEventListener('click', () => updateNote(note.id));
        cancelBtn.addEventListener('click', () => showNoteDetail(note, false));
        
    } else {
        detailContent.innerHTML = `
            <h3 class="detail-title">${escapeHtml(note.title)}</h3>
            <div class="note-meta">
                <div class="meta-item">
                    <i class="fas fa-calendar-plus"></i>
                    <span>تاريخ الإنشاء: ${formatArabicDateTime(note.created_at)}</span>
                </div>
                <div class="meta-item">
                    <i class="fas fa-history"></i>
                    <span>آخر تحديث: ${formatArabicDateTime(note.updated_at)}</span>
                </div>
            </div>
            ${tags.length > 0 ? `
                <div class="note-tags-detail">
                    ${tags.map(tag => `<span class="tag">${escapeHtml(tag)}</span>`).join('')}
                </div>
            ` : ''}
            <div class="note-content-detail">
                ${escapeHtml(note.content).replace(/\n/g, '<br>')}
            </div>
            <div class="note-detail-actions">
                <button class="btn btn-gradient" id="edit-note-detail">
                    <i class="fas fa-edit"></i>
                    تعديل الملاحظة
                </button>
                <button class="btn btn-outline" id="delete-note-detail">
                    <i class="fas fa-trash"></i>
                    حذف الملاحظة
                </button>
            </div>
        `;
        
        const editBtn = detailContent.querySelector('#edit-note-detail');
        const deleteBtn = detailContent.querySelector('#delete-note-detail');
        
        editBtn.addEventListener('click', () => showNoteDetail(note, true));
        deleteBtn.addEventListener('click', () => showDeleteConfirmation('note', note.id, note.title));
    }
    
    detailElement.classList.add('active');
}

// UPDATE: Update a note
async function updateNote(noteId) {
    const title = document.getElementById('edit-note-title').value.trim();
    const content = document.getElementById('edit-note-content').value.trim();
    const tags = document.getElementById('edit-note-tags').value.trim();
    
    if (!title) {
        showToast('يرجى إدخال عنوان للملاحظة', 'warning');
        return;
    }
    
    try {
        const now = new Date().toISOString();
        const { error } = await supabase
            .from('notes')
            .update({
                title,
                content,
                tags,
                updated_at: now
            })
            .eq('id', noteId);
            
        if (error) throw error;
        
        showToast('تم تحديث الملاحظة بنجاح', 'success');
        await loadNotes();
        
        const updatedNote = currentNotes.find(note => note.id === noteId);
        if (updatedNote) {
            showNoteDetail(updatedNote, false);
        }
    } catch (error) {
        console.error('Error updating note:', error);
        showToast('فشل في تحديث الملاحظة', 'error');
    }
}

// ========== SEARCH, FILTER & SORT ==========

// Toggle sort order
function toggleSortOrder() {
    const orders = [
        'updated_at_desc',
        'updated_at_asc',
        'created_at_desc',
        'created_at_asc'
    ];
    
    const currentIndex = orders.indexOf(currentSortOrder);
    currentSortOrder = orders[(currentIndex + 1) % orders.length];
    
    updateSortButtonText();
    loadNotes();
}

// Filter notes based on search input and tag filter
function filterNotes() {
    const searchTerm = noteSearchInput.value.toLowerCase().trim();
    
    let filteredNotes = currentNotes;
    
    if (searchTerm) {
        filteredNotes = filteredNotes.filter(note => {
            const titleMatch = note.title.toLowerCase().includes(searchTerm);
            const contentMatch = note.content.toLowerCase().includes(searchTerm);
            const tagsMatch = note.tags && note.tags.toLowerCase().includes(searchTerm);
            return titleMatch || contentMatch || tagsMatch;
        });
    }
    
    if (currentTagFilter) {
        filteredNotes = filteredNotes.filter(note => {
            if (!note.tags) return false;
            const tags = note.tags.split(',').map(tag => tag.trim().toLowerCase());
            return tags.includes(currentTagFilter.toLowerCase());
        });
    }
    
    renderNotes(filteredNotes);
}

// Extract all unique tags from current notes
function extractTagsFromNotes() {
    allTags.clear();
    
    currentNotes.forEach(note => {
        if (note.tags) {
            const tags = note.tags.split(',').map(tag => tag.trim()).filter(tag => tag);
            tags.forEach(tag => allTags.add(tag));
        }
    });
    
    renderTagsFilter();
}

// Render tags filter
function renderTagsFilter() {
    tagsContainer.innerHTML = '';
    
    const allTagElement = document.createElement('span');
    allTagElement.className = `tag-filter-item ${!currentTagFilter ? 'active' : ''}`;
    allTagElement.textContent = 'الكل';
    allTagElement.addEventListener('click', () => {
        currentTagFilter = null;
        renderTagsFilter();
        filterNotes();
    });
    tagsContainer.appendChild(allTagElement);
    
    Array.from(allTags).forEach(tag => {
        const tagElement = document.createElement('span');
        tagElement.className = `tag-filter-item ${currentTagFilter === tag ? 'active' : ''}`;
        tagElement.textContent = tag;
        tagElement.addEventListener('click', () => {
            currentTagFilter = currentTagFilter === tag ? null : tag;
            renderTagsFilter();
            filterNotes();
        });
        tagsContainer.appendChild(tagElement);
    });
}

// ========== HELPER FUNCTIONS ==========

// Escape HTML to prevent XSS
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Format date in Arabic style
function formatArabicDate(dateString) {
    const date = new Date(dateString);
    const options = {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    };
    return date.toLocaleDateString('ar-SA', options);
}

function formatArabicDateTime(dateString) {
    const date = new Date(dateString);
    const options = {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    };
    return date.toLocaleDateString('ar-SA', options);
}

// Debounce function for search
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// Show toast notification
function showToast(message, type = 'info') {
    // Remove existing toast
    const existingToast = document.querySelector('.toast');
    if (existingToast) existingToast.remove();
    
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
        <div class="toast-icon">
            <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : type === 'warning' ? 'exclamation-triangle' : 'info-circle'}"></i>
        </div>
        <div class="toast-message">${message}</div>
        <button class="toast-close">
            <i class="fas fa-times"></i>
        </button>
    `;
    
    document.body.appendChild(toast);
    
    // Add toast styles
    if (!document.querySelector('#toast-styles')) {
        const style = document.createElement('style');
        style.id = 'toast-styles';
        style.textContent = `
            .toast {
                position: fixed;
                top: 20px;
                left: 20px;
                background: white;
                border-radius: var(--radius);
                padding: 1rem 1.5rem;
                display: flex;
                align-items: center;
                gap: 1rem;
                box-shadow: var(--shadow-lg);
                z-index: 9999;
                animation: slideInLeft 0.3s ease-out;
                min-width: 300px;
                border-right: 4px solid var(--primary);
            }
            .toast-success {
                border-right-color: var(--secondary);
            }
            .toast-error {
                border-right-color: var(--danger);
            }
            .toast-warning {
                border-right-color: var(--warning);
            }
            .toast-icon {
                font-size: 1.25rem;
            }
            .toast-success .toast-icon {
                color: var(--secondary);
            }
            .toast-error .toast-icon {
                color: var(--danger);
            }
            .toast-warning .toast-icon {
                color: var(--warning);
            }
            .toast-message {
                flex: 1;
                font-weight: 500;
            }
            .toast-close {
                background: none;
                border: none;
                color: var(--text-light);
                cursor: pointer;
                padding: 0.25rem;
            }
            @keyframes slideInLeft {
                from {
                    transform: translateX(-100%);
                    opacity: 0;
                }
                to {
                    transform: translateX(0);
                    opacity: 1;
                }
            }
        `;
        document.head.appendChild(style);
    }
    
    // Close button
    toast.querySelector('.toast-close').addEventListener('click', () => {
        toast.remove();
    });
    
    // Auto remove after 5 seconds
    setTimeout(() => {
        if (toast.parentNode) {
            toast.style.animation = 'slideOutLeft 0.3s ease-out forwards';
            setTimeout(() => toast.remove(), 300);
        }
    }, 5000);
}

// Add slideOutLeft animation
if (!document.querySelector('#toast-animations')) {
    const style = document.createElement('style');
    style.id = 'toast-animations';
    style.textContent = `
        @keyframes slideOutLeft {
            from {
                transform: translateX(0);
                opacity: 1;
            }
            to {
                transform: translateX(-100%);
                opacity: 0;
            }
        }
    `;
    document.head.appendChild(style);
}
/*
-- Create notebooks table
CREATE TABLE notebooks (
    id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    name TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Create notes table
CREATE TABLE notes (
    id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    notebook_id BIGINT NOT NULL REFERENCES notebooks(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    tags TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Enable Row Level Security (RLS)
ALTER TABLE notebooks ENABLE ROW LEVEL SECURITY;
ALTER TABLE notes ENABLE ROW LEVEL SECURITY;

-- Create RLS policies to allow all operations (for simplicity)
-- In production, you'd want more restrictive policies
CREATE POLICY "Allow all operations on notebooks" ON notebooks
    FOR ALL USING (true);

CREATE POLICY "Allow all operations on notes" ON notes
    FOR ALL USING (true);


*/