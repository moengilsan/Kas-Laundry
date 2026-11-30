import React, { useState } from 'react';
import { estimate, formValues, money } from '../utils.js';

export default function NewOrder({ services, workers, customers, config, mutate, onNavigate }) {
    const [serviceId, setServiceId] = useState('');
    const [find, setFind] = useState('');
    const [picked, setPicked] = useState(null);
    const query = find.trim().toLowerCase();
    const matches = query.length >= 2
        ? customers.filter((customer) => `${customer.name} ${customer.phone}`.toLowerCase().includes(query)).slice(0, 5)
        : [];
    const [quantity, setQuantity] = useState('1');
    const [deposit, setDeposit] = useState('');
    const service = services.find((item) => item._id === serviceId);
    const perPiece = service?.unit === 'piece';
    const total = estimate(quantity, service, config.minimumKg);
    const belowMinimum = service?.unit === 'kg' && Number(quantity) > 0 && Number(quantity) < config.minimumKg;
    const remaining = Math.max(0, total - (Number(deposit) || 0));

    async function handleSubmit(event) {
        event.preventDefault();
        const body = formValues(event.currentTarget);
        const saved = await mutate('/orders', 'POST', body);
        if (saved) onNavigate('Orders');
    }

    return (
        <div className="panel">
            <h3>Register counter drop-off</h3>
            <form onSubmit={handleSubmit}>
                {picked ? (
                    <div className="picked">
                        <input type="hidden" name="customerRef" value={picked._id} />
                        <span><b>{picked.name}</b><small>{picked.phone} · {picked.orderCount} earlier order(s)</small></span>
                        <button type="button" className="small secondary" onClick={() => setPicked(null)}>Change</button>
                    </div>
                ) : (
                    <>
                        <label>
                            Returning customer? Search by name or phone
                            <input value={find} onChange={(event) => setFind(event.target.value)} placeholder="e.g. Budi or 0812" autoComplete="off" />
                        </label>
                        {matches.map((customer) => (
                            <button type="button" className="match" key={customer._id} onClick={() => { setPicked(customer); setFind(''); }}>
                                <b>{customer.name}</b> <small>{customer.phone}</small>
                            </button>
                        ))}
                    </>
                )}
                <div className="fields">
                    {!picked && (
                        <>
                            <label>New customer name<input name="customerName" required /></label>
                            <label>
                                Phone number
                                <input name="customerPhone" type="tel" inputMode="tel" autoComplete="off"
                                    placeholder="08xxxxxxxxxx" minLength="10" maxLength="17"
                                    title="Mobile number starting with 08, e.g. 081234567890" required />
                            </label>
                        </>
                    )}
                    <label>Customer address (optional)<input name="customerAddress" defaultValue={picked?.address || ''} key={picked?._id || 'new'} /></label>
                    <label>
                        Service
                        <select name="serviceId" value={serviceId} onChange={(event) => setServiceId(event.target.value)} required>
                            <option value="">Choose service</option>
                            {services.map((item) => (
                                <option key={item._id} value={item._id}>
                                    {item.name} — {money(item.price)}/{item.unit}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label>
                        Weight / quantity ({service?.unit || 'kg'})
                        <input name="quantity" type="number" min={perPiece ? 1 : 0.01}
                            max="1000" step={perPiece ? 1 : 0.01} value={quantity}
                            onChange={(event) => setQuantity(event.target.value)} required />
                    </label>
                    <label>
                        Assign worker
                        <select name="assigned">
                            <option value="">Unassigned</option>
                            {workers.map((worker) => <option key={worker._id} value={worker._id}>{worker.name}</option>)}
                        </select>
                    </label>
                    <label>
                        Deposit / DP now (optional, Rp)
                        <input name="deposit" type="number" min="0" max={total || undefined} step="1" inputMode="numeric"
                            value={deposit} onChange={(event) => setDeposit(event.target.value)} />
                    </label>
                    <label>
                        Deposit paid by
                        <select name="depositMethod" defaultValue="Cash">
                            {config.paymentMethods.map((method) => <option key={method}>{method}</option>)}
                        </select>
                    </label>
                </div>
                <label>Notes / clothing condition<textarea name="notes" /></label>
                {belowMinimum && (
                    <p className="hint">Below {config.minimumKg} kg: charged as {config.minimumKg} kg (minimum weight).</p>
                )}
                <div className="total">Total <b>{money(total)}</b></div>
                {Number(deposit) > 0 && <div className="line">Remaining after DP <b>{money(remaining)}</b></div>}
                <button>Create laundry order</button>
            </form>
        </div>
    );
}
