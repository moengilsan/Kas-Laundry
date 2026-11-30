export const ORDER_STATES = [
    'Received',
    'Washing',
    'Drying',
    'Finishing',
    'Ready',
    'Collected',
];

// The owner accepts cash and QRIS only (Fieldwork 2).
export const PAYMENT_METHODS = ['Cash', 'QRIS'];

export function balance(order) {
    return Math.max(0, (order.total || 0) - (order.paid || 0));
}

// Kilo orders below the minimum weight are charged at the minimum (server rule, see /api/config).
export function estimate(quantity, service, minimumKg) {
    if (!service) return 0;
    const billable = service.unit === 'kg' ? Math.max(Number(quantity) || 0, minimumKg) : Number(quantity) || 0;
    return Math.round(billable * service.price);
}

export function money(amount) {
    return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(amount || 0);
}

export function formValues(form) {
    return Object.fromEntries(new FormData(form));
}

export function readSession() {
    try {
        return JSON.parse(sessionStorage.getItem('kas-session'));
    } catch {
        return null;
    }
}

export function emptyData() {
    return {
        orders: [],
        services: [],
        workers: [],
        attendance: [],
        expenses: [],
        supplies: [],
        customers: [],
        config: { minimumKg: 3, paymentMethods: PAYMENT_METHODS },
    };
}
