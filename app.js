import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
import { getFirestore, collection, addDoc, onSnapshot, query, orderBy, doc, updateDoc, setDoc } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";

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

const qTx = query(collection(db, "movimientos"), orderBy("timestamp", "desc"));
onSnapshot(qTx, (snapshot) => {
    transactions = [];
    snapshot.forEach((doc) => {
        transactions.push({ id: doc.id, ...doc.data() });
    });
    updateUI();
});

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
    let deudaTDC1 = 0; // Nu
    let deudaTDC2 = 0; // BBVA
    
    const historyList = document.getElementById('historyList');
    historyList.innerHTML = '';

    transactions.forEach(t => {
        const amount = parseFloat(t.amount);
        const cuenta = t.cuenta || 'Debito'; // Banorte es Debito en el código

        // LÓGICA DEL MOTOR CONTABLE
        if (t.type === 'Ingreso') {
            if (cuenta === 'Debito') balance += amount;
            if (cuenta === 'TDC1') deudaTDC1 -= amount; // Reembolsos
            if (cuenta === 'TDC2') deudaTDC2 -= amount;
        } else if (t.type === 'Gasto') {
            if (cuenta === 'Debito') balance -= amount;
            if (cuenta === 'TDC1') deudaTDC1 += amount;
            if (cuenta === 'TDC2') deudaTDC2 += amount;
        } else if (t.type === 'Pago Tarjeta') {
            // Pagar tarjeta quita liquidez (Banorte) y reduce la deuda
            balance -= amount;
            if (cuenta === 'TDC1') deudaTDC1 -= amount;
            if (cuenta === 'TDC2') deudaTDC2 -= amount;
        }

        // DIBUJAR EL HISTORIAL
        const li = document.createElement('li');
        li.className = 'history-item';
        const formattedAmount = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(amount);
        
        let cuentaBadgeText = '';
        if (cuenta === 'Debito') cuentaBadgeText = 'Banorte';
        else if (cuenta === 'TDC1') cuentaBadgeText = 'Nu';
        else if (cuenta === 'TDC2') cuentaBadgeText = 'BBVA';
        
        li.innerHTML = `
            <span><span class="acct-badge">${cuentaBadgeText}</span> ${t.desc}</span>
            <span class="${(t.type === 'Ingreso' || t.type === 'Pago Tarjeta') ? 'positive' : 'negative'}">
                ${t.type === 'Gasto' ? '-' : '+'}${formattedAmount}
            </span>
        `;
        historyList.appendChild(li);
    });

    // ACTUALIZAR LOS MARCADORES DE ARRIBA
    document.getElementById('balanceDisplay').innerText = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(balance);
    document.getElementById('cc1Display').innerText = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(deudaTDC1);
    document.getElementById('cc2Display').innerText = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(deudaTDC2);

    // INYECTAR LAS DEUDAS DE TARJETA COMO GASTOS FIJOS
    const ccPaymentsList = document.getElementById('ccPaymentsList');
    ccPaymentsList.innerHTML = '';
    
    if (deudaTDC1 > 0) {
        ccPaymentsList.innerHTML += `
            <div class="fixed-item" style="border-left: 4px solid #8140c2;">
                <span>Saldar Nu credito ($${deudaTDC1.toFixed(2)})</span>
                <button style="background-color: #8140c2;" onclick="window.payCreditCard('Nu credito', ${deudaTDC1}, 'TDC1')">Saldar con Banorte</button>
            </div>`;
    }
    if (deudaTDC2 > 0) {
        ccPaymentsList.innerHTML += `
            <div class="fixed-item" style="border-left: 4px solid #1c4b9b;">
                <span>Saldar bbva credito ($${deudaTDC2.toFixed(2)})</span>
                <button style="background-color: #1c4b9b;" onclick="window.payCreditCard('bbva credito', ${deudaTDC2}, 'TDC2')">Saldar con Banorte</button>
            </div>`;
    }

    // DIBUJAR GASTOS FIJOS NORMALES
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

// AGREGAR MOVIMIENTO DETECTANDO LA CUENTA
window.addTransaction = async function(type, customAmount = null, customDesc = null, customAccount = null) {
    const amount = customAmount || parseFloat(document.getElementById('amount').value);
    const desc = customDesc || document.getElementById('desc').value;
    const cuenta = customAccount || document.getElementById('accountSelect').value;

    if (!amount || !desc) {
        alert('Ingresa la cantidad y la descripción.');
        return;
    }

    await addDoc(collection(db, "movimientos"), {
        amount: amount,
        desc: desc,
        type: type,
        cuenta: cuenta,
        timestamp: Date.now()
    });

    if(!customAmount) {
        document.getElementById('amount').value = '';
        document.getElementById('desc').value = '';
    }
}

// PAGAR LA TARJETA DE CRÉDITO
window.payCreditCard = async function(cuentaLabel, amount, cuentaIdInternal) {
    if(confirm(`¿Confirmas que quieres pagar tu deuda de $${amount} de la ${cuentaLabel} con tu dinero de Banorte?`)) {
        await window.addTransaction('Pago Tarjeta', amount, `Pago total de ${cuentaLabel}`, cuentaIdInternal);
    }
}

window.payFixedExpense = async function(docId, name, amount) {
    await updateDoc(doc(db, "gastos_fijos", docId), { paid: true });
    // Por defecto, los gastos fijos se pagan con Banorte Debito
    await window.addTransaction('Gasto', amount, `Pago Fijo: ${name}`, 'Debito');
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
            name: exp.name, amount: exp.amount, paid: exp.paid, order: exp.order
        });
    }
}