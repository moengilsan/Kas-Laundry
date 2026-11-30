// Business rules confirmed with the owner of Idola Laundry (Fieldwork 2, 16 Nov 2026).
// Kept in one place so the API, seed data and tests use the same values.

// The owner accepts cash and QRIS only. Customers may pay a deposit (DP) first.
export const PAYMENT_METHODS = ['Cash', 'QRIS'];

// Minimum billable weight for kilo services. The price poster says 3 kg.
// The exact rounding rule is still to be confirmed with the owner (SRS CONF-03),
// so it can be changed with MIN_BILLABLE_KG without touching the code.
export function minimumKg() {
    const value = Number(process.env.MIN_BILLABLE_KG ?? 3);
    return Number.isFinite(value) && value >= 0 ? value : 3;
}

// Quantity the customer is charged for: kilo orders below the minimum are charged at the minimum.
export function billableQuantity(quantity, unit) {
    return unit === 'kg' ? Math.max(quantity, minimumKg()) : quantity;
}

export function orderTotal(quantity, unit, rate) {
    return Math.round(billableQuantity(quantity, unit) * rate);
}

// Indonesian mobile numbers: 08…, 628… or +628…, 10–13 digits in local form.
// Returns the number in local 08… form, or null when it is not a valid mobile number.
export function normalizePhone(value) {
    const digits = String(value ?? '').replace(/[\s.\-()]/g, '');
    const local = digits.replace(/^\+?62(?=8)/, '0');
    return /^08\d{8,11}$/.test(local) ? local : null;
}

export function validPin(pin) {
    return /^\d{4,6}$/.test(String(pin ?? ''));
}

// Works out the order changes for a payment, or returns an error message.
export function applyPayment(order, amount, method, by) {
    const value = Number(amount);
    const balance = order.total - (order.paid || 0);
    if (!PAYMENT_METHODS.includes(method)) return { error: 'Choose Cash or QRIS' };
    if (order.payment === 'Paid' || balance <= 0) return { error: 'Payment is already complete' };
    if (!Number.isInteger(value) || value <= 0) return { error: 'Enter a payment amount in whole rupiah' };
    if (value > balance) return { error: `Amount is more than the remaining balance (Rp ${balance.toLocaleString('id-ID')})` };
    const paid = (order.paid || 0) + value;
    return {
        changes: {
            paid,
            payment: paid >= order.total ? 'Paid' : 'Partial',
            method,
            payments: [...(order.payments || []), { amount: value, method, by, at: new Date().toISOString() }],
        },
    };
}
