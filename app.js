let transactions = JSON.parse(localStorage.getItem('aaron_txs')) || [];
        
const defaultFixedExpenses = [
    { id: 1, name: "Celular y audífonos", amount: 2020, paid: false },
    { id: 2, name: "Creditea (Q1)", amount: 775, paid: false },
    { id: 3, name: "Creditea (Q2)", amount: 775, paid: false },
    { id: 4, name: "Plan Telcel", amount: 464, paid: false },
    { id: 5, name: "Internet Oficina", amount: 125, paid: false },
    { id: 6, name: "Suscripciones (Disney, Spotify, iCloud)", amount: 377, paid: false },
    { id: 7, name: "Préstamo Nu", amount: 170, paid: false }
];

let fixedExpenses = JSON.parse(localStorage.getItem('aaron_fixed')) || defaultFixedExpenses;

function updateUI() {
    let balance = 0;
    const historyList = document.getElementById('historyList');
    historyList.innerHTML = '';

    transactions.forEach(t => {
        balance += t.type === 'Ingreso' ? t.amount : -t.amount;
        
        const li = document.createElement('li');
        li.className = 'history-item';
        const formattedAmount = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(t.amount);
        
        li.innerHTML = `
            <span>${t.desc}</span>
            <span class="${t.type === 'Ingreso' ? 'positive' : 'negative'}">
                ${t.type === 'Ingreso' ? '+' : '-'}${formattedAmount}
            </span>
        `;
        historyList.appendChild(li);
    });

    document.getElementById('balanceDisplay').innerText = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(balance);

    const fixedList = document.getElementById('fixedExpensesList');
    fixedList.innerHTML = '';
    
    fixedExpenses.forEach(exp => {
        const div = document.createElement('div');
        div.className = `fixed-item ${exp.paid ? 'paid' : ''}`;
        
        const formattedAmount = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(exp.amount);
        
        div.innerHTML = `
            <span>${exp.name} (${formattedAmount})</span>
            <button onclick="payFixedExpense(${exp.id})">Pagar</button>
        `;
        fixedList.appendChild(div);
    });
}

function addTransaction(type, customAmount = null, customDesc = null) {
    const amount = customAmount || parseFloat(document.getElementById('amount').value);
    const desc = customDesc || document.getElementById('desc').value;

    if (!amount || !desc) {
        alert('Ingresa la cantidad y la descripción.');
        return;
    }

    transactions.unshift({ id: Date.now(), amount, desc, type });
    localStorage.setItem('aaron_txs', JSON.stringify(transactions));
    
    if(!customAmount) {
        document.getElementById('amount').value = '';
        document.getElementById('desc').value = '';
    }
    
    updateUI();
}

function payFixedExpense(id) {
    const expense = fixedExpenses.find(e => e.id === id);
    if(expense && !expense.paid) {
        addTransaction('Gasto', expense.amount, `Pago Fijo: ${expense.name}`);
        expense.paid = true;
        localStorage.setItem('aaron_fixed', JSON.stringify(fixedExpenses));
        updateUI();
    }
}

function resetFixedExpenses() {
    if(confirm('¿Seguro que quieres reiniciar todos los pagos fijos? Haz esto solo al inicio de un nuevo mes.')) {
        fixedExpenses.forEach(e => e.paid = false);
        localStorage.setItem('aaron_fixed', JSON.stringify(fixedExpenses));
        updateUI();
    }
}

// Iniciar
updateUI();