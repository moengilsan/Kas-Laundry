import React, { useCallback, useEffect, useRef, useState } from 'react';
import { request } from './api.js';
import { emptyData, readSession } from './utils.js';
import Layout from './components/Layout.jsx';
import Login from './pages/Login.jsx';
import Overview from './pages/Overview.jsx';
import NewOrder from './pages/NewOrder.jsx';
import Orders from './pages/Orders.jsx';
import Customers from './pages/Customers.jsx';
import { Pricing, Workers, Expenses, Supplies, Reports, Settings } from './pages/Administration.jsx';

export default function App() {
    const [session, setSession] = useState(readSession);
    const [page, setPage] = useState('Overview');
    const [data, setData] = useState(emptyData);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);

    // Prevent a request from an old login from updating a new user's dashboard.
    const activeToken = useRef(session?.token);

    const role = session?.user?.role;
    const isAdmin = role === 'admin';
    const isDaily = role === 'daily';

    const logout = useCallback(() => {
        activeToken.current = undefined;
        sessionStorage.removeItem('kas-session');
        setSession(null);
        setData(emptyData());
        setPage('Overview');
        setError('');
        setNotice('');
        setLoading(false);
        setSaving(false);
    }, []);

    function login(newSession) {
        activeToken.current = newSession.token;
        sessionStorage.setItem('kas-session', JSON.stringify(newSession));
        setSession(newSession);
        setPage('Overview');
    }

    const load = useCallback(async () => {
        if (!session) return;
        setLoading(true);
        try {
            const keys = ['orders', 'services', 'config'];
            if (!isDaily) keys.push('workers', 'expenses', 'customers');
            if (isAdmin) keys.push('attendance', 'supplies');
            if (isDaily) keys.push('attendance');
            const results = await Promise.all(keys.map((key) => request(`/${key}`, { token: session.token })));
            if (activeToken.current !== session.token) return;
            const loaded = Object.fromEntries(keys.map((key, index) => [key, results[index]]));
            // Group services by name, cheapest tier first (Regular, Express, Kilat).
            loaded.services.sort((a, b) => a.name.split(' – ')[0].localeCompare(b.name.split(' – ')[0]) || a.price - b.price);
            setData({ ...emptyData(), ...loaded });
        } catch (error) {
            if (activeToken.current !== session.token) return;
            if (error.status === 401) logout();
            else setError(error.message);
        } finally {
            if (activeToken.current === session.token) setLoading(false);
        }
    }, [session, isAdmin, isDaily, logout]);

    useEffect(() => { load(); }, [load]);

    async function mutate(path, method, body) {
        if (saving) return false;
        setSaving(true);
        setError('');
        setNotice('');
        try {
            await request(path, { method, body, token: session.token });
            if (activeToken.current !== session.token) return false;
            setNotice('Saved successfully');
            await load();
            return true;
        } catch (error) {
            if (activeToken.current !== session.token) return false;
            if (error.status === 401) logout();
            else setError(error.message);
            return false;
        } finally {
            if (activeToken.current === session.token) setSaving(false);
        }
    }

    function navigate(nextPage) {
        setPage(nextPage);
        setError('');
        setNotice('');
    }

    if (!session) return <Login onLogin={login} />;

    let content;
    switch (page) {
        case 'New order':
            if (!isDaily) content = <NewOrder services={data.services} workers={data.workers} customers={data.customers} config={data.config} mutate={mutate} onNavigate={navigate} />;
            break;
        case 'Customers':
            if (!isDaily) content = <Customers customers={data.customers} token={session.token} mutate={mutate} />;
            break;
        case 'Orders':
        case 'My tasks':
            content = <Orders orders={data.orders} workers={data.workers} isDaily={isDaily} mutate={mutate} />;
            break;
        case 'Pricing':
            if (isAdmin) content = <Pricing services={data.services} mutate={mutate} />;
            break;
        case 'Workers':
        case 'My wages':
            if (isAdmin || isDaily) content = <Workers workers={data.workers} attendance={data.attendance} isAdmin={isAdmin} mutate={mutate} />;
            break;
        case 'Expenses':
            if (!isDaily) content = <Expenses expenses={data.expenses} mutate={mutate} />;
            break;
        case 'Supplies':
            if (isAdmin) content = <Supplies supplies={data.supplies} mutate={mutate} />;
            break;
        case 'Reports':
            if (isAdmin) content = <Reports orders={data.orders} expenses={data.expenses} attendance={data.attendance} />;
            break;
        case 'Settings':
            content = <Settings mutate={mutate} />;
            break;
        default:
            content = <Overview user={session.user} orders={data.orders} onNavigate={navigate} />;
    }

    return (
        <Layout user={session.user} page={page} onNavigate={navigate} onLogout={logout}>
            {error && <div className="error" role="alert">{error}</div>}
            {notice && <div className="notice" role="status">{notice}</div>}
            {loading && <p className="loading" role="status">Loading records…</p>}
            <fieldset disabled={saving} className="workspace">
                {content || <p>Page unavailable for this role.</p>}
            </fieldset>
        </Layout>
    );
}
