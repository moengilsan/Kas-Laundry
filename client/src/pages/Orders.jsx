import React, { useState } from 'react';
import { balance, money, ORDER_STATES, PAYMENT_METHODS } from '../utils.js';
import Invoice from '../components/Invoice.jsx';

export default function Orders({ orders, workers, isDaily, mutate }) {
    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState('All');
    const [invoiceId, setInvoiceId] = useState(null);
    const invoice = orders.find((order) => order._id === invoiceId);

    const filteredOrders = orders.filter((order) => {
        const matchesStatus = filter === 'All' || order.status === filter;
        const text = [order.code, order.customerName, order.customerPhone, order.service].join(' ').toLowerCase();
        return matchesStatus && text.includes(search.toLowerCase());
    });

    function updateOrder(order, changes) {
        return mutate(`/orders/${order._id}`, 'PATCH', changes);
    }

    function recordPayment(order) {
        return async (event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            await updateOrder(order, { amount: Number(form.get('amount')), method: form.get('method') });
        };
    }

    return (
        <div className="panel">
            <div className="toolbar">
                <input aria-label="Search orders" placeholder="Search orders" value={search}
                    onChange={(event) => setSearch(event.target.value)} />
                <select aria-label="Order status" value={filter} onChange={(event) => setFilter(event.target.value)}>
                    {['All', ...ORDER_STATES].map((status) => <option key={status}>{status}</option>)}
                </select>
            </div>
            <div className="scroll">
                <table className="cards">
                    <thead>
                        <tr>
                            <th>Order</th>
                            {!isDaily && <th>Customer</th>}
                            <th>Service</th><th>Status</th>
                            {!isDaily && <><th>Payment</th><th>Assigned</th></>}
                            <th>Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredOrders.map((order) => {
                            const nextStatus = ORDER_STATES[ORDER_STATES.indexOf(order.status) + 1];
                            const canAdvance = nextStatus && (!isDaily || nextStatus !== 'Collected');
                            return (
                                <tr key={order._id}>
                                    <td data-label="Order"><b>{order.code}</b></td>
                                    {!isDaily && <td data-label="Customer">{order.customerName}<small>{order.customerPhone}</small></td>}
                                    <td data-label="Service">
                                        {order.service}
                                        <small>{order.quantity} {order.unit}{!isDaily && ` · ${money(order.total)}`}</small>
                                        {order.notes && <small>{order.notes}</small>}
                                    </td>
                                    <td data-label="Status"><span className="pill">{order.status}</span></td>
                                    {!isDaily && (
                                        <>
                                            <td data-label="Payment">
                                                {order.payment === 'Paid' ? (
                                                    <>Paid<small>{(order.payments || []).map((p) => `${money(p.amount)} ${p.method}`).join(' + ') || order.method}</small></>
                                                ) : (
                                                    <form className="pay" onSubmit={recordPayment(order)}>
                                                        <small>{order.payment === 'Partial' ? `Paid ${money(order.paid)} · ` : ''}Due {money(balance(order))}</small>
                                                        <input aria-label={`Amount for ${order.code}`} name="amount" type="number" min="1"
                                                            max={balance(order)} step="1" defaultValue={balance(order)} required />
                                                        <select aria-label={`Method for ${order.code}`} name="method">
                                                            {PAYMENT_METHODS.map((method) => <option key={method}>{method}</option>)}
                                                        </select>
                                                        <button className="small">Record payment</button>
                                                    </form>
                                                )}
                                            </td>
                                            <td data-label="Assigned">
                                                <select aria-label={`Worker for ${order.code}`} value={order.assigned || ''}
                                                    onChange={(event) => updateOrder(order, { assigned: event.target.value })}>
                                                    <option value="">Unassigned</option>
                                                    {workers.map((worker) => <option key={worker._id} value={worker._id}>{worker.name}</option>)}
                                                </select>
                                            </td>
                                        </>
                                    )}
                                    <td data-label="Action">
                                        {canAdvance && (
                                            <button className="small" disabled={nextStatus === 'Collected' && order.payment !== 'Paid'}
                                                onClick={() => updateOrder(order, { status: nextStatus })}>
                                                Mark {nextStatus}
                                            </button>
                                        )}
                                        {!isDaily && <button className="small secondary" onClick={() => setInvoiceId(order._id)}>Invoice</button>}
                                    </td>
                                </tr>
                            );
                        })}
                        {!filteredOrders.length && <tr><td colSpan={isDaily ? 4 : 7}>No matching orders.</td></tr>}
                    </tbody>
                </table>
            </div>
            {invoice && <Invoice order={invoice} onClose={() => setInvoiceId(null)} />}
        </div>
    );
}
