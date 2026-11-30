import React from 'react';
import { balance, money } from '../utils.js';

export default function Invoice({ order, onClose }) {
    return (
        <div className="overlay">
            <div className="panel receipt" role="dialog" aria-label="Laundry invoice" aria-modal="true">
                <h2>Kaslaundary</h2>
                <p>Laundry service receipt</p>
                <hr />
                <p>{order.code}</p>
                <p>{order.customerName} · {order.customerPhone}</p>
                <p>{order.service} · {order.quantity} {order.unit} × {money(order.rate)}</p>
                {order.total > Math.round(order.quantity * order.rate) && <p>Minimum weight charge applied.</p>}
                <h2>{money(order.total)}</h2>
                {(order.payments || []).map((payment, index) => (
                    <p key={index}>Paid {money(payment.amount)} · {payment.method} · {new Date(payment.at).toLocaleDateString('id-ID')}</p>
                ))}
                <p><b>{order.payment === 'Paid' ? 'Paid in full' : `Remaining: ${money(balance(order))}`}</b></p>
                <p>Keep this order number for counter collection.</p>
                <div className="no-print">
                    <button onClick={() => window.print()}>Print / Save PDF</button>{' '}
                    <button className="secondary" onClick={onClose}>Close</button>
                </div>
            </div>
        </div>
    );
}
