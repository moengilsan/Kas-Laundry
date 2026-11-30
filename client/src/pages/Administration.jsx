import React from 'react';
import { balance, formValues, money, ORDER_STATES } from '../utils.js';

function submitForm(mutate, path, method = 'POST', reset = true) {
    return async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const saved = await mutate(path, method, formValues(form));
        if (saved && reset) form.reset();
    };
}

export function Pricing({ services, mutate }) {
    return (
        <div className="panel">
            <h3>Service rates</h3>
            {services.map((service) => (
                <form className="line" key={`${service._id}-${service.price}`}
                    onSubmit={submitForm(mutate, `/services/${service._id}`, 'PATCH', false)}>
                    <b>{service.name} / {service.unit}</b>
                    <input aria-label={`Price for ${service.name}`} name="price" type="number" min="0" defaultValue={service.price} required />
                    <button className="small">Update</button>
                </form>
            ))}
            <h3 className="section-heading">Add service</h3>
            <form className="fields" onSubmit={submitForm(mutate, '/services')}>
                <label>Service name<input name="name" required /></label>
                <label>Price (IDR)<input name="price" type="number" min="0" required /></label>
                <label>Unit<select name="unit"><option>kg</option><option>piece</option></select></label>
                <button>Add service</button>
            </form>
        </div>
    );
}

export function Workers({ workers, attendance, isAdmin, mutate }) {
    function workerName(id) {
        return workers.find((worker) => worker._id === id)?.name || 'Unknown worker';
    }

    return (
        <div className="panel">
            <h3>Attendance and wages</h3>
            {isAdmin && (
                <>
                    <div className="metrics">
                        {workers.map((worker) => (
                            <div className="panel" key={worker._id}>
                                <b>{worker.name}</b><small>{worker.role} · {worker.email}</small>
                            </div>
                        ))}
                    </div>
                    <form className="fields" onSubmit={submitForm(mutate, '/attendance')}>
                        <label>Worker<select name="worker" required>
                            {workers.map((worker) => <option key={worker._id} value={worker._id}>{worker.name}</option>)}
                        </select></label>
                        <label>Date<input type="date" name="date" required /></label>
                        <label>Hours<input type="number" name="hours" min="0" max="24" step="0.5" required /></label>
                        <label>Wage (IDR)<input type="number" name="wage" min="0" required /></label>
                        <button>Save attendance</button>
                    </form>
                </>
            )}
            <div className="scroll">
                <table>
                    <thead><tr><th>Date</th>{isAdmin && <th>Worker</th>}<th>Hours</th><th>Wage</th></tr></thead>
                    <tbody>
                        {attendance.map((record) => (
                            <tr key={record._id}>
                                <td>{record.date}</td>
                                {isAdmin && <td>{workerName(record.worker)}</td>}
                                <td>{record.hours}</td><td>{money(record.wage)}</td>
                            </tr>
                        ))}
                        {!attendance.length && <tr><td colSpan={isAdmin ? 4 : 3}>No attendance records.</td></tr>}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

export function Expenses({ expenses, mutate }) {
    return (
        <div className="panel">
            <h3>Record expense</h3>
            <form className="fields" onSubmit={submitForm(mutate, '/expenses')}>
                <label>Description<input name="description" placeholder="Water, electricity, detergent…" required /></label>
                <label>Amount (IDR)<input name="amount" type="number" min="1" required /></label>
                <button>Add expense</button>
            </form>
            {expenses.map((expense) => <div className="line" key={expense._id}><span>{expense.description}</span><b>{money(expense.amount)}</b></div>)}
        </div>
    );
}

export function Supplies({ supplies, mutate }) {
    return (
        <div className="panel">
            <h3>Supply records</h3>
            <form className="fields" onSubmit={submitForm(mutate, '/supplies')}>
                <label>Item<input name="name" required /></label>
                <label>Quantity<input name="quantity" type="number" min="0" step="any" required /></label>
                <label>Unit<input name="unit" placeholder="litres, packs…" required /></label>
                <button>Add record</button>
            </form>
            {supplies.map((supply) => <div className="line" key={supply._id}><span>{supply.name}</span><b>{supply.quantity} {supply.unit}</b></div>)}
        </div>
    );
}

export function Reports({ orders, expenses, attendance }) {
    const paid = orders.reduce((sum, order) => sum + (order.paid || 0), 0);
    const outstanding = orders.reduce((sum, order) => sum + balance(order), 0);
    const cost = expenses.reduce((sum, expense) => sum + expense.amount, 0)
        + attendance.reduce((sum, record) => sum + record.wage, 0);

    return (
        <div className="panel">
            <h3>All-time financial summary</h3>
            <div className="line">Payments received (incl. DP) <b>{money(paid)}</b></div>
            <div className="line">Still to be paid <b>{money(outstanding)}</b></div>
            <div className="line">Recorded wages and expenses <b>{money(cost)}</b></div>
            <div className="total">Estimated net <b>{money(paid - cost)}</b></div>
            <h3 className="section-heading">Order status breakdown</h3>
            {ORDER_STATES.map((status) => {
                const count = orders.filter((order) => order.status === status).length;
                return <div className="line" key={status}>{status}<progress aria-label={status} max={Math.max(1, orders.length)} value={count} />{count}</div>;
            })}
        </div>
    );
}

export function Settings({ mutate }) {
    return (
        <div className="panel">
            <h3>Change PIN</h3>
            <p>Your PIN signs you in on the shared shop phone. Use 4 to 6 digits nobody else knows.</p>
            <form onSubmit={submitForm(mutate, '/pin')}>
                <label>Your password<input name="password" type="password" autoComplete="current-password" required /></label>
                <label>New PIN<input name="pin" type="password" inputMode="numeric" pattern="[0-9]{4,6}" minLength="4" maxLength="6" autoComplete="off" required /></label>
                <button>Change PIN</button>
            </form>
            <h3 className="section-heading">Change password</h3>
            <form onSubmit={submitForm(mutate, '/password')}>
                <label>Current password<input name="old" type="password" autoComplete="current-password" required /></label>
                <label>New password<input name="password" type="password" minLength="10" autoComplete="new-password" required /></label>
                <button>Change password</button>
            </form>
        </div>
    );
}
