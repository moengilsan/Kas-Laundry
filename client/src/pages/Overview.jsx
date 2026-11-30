import React from 'react';
import { money } from '../utils.js';

export default function Overview({ user, orders, onNavigate }) {
    const isAdmin = user.role === 'admin';
    const isDaily = user.role === 'daily';
    const inProgress = orders.filter((order) => !['Ready', 'Collected'].includes(order.status));
    const ready = orders.filter((order) => order.status === 'Ready');
    const collected = orders.filter((order) => order.status === 'Collected');
    const revenue = orders.reduce((total, order) => total + (order.paid || 0), 0);

    const metrics = [
        ['Orders', orders.length],
        ['In progress', inProgress.length],
        ['Ready', ready.length],
        isAdmin ? ['Payments received', money(revenue)] : ['Collected', collected.length],
    ];

    return (
        <>
            <div className="banner">
                <h2>Welcome, {user.name}</h2>
                <p>Manage laundry from drop-off to counter collection.</p>
                {!isDaily && <button onClick={() => onNavigate('New order')}>+ Create order</button>}
            </div>
            <div className="metrics">
                {metrics.map(([label, value]) => (
                    <div className="panel" key={label}>
                        <small>{label}</small>
                        <h2>{value}</h2>
                    </div>
                ))}
            </div>
            <div className="panel">
                <h3>Recent laundry</h3>
                {orders.slice(0, 8).map((order) => (
                    <div className="line" key={order._id}>
                        <b>{order.code}</b>
                        <span>{order.service}</span>
                        <span className="pill">{order.status}</span>
                    </div>
                ))}
                {!orders.length && <p>No orders yet.</p>}
            </div>
        </>
    );
}
