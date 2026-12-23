import React, { useState, useMemo, useEffect } from 'react';
import {
    CreditCard, Search, Filter, Loader2, Sparkles, AlertTriangle, CheckCircle2,
    Calendar, RefreshCw, ArrowUpRight, Plus
} from 'lucide-react';
import { subscriptionApi } from '../../../services/api';
import { CreateSubscriptionModal } from './OrganizationModals';

export default function SubscriptionsModule({
    onOpenRenewModal,
    isDark
}) {
    const [subscriptions, setSubscriptions] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'active' | 'expiring' | 'expired'
    const [planFilter, setPlanFilter] = useState('all');
    const [createSubModalOpen, setCreateSubModalOpen] = useState(false);

    const loadSubscriptions = async () => {
        setLoading(true);
        setError(null);
        try {
            const data = await subscriptionApi.getAll();
            setSubscriptions(Array.isArray(data) ? data : []);
        } catch (err) {
            setError(err.response?.data?.error || 'Failed to load subscriptions');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadSubscriptions();
    }, []);

    const metrics = useMemo(() => {
        let activeCount = 0;
        let expiredCount = 0;
        let expiringSoonCount = 0;

        subscriptions.forEach((sub) => {
            const isExpired = sub.status === 'expired' || sub.isExpired || (sub.daysRemaining != null && sub.daysRemaining <= 0);
            if (isExpired) {
                expiredCount++;
            } else {
                activeCount++;
                if (sub.daysRemaining != null && sub.daysRemaining <= 30) {
                    expiringSoonCount++;
                }
            }
        });

        return {
            total: subscriptions.length,
            activeCount,
            expiredCount,
            expiringSoonCount,
        };
    }, [subscriptions]);

    const filtered = useMemo(() => {
        return subscriptions.filter((sub) => {
            const orgName = sub.organizationId?.name || sub.organizationName || sub.organization?.name || '';
            const matchesSearch =
                !searchTerm.trim() || orgName.toLowerCase().includes(searchTerm.toLowerCase());

            const isExpired = sub.status === 'expired' || sub.isExpired || (sub.daysRemaining != null && sub.daysRemaining <= 0);
            const isExpiring = !isExpired && sub.daysRemaining != null && sub.daysRemaining <= 30;

            let matchesStatus = true;
            if (statusFilter === 'active') matchesStatus = !isExpired;
            else if (statusFilter === 'expired') matchesStatus = isExpired;
            else if (statusFilter === 'expiring') matchesStatus = isExpiring;

            const plan = (sub.plan || 'standard').toLowerCase();
            const matchesPlan = planFilter === 'all' || plan === planFilter;

            return matchesSearch && matchesStatus && matchesPlan;
        });
    }, [subscriptions, searchTerm, statusFilter, planFilter]);

    return (
        <section className="admin-card">
            <div className="admin-card__row" style={{ marginBottom: '1.25rem' }}>
                <div>
                    <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: 0 }}>
                        <CreditCard size={24} color={isDark ? '#38bdf8' : '#000F45'} />
                        Subscriptions &amp; Renewals
                    </h2>
                    <p className="admin-card__hint" style={{ margin: '0.25rem 0 0' }}>
                        Track license durations, 3D apply limits, and renewal dates across all client organizations.
                    </p>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <button
                        type="button"
                        className="btn-icon"
                        onClick={loadSubscriptions}
                        disabled={loading}
                        title="Refresh subscriptions"
                        style={{ padding: '0.6rem 1rem', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    >
                        <RefreshCw size={16} className={loading ? 'spin' : ''} /> Refresh
                    </button>
                    <button
                        type="button"
                        className="admin-btn-create"
                        onClick={() => setCreateSubModalOpen(true)}
                        style={{ padding: '0.6rem 1rem' }}
                    >
                        <Plus size={16} /> Create Subscription
                    </button>
                </div>
            </div>

            {/* Metrics */}
            <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: '1rem',
                marginBottom: '1.5rem',
            }}>
                <div style={{
                    padding: '1rem 1.25rem',
                    borderRadius: '12px',
                    background: isDark ? '#0f172a' : '#f8fafc',
                    border: `1px solid ${isDark ? '#1e293b' : '#e2e8f0'}`,
                }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 600, color: isDark ? '#94a3b8' : '#64748b', textTransform: 'uppercase' }}>
                        Total Subscriptions
                    </div>
                    <div style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '4px', color: isDark ? '#f8fafc' : '#0f172a' }}>
                        {metrics.total}
                    </div>
                </div>

                <div style={{
                    padding: '1rem 1.25rem',
                    borderRadius: '12px',
                    background: isDark ? '#0f172a' : '#f8fafc',
                    border: `1px solid ${isDark ? '#1e293b' : '#e2e8f0'}`,
                }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 600, color: '#16a34a', textTransform: 'uppercase' }}>
                        Active Subscriptions
                    </div>
                    <div style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '4px', color: '#16a34a' }}>
                        {metrics.activeCount}
                    </div>
                </div>

                <div style={{
                    padding: '1rem 1.25rem',
                    borderRadius: '12px',
                    background: isDark ? '#0f172a' : '#f8fafc',
                    border: `1px solid ${isDark ? '#1e293b' : '#e2e8f0'}`,
                }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 600, color: '#f59e0b', textTransform: 'uppercase' }}>
                        Expiring Soon (&lt; 30d)
                    </div>
                    <div style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '4px', color: '#f59e0b' }}>
                        {metrics.expiringSoonCount}
                    </div>
                </div>

                <div style={{
                    padding: '1rem 1.25rem',
                    borderRadius: '12px',
                    background: isDark ? '#0f172a' : '#f8fafc',
                    border: `1px solid ${isDark ? '#1e293b' : '#e2e8f0'}`,
                }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 600, color: '#ef4444', textTransform: 'uppercase' }}>
                        Expired Subscriptions
                    </div>
                    <div style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '4px', color: '#ef4444' }}>
                        {metrics.expiredCount}
                    </div>
                </div>
            </div>

            {/* Filters */}
            <div style={{
                display: 'flex',
                gap: '0.75rem',
                flexWrap: 'wrap',
                alignItems: 'center',
                marginBottom: '1.25rem',
            }}>
                <div style={{ position: 'relative', flex: '1 1 240px', minWidth: '220px' }}>
                    <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                    <input
                        type="text"
                        placeholder="Search by organization name..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="admin-input"
                        style={{ paddingLeft: '36px', width: '100%', boxSizing: 'border-box' }}
                    />
                </div>

                <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="admin-select"
                >
                    <option value="all">All Statuses</option>
                    <option value="active">Active Only</option>
                    <option value="expiring">Expiring Soon (&lt; 30d)</option>
                    <option value="expired">Expired Only</option>
                </select>

                <select
                    value={planFilter}
                    onChange={(e) => setPlanFilter(e.target.value)}
                    className="admin-select"
                >
                    <option value="all">All Plans</option>
                    <option value="standard">Standard</option>
                    <option value="premium">Premium</option>
                    <option value="enterprise">Enterprise</option>
                </select>
            </div>

            {error && <p className="admin-error">{error}</p>}

            {loading ? (
                <div className="admin-loading"><Loader2 size={24} className="spin" /> Loading subscriptions...</div>
            ) : filtered.length === 0 ? (
                <div className="admin-empty">No subscriptions match your query.</div>
            ) : (
                <div className="admin-table-wrap">
                    <table className="admin-table">
                        <thead>
                            <tr>
                                <th>Organization</th>
                                <th>Plan</th>
                                <th>Status</th>
                                <th>Validity Period</th>
                                <th>Days Remaining</th>
                                <th>Tile Applies Quota</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filtered.map((sub) => {
                                const subId = sub.id || sub._id;
                                const orgName = sub.organizationId?.name || sub.organizationName || sub.organization?.name || '—';
                                const plan = sub.plan || 'standard';
                                const isExpired = sub.status === 'expired' || sub.isExpired || (sub.daysRemaining != null && sub.daysRemaining <= 0);
                                const daysRemaining = sub.daysRemaining;
                                const maxApplies = sub.maxApplies || 1000;
                                const appliedCount = sub.appliedCount || 0;
                                const appliesPercent = Math.min(100, Math.round((appliedCount / maxApplies) * 100));

                                return (
                                    <tr key={subId}>
                                        <td style={{ fontWeight: 700 }}>{orgName}</td>
                                        <td>
                                            <span style={{
                                                display: 'inline-block',
                                                padding: '2px 8px',
                                                borderRadius: '6px',
                                                fontSize: '0.75rem',
                                                fontWeight: 700,
                                                textTransform: 'capitalize',
                                                background: plan === 'enterprise' ? '#ede9fe' : (plan === 'premium' ? '#dbeafe' : '#f1f5f9'),
                                                color: plan === 'enterprise' ? '#6d28d9' : (plan === 'premium' ? '#1d4ed8' : '#475569'),
                                            }}>
                                                {plan}
                                            </span>
                                        </td>
                                        <td>
                                            <span className={`status-badge ${!isExpired ? 'active' : 'inactive'}`}>
                                                {!isExpired ? 'Active' : 'Expired'}
                                            </span>
                                        </td>
                                        <td style={{ fontSize: '0.82rem', color: isDark ? '#94a3b8' : '#64748b' }}>
                                            {sub.startDate ? new Date(sub.startDate).toLocaleDateString() : '—'} &rarr;{' '}
                                            {sub.endDate ? new Date(sub.endDate).toLocaleDateString() : '—'}
                                        </td>
                                        <td>
                                            <span style={{
                                                fontWeight: 700,
                                                fontSize: '0.85rem',
                                                color: isExpired ? '#ef4444' : (daysRemaining != null && daysRemaining <= 30 ? '#f59e0b' : '#16a34a')
                                            }}>
                                                {daysRemaining != null ? `${daysRemaining} days` : (!isExpired ? 'Active' : 'Expired')}
                                            </span>
                                        </td>
                                        <td style={{ minWidth: '130px' }}>
                                            <div style={{ fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>
                                                {appliedCount.toLocaleString()} / {maxApplies.toLocaleString()}
                                            </div>
                                            <div style={{
                                                width: '100%',
                                                height: '5px',
                                                borderRadius: '3px',
                                                background: isDark ? '#334155' : '#e2e8f0',
                                                overflow: 'hidden',
                                            }}>
                                                <div style={{
                                                    width: `${appliesPercent}%`,
                                                    height: '100%',
                                                    borderRadius: '3px',
                                                    background: appliesPercent > 90 ? '#ef4444' : '#10b981',
                                                }} />
                                            </div>
                                        </td>
                                        <td>
                                            <button
                                                type="button"
                                                className="btn-icon"
                                                title="Renew Subscription"
                                                onClick={() => onOpenRenewModal?.(sub.organizationId || { name: orgName, _id: sub.organizationId }, sub)}
                                                style={{ color: '#059669', display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '4px 8px' }}
                                            >
                                                <CreditCard size={15} /> Renew
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}

            <CreateSubscriptionModal
                isOpen={createSubModalOpen}
                onClose={() => setCreateSubModalOpen(false)}
                onSuccess={loadSubscriptions}
                isDark={isDark}
            />
        </section>
    );
}
