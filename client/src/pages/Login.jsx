import React, { useEffect, useState } from 'react';
import { request } from '../api.js';
import { formValues } from '../utils.js';

const ROLE_LABEL = { admin: 'Owner / admin', worker: 'Cashier', daily: 'Daily worker' };

export default function Login({ onLogin }) {
    const [error, setError] = useState('');
    const [tracking, setTracking] = useState(null);
    const [busy, setBusy] = useState(false);
    const [staff, setStaff] = useState([]);
    const [selected, setSelected] = useState(null);
    const [pin, setPin] = useState('');
    const [useEmail, setUseEmail] = useState(false);

    // The shared shop phone shows everyone's name; each person signs in with their own PIN.
    useEffect(() => {
        request('/staff').then(setStaff).catch(() => setUseEmail(true));
    }, []);

    async function signIn(path, body) {
        setError('');
        setBusy(true);
        try {
            onLogin(await request(path, { method: 'POST', body }));
        } catch (error) {
            setError(error.message);
            setPin('');
        } finally {
            setBusy(false);
        }
    }

    function handlePin(event) {
        event.preventDefault();
        signIn('/login/pin', { userId: selected._id, pin });
    }

    function handleLogin(event) {
        event.preventDefault();
        signIn('/login', formValues(event.currentTarget));
    }

    async function handleTracking(event) {
        event.preventDefault();
        setError('');
        setTracking(null);
        const { code } = formValues(event.currentTarget);
        try {
            const result = await request(`/track/${encodeURIComponent(code.trim().toUpperCase())}`);
            setTracking(result);
        } catch (error) {
            setError(error.message);
        }
    }

    let signInForm;
    if (useEmail) {
        signInForm = (
            <form onSubmit={handleLogin}>
                <label>
                    Email
                    <input name="email" type="email" autoComplete="username" required />
                </label>
                <label>
                    Password
                    <input name="password" type="password" autoComplete="current-password" required />
                </label>
                <button disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
                {staff.length > 0 && (
                    <button type="button" className="secondary" onClick={() => { setUseEmail(false); setError(''); }}>
                        Sign in with PIN instead
                    </button>
                )}
            </form>
        );
    } else if (selected) {
        signInForm = (
            <form onSubmit={handlePin}>
                <p className="who">{selected.name} <small>{ROLE_LABEL[selected.role] || selected.role}</small></p>
                <label>
                    PIN
                    <input className="pin" type="password" inputMode="numeric" autoComplete="off" pattern="[0-9]{4,6}"
                        minLength="4" maxLength="6" value={pin} autoFocus required
                        onChange={(event) => setPin(event.target.value.replace(/\D/g, ''))} />
                </label>
                <button disabled={busy || pin.length < 4}>{busy ? 'Signing in…' : 'Sign in'}</button>
                <button type="button" className="secondary" onClick={() => { setSelected(null); setPin(''); setError(''); }}>
                    Not you? Choose another name
                </button>
            </form>
        );
    } else {
        signInForm = (
            <>
                <p>Who is using the phone?</p>
                <div className="staff-grid">
                    {staff.map((person) => (
                        <button key={person._id} type="button" className="staff" onClick={() => { setSelected(person); setError(''); }}>
                            <b>{person.name}</b>
                            <small>{ROLE_LABEL[person.role] || person.role}</small>
                        </button>
                    ))}
                </div>
                <button type="button" className="link" onClick={() => setUseEmail(true)}>Sign in with email and password</button>
            </>
        );
    }

    return (
        <div className="login">
            <div className="hero">
                <span className="brand">◉ Kaslaundary</span>
                <h1>Fresh clothes.<br />Simpler everyday life.</h1>
                <p>Professional laundry management, from counter drop-off to collection.</p>
                <div className="hero-art" aria-hidden="true">🧺</div>
                <small>Counter service · Weight-based pricing · Indonesian Rupiah</small>
            </div>
            <main className="loginform">
                <h2>Staff sign in</h2>
                {error && <div className="error" role="alert">{error}</div>}
                {signInForm}
                <hr />
                <h3>Track your laundry</h3>
                <form onSubmit={handleTracking}>
                    <label>
                        Order number
                        <input name="code" placeholder="KAS- order number" required />
                    </label>
                    <button className="secondary">Check status</button>
                </form>
                {tracking && (
                    <div className="notice" role="status">
                        {tracking.code} · {tracking.service} · <strong>{tracking.status}</strong>
                    </div>
                )}
            </main>
        </div>
    );
}
