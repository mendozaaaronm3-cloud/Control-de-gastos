// Importamos Firebase de Internet
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
import { getFirestore, collection, addDoc, onSnapshot, query, orderBy, doc, updateDoc, setDoc } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";

// Tus llaves exactas de Firebase
const firebaseConfig = {
  apiKey: "AIzaSyDNIOpGzsnJWSZsJNIu7x-mVM03jAyFG1g",
  authDomain: "control-de-gastos-5c18b.firebaseapp.com",
  projectId: "control-de-gastos-5c18b",
  storageBucket: "control-de-gastos-5c18b.firebasestorage.app",
  messagingSenderId: "446716336960",
  appId: "1:446716336960:web:f2b32fe88d378b4c1db8a5",
  measurementId: "G-603MSZJV63"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

let transactions = [];
let fixedExpenses = [];

// Escuchar movimientos
const qTx = query(collection(db, "movimientos"), orderBy("timestamp", "desc"));
onSnapshot(qTx, (snapshot) => {
    transactions = [];
    snapshot.forEach((doc) => {
        transactions.push({ id: doc.id, ...doc.data() });
    });
    updateUI();
});

// Escuchar gastos fijos
const qFixed = query(collection(db, "gastos_fijos"), orderBy("order", "asc"));
onSnapshot(qFixed, (snapshot) => {
    fixedExpenses = [];
    snapshot.forEach((doc) => {
        fixedExpenses.push({ id: doc.id, ...doc.data() });
    });
    if(fixedExpenses.length === 0) {
        crearGastosFijosIniciales();
    }
    updateUI();
});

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
            <button onclick="window.payFixedExpense('${exp.id}', '${exp.name}', ${exp.amount})">Pagar</button>
        `;
        fixedList.appendChild(div);
    });
}

window.addTransaction = async function(type, customAmount = null, customDesc = null) {
    const amount = customAmount || parseFloat(document.getElementById('amount').value);
    const desc = customDesc || document.getElementById('desc').value;

    if (!amount || !desc) {
        alert('Ingresa la cantidad y la descripción.');
        return;
    }

    await addDoc(collection(db, "movimientos"), {
        amount: amount,
        desc: desc,
        type: type,
        timestamp: Date.now()
    });

    if(!customAmount) {
        document.getElementById('amount').value = '';
        document.getElementById('desc').value = '';
    }
}

window.payFixedExpense = async function(docId, name, amount) {
    await updateDoc(doc(db, "gastos_fijos", docId), { paid: true });
    await window.addTransaction('Gasto', amount, `Pago Fijo: ${name}`);
}

window.resetFixedExpenses = async function() {
    if(confirm('¿Seguro que quieres reiniciar todos los pagos fijos para este mes?')) {
        fixedExpenses.forEach(async (exp) => {
            await updateDoc(doc(db, "gastos_fijos", exp.id), { paid: false });
        });
    }
}

async function crearGastosFijosIniciales() {
    const iniciales = [
        { id: "1", name: "Celular y audífonos", amount: 2020, paid: false, order: 1 },
        { id: "2", name: "Creditea (Q1)", amount: 775, paid: false, order: 2 },
        { id: "3", name: "Creditea (Q2)", amount: 775, paid: false, order: 3 },
        { id: "4", name: "Plan Telcel", amount: 464, paid: false, order: 4 },
        { id: "5", name: "Internet Oficina", amount: 125, paid: false, order: 5 },
        { id: "6", name: "Suscripciones (Disney, Spotify, iCloud)", amount: 377, paid: false, order: 6 },
        { id: "7", name: "Préstamo Nu", amount: 170, paid: false, order: 7 }
    ];

    for (const exp of iniciales) {
        await setDoc(doc(db, "gastos_fijos", exp.id), {
            name: exp.name,
            amount: exp.amount,
            paid: exp.paid,
            order: exp.order
        });
    }
}