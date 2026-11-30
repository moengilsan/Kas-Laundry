import React from 'react';

export default function Layout({ user, page, onNavigate, onLogout, children }) {
    const isAdmin = user.role === 'admin';
    const isDaily = user.role === 'daily';
    const links = isDaily
        ? ['Overview', 'My tasks', 'My wages', 'Settings']
        : [
            'Overview', 'Orders', 'New order', 'Customers', 'Expenses',
            ...(isAdmin ? ['Pricing', 'Workers', 'Supplies', 'Reports'] : []),
            'Settings',
        ];

    return (
        <div className="layout">
            <aside>
                <div className="brand">◉ Kaslaundary</div>
                <small>LAUNDRY MANAGEMENT</small>
                <nav aria-label="Dashboard navigation">
                    {links.map((link) => (
                        <button
                            key={link}
                            className={page === link ? 'active' : ''}
                            onClick={() => onNavigate(link)}
                        >
                            {link}
                        </button>
                    ))}
                </nav>
                <div className="profile">
                    <div>
                        <b>{user.name}</b>
                        <small>{isDaily ? 'Daily worker' : user.role}</small>
                    </div>
                    <button onClick={onLogout}>Switch user</button>
                </div>
            </aside>
            <main>
                <header>
                    <div>
                        <small>WORKSPACE / {page.toUpperCase()}</small>
                        <h1>{page}</h1>
                    </div>
                    <span className="pill">● {user.role}</span>
                </header>
                {children}
            </main>
        </div>
    );
}
