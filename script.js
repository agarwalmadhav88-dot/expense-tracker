// ==========================================
// 1. SUPABASE CLIENT SETUP (NEW PROJECT)
// ==========================================
const SUPABASE_URL = 'https://cvuprgavsbtdddjxcthc.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_Hcaui2dELmzuwPZh6F-zGQ_q0IN78mP';

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// DOM Elements
const totalSpentEl = document.getElementById('total-spent');
const txCountEl = document.getElementById('tx-count');
const topCategoryEl = document.getElementById('top-category');
const breakdownListEl = document.getElementById('breakdown-list');
const listEl = document.getElementById('list');
const formEl = document.getElementById('form');
const formTitleEl = document.getElementById('form-title');
const submitBtnEl = document.getElementById('submit-btn');
const cancelEditBtn = document.getElementById('cancel-edit');
const textEl = document.getElementById('text');
const amountEl = document.getElementById('amount');
const categoryEl = document.getElementById('category');
const dateEl = document.getElementById('date');
const searchEl = document.getElementById('search');
const filterCategoryEl = document.getElementById('filter-category');
const exportCsvBtn = document.getElementById('export-csv');
const clearAllBtn = document.getElementById('clear-all');
const themeToggleBtn = document.getElementById('theme-toggle');

let expenses = [];
let editingId = null;

// Set default date to today
dateEl.valueAsDate = new Date();

// Theme setup
if (localStorage.getItem('expenseTheme') === 'dark') {
    document.body.classList.add('dark');
    themeToggleBtn.textContent = '☀️';
}

themeToggleBtn.addEventListener('click', () => {
    document.body.classList.toggle('dark');
    const isDark = document.body.classList.contains('dark');
    localStorage.setItem('expenseTheme', isDark ? 'dark' : 'light');
    themeToggleBtn.textContent = isDark ? '☀️' : '🌙';
});

// ==========================================
// 2. SUPABASE DATABASE FUNCTIONS
// ==========================================

async function fetchExpenses() {
    listEl.innerHTML = `<li class="empty-state">Loading expenses...</li>`;

    const { data, error } = await supabaseClient
        .from('expenses')
        .select('*')
        .order('date', { ascending: false })
        .order('id', { ascending: false });

    if (error) {
        console.error('Error fetching expenses:', error);
        listEl.innerHTML = `<li class="empty-state">Data load nahi ho paya. Table aur permissions check karein.</li>`;
        return;
    }

    expenses = data.map(item => ({
        ...item,
        amount: parseFloat(item.amount)
    }));

    render();
}

function resetFormState() {
    editingId = null;
    formTitleEl.textContent = 'Add Expense';
    submitBtnEl.textContent = '+ Add Expense';
    cancelEditBtn.classList.add('hidden');
    textEl.value = '';
    amountEl.value = '';
    categoryEl.value = 'Food';
    dateEl.valueAsDate = new Date();
}

async function handleFormSubmit(e) {
    e.preventDefault();

    const description = textEl.value.trim();
    const amount = parseFloat(amountEl.value);
    const category = categoryEl.value;
    const date = dateEl.value;

    if (!description || isNaN(amount) || amount <= 0 || !date) return;

    submitBtnEl.disabled = true;
    submitBtnEl.textContent = editingId !== null ? 'Updating...' : 'Saving...';

    if (editingId !== null) {
        const { error } = await supabaseClient
            .from('expenses')
            .update({ description, amount, category, date })
            .eq('id', editingId);

        if (error) {
            alert('Update karne mein error aaya!');
            console.error(error);
        }
    } else {
        const { error } = await supabaseClient
            .from('expenses')
            .insert([{ description, amount, category, date }]);

        if (error) {
            alert('Expense save karne mein error aaya!');
            console.error(error);
        }
    }

    submitBtnEl.disabled = false;
    resetFormState();
    await fetchExpenses();
}

window.startEditExpense = function (id) {
    const item = expenses.find(exp => exp.id === id);
    if (!item) return;

    editingId = id;
    textEl.value = item.description;
    amountEl.value = item.amount;
    categoryEl.value = item.category;
    dateEl.value = item.date;

    formTitleEl.textContent = 'Edit Expense';
    submitBtnEl.textContent = 'Update Expense';
    cancelEditBtn.classList.remove('hidden');
    textEl.focus();
};

cancelEditBtn.addEventListener('click', resetFormState);

window.deleteExpense = async function (id) {
    if (editingId === id) resetFormState();

    const { error } = await supabaseClient
        .from('expenses')
        .delete()
        .eq('id', id);

    if (error) {
        alert('Delete karne mein error aaya!');
        console.error(error);
        return;
    }

    await fetchExpenses();
};

clearAllBtn.addEventListener('click', async () => {
    if (expenses.length === 0) return;
    if (confirm('Saare expenses database se delete karne hain?')) {
        const { error } = await supabaseClient
            .from('expenses')
            .delete()
            .not('id', 'is', null);

        if (error) {
            alert('Clear all mein error aaya!');
            console.error(error);
            return;
        }

        resetFormState();
        await fetchExpenses();
    }
});

// ==========================================
// 3. EXPORT, FILTER & UI RENDER FUNCTIONS
// ==========================================

exportCsvBtn.addEventListener('click', () => {
    if (expenses.length === 0) {
        alert('Export karne ke liye koi expense nahi hai.');
        return;
    }

    const headers = ['Date', 'Description', 'Category', 'Amount (INR)'];
    const rows = expenses.map(item => [
        item.date,
        `"${String(item.description).replace(/"/g, '""')}"`,
        item.category,
        Number(item.amount).toFixed(2)
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = `expenses_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
});

function getFilteredExpenses() {
    const queryText = searchEl.value.trim().toLowerCase();
    const selectedCategory = filterCategoryEl.value;

    return expenses.filter(item => {
        const matchesSearch = item.description.toLowerCase().includes(queryText) ||
            item.category.toLowerCase().includes(queryText);
        const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;
        return matchesSearch && matchesCategory;
    });
}

function updateSummaryAndBreakdown() {
    const total = expenses.reduce((sum, item) => sum + item.amount, 0);
    totalSpentEl.textContent = `₹${total.toFixed(2)}`;
    txCountEl.textContent = expenses.length;

    if (expenses.length === 0) {
        topCategoryEl.textContent = '-';
        breakdownListEl.innerHTML = `<p class="empty-state">Abhi koi data nahi hai.</p>`;
        return;
    }

    const categoryTotals = {};
    for (const item of expenses) {
        categoryTotals[item.category] = (categoryTotals[item.category] || 0) + item.amount;
    }

    const sortedCategories = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]);
    topCategoryEl.textContent = sortedCategories[0][0];

    breakdownListEl.innerHTML = sortedCategories.map(([cat, amount]) => {
        const percent = ((amount / total) * 100).toFixed(1);
        return `
            <div class="breakdown-item">
                <div class="breakdown-top">
                    <span>${cat}</span>
                    <span>₹${amount.toFixed(2)} (${percent}%)</span>
                </div>
                <div class="progress-bg">
                    <div class="progress-fill" style="width: ${percent}%"></div>
                </div>
            </div>
        `;
    }).join('');
}

function renderList() {
    const filtered = getFilteredExpenses();
    listEl.innerHTML = '';

    if (filtered.length === 0) {
        listEl.innerHTML = `<li class="empty-state">Koi expense nahi mila.</li>`;
        return;
    }

    filtered.forEach(item => {
        const li = document.createElement('li');
        li.className = 'tx-item';
        li.innerHTML = `
            <div>
                <div class="tx-title">${item.description}</div>
                <div class="tx-meta">${item.category} • ${item.date}</div>
            </div>
            <div class="tx-right">
                <span class="tx-amount">-₹${item.amount.toFixed(2)}</span>
                <button class="item-btn edit-btn" onclick="startEditExpense(${item.id})" title="Edit">✏️</button>
                <button class="item-btn del-btn" onclick="deleteExpense(${item.id})" title="Delete">✕</button>
            </div>
        `;
        listEl.appendChild(li);
    });
}

function render() {
    updateSummaryAndBreakdown();
    renderList();
}

formEl.addEventListener('submit', handleFormSubmit);
searchEl.addEventListener('input', renderList);
filterCategoryEl.addEventListener('change', renderList);

fetchExpenses();