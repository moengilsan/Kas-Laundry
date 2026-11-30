import React, { useState } from 'react';
import { request } from '../api.js';
import { formValues, money } from '../utils.js';

// Customer register: add, search, edit and see each customer's order history.
export default function Customers({ customers, token, mutate }) {
    const [search, setSearch] = useState('');
    const [editing, setEditing] = useState(null);
    const [history, setHistory] = useState({ id: null, orders: [] });

    const query = search.trim().toLowerCase();
    const shown = customers.filter((customer) =>
        `${customer.name} ${customer.phone}`.toLowerCase().includes(query));

    async function add(event) {
        event.preventDefault();
        const form = event.currentTarget;
        if (await mutate('/customers', 'POST', formValues(form))) form.reset();
    }

    async function save(event, customer) {
        event.preventDefault();
        if (await mutate(`/customers/${customer._id}`, 'PATCH', formValues(event.currentTarget))) setEditing(null);
    }

    async function toggleHistory(customer) {
        if (history.id === customer._id) return setHistory({ id: null, orders: [] });
        const orders = await request(`/customers/${customer._id}/orders`, { token });
        setHistory({ id: customer._id, orders });
    }

    return (
        <>
            <div className="panel">
                <h3>Add customer</h3>
                <form className="fields" onSubmit={add}>
                    <label>Name<input name="name" required /></label>
                    <label>Phone number<input name="phone" type="tel" inputMode="tel" placeholder="08xxxxxxxxxx" required /></label>
                    <label>Address (optional)<input name="address" /></label>
                    <button>Save customer</button>
                </form>
            </div>
            <div className="panel">
                <div className="toolbar">
                    <input aria-label="Search customers" placeholder="Search by name or phone" value={search}
                        onChange={(event) => setSearch(event.target.value)} />
                </div>
                {shown.map((customer) => (
                    <div className="customer" key={customer._id}>
                        {editing === customer._id ? (
                            <form className="fields" onSubmit={(event) => save(event, customer)}>
                                <label>Name<input name="name" defaultValue={customer.name} required /></label>
                                <label>Phone number<input name="phone" type="tel" defaultValue={customer.phone} required /></label>
                                <label>Address<input name="address" defaultValue={customer.address} /></label>
                                <div className="actions">
                                    <button className="small">Save</button>
                                    <button type="button" className="small secondary" onClick={() => setEditing(null)}>Cancel</button>
                                </div>
                            </form>
                        ) : (
                            <div className="line">
                                <div>
                                    <b>{customer.name}</b>
                                    <small>{customer.phone}{customer.address ? ` · ${customer.address}` : ''}</small>
                                    <small>{customer.orderCount} order(s)</small>
                                </div>
                                <div className="actions">
                                    <button className="small secondary" onClick={() => toggleHistory(customer)}>
                                        {history.id === customer._id ? 'Hide history' : 'History'}
                                    </button>
                                    <button className="small secondary" onClick={() => setEditing(customer._id)}>Edit</button>
                                </div>
                            </div>
                        )}
                        {history.id === customer._id && (
                            <div className="history">
                                {history.orders.map((order) => (
                                    <div className="line" key={order._id}>
                                        <span><b>{order.code}</b><small>{new Date(order.createdAt).toLocaleDateString('id-ID')} · {order.service} · {order.quantity} {order.unit}</small></span>
                                        <span>{money(order.total)}<small>{order.status} · {order.payment}</small></span>
                                    </div>
                                ))}
                                {!history.orders.length && <p>No orders yet.</p>}
                            </div>
                        )}
                    </div>
                ))}
                {!shown.length && <p>No matching customers.</p>}
            </div>
        </>
    );
}
