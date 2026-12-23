import React, { useState, useMemo } from 'react';
import {
    Building2, Users, CreditCard, Plus, Search, Filter, Edit3, Trash2,
    ToggleLeft, ToggleRight, Loader2, Sparkles, AlertTriangle, CheckCircle2,
    Clock, Shield, ArrowUpRight, ChevronRight, UserPlus
} from 'lucide-react';
import { organizationApi } from '../../../services/api';
import { confirmToast, toastError, toastSuccess } from '../../../utils/toast';

export default function OrganizationsModule({
    organizations,
    loading,
    onRefresh,
    onSelectOrgForUsers,
    onSelectOrgForWorkspace,
    onOpenCreateModal,
    onOpenEditModal,
    onOpenRenewModal,
    isDark
}) {
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'active' | 'inactive'
    const [planFilter, setPlanFilter] = useState('all'); // 'all' | 'standard' | 'premium' | 'enterprise'
    const [actioningId, setActioningId] = useState(null);

    // Calculate aggregated platform metrics
    const metrics = useMemo(() => {
        let totalOrgs = organizations.length;
        let activeOrgs = 0;
        let totalCapacity = 0;
        let totalActiveUsers = 0;
        let totalRemainingSlots = 0;

        organizations.forEach((org) => {
            if (org.isActive) activeOrgs++;
            const limit = org.userLimit || org.stats?.userLimit || 0;
            const active = org.stats?.activeUsers ?? 0;
            const remaining = org.stats?.remainingSlots ?? Math.max(0, limit - active);

            totalCapacity += limit;
            totalActiveUsers += active;
            totalRemainingSlots += remaining;
        });

        return {
            totalOrgs,
            activeOrgs,
            totalCapacity,
            totalActiveUsers,
            totalRemainingSlots,
        };
    }, [organizations]);

    // Filter organizations
    const filteredOrgs = useMemo(() => {
        return organizations.filter((org) => {
            const matchesSearch =
                !searchTerm.trim() ||
                (org.name && org.name.toLowerCase().includes(searchTerm.toLowerCase())) ||
                (org.email && org.email.toLowerCase().includes(searchTerm.toLowerCase())) ||
                (org.phone && org.phone.toLowerCase().includes(searchTerm.toLowerCase()));

            const matchesStatus =
                statusFilter === 'all' ||
                (statusFilter === 'active' && org.isActive) ||
                (statusFilter === 'inactive' && !org.isActive);

            const plan = (org.subscription?.plan || 'standard').toLowerCase();
            const matchesPlan = planFilter === 'all' || plan === planFilter;

            return matchesSearch && matchesStatus && matchesPlan;
        });
    }, [organizations, searchTerm, statusFilter, planFilter]);

    const handleToggleStatus = async (org) => {
        const orgId = org._id || org.id;
        const newStatus = !org.isActive;
        const actionLabel = newStatus ? 'activate' : 'deactivate';

        const ok = await confirmToast({
            title: `${newStatus ? 'Activate' : 'Deactivate'} organization?`,
            description: `Are you sure you want to ${actionLabel} "${org.name}"? Users under this organization ${newStatus ? 'will regain' : 'will lose'} active system access.`,
            confirmLabel: newStatus ? 'Activate' : 'Deactivate',
            confirmVariant: newStatus ? 'primary' : 'danger',
        });
        if (!ok) return;

        setActioningId(orgId);
        try {
            await organizationApi.updateStatus(orgId, newStatus);
            toastSuccess(`Organization "${org.name}" ${newStatus ? 'activated' : 'deactivated'}`);
            onRefresh?.();
        } catch (err) {
            toastError(err, 'Failed to update organization status');
        } finally {
            setActioningId(null);
        }
    };

    const handleDelete = async (org) => {
        const orgId = org._id || org.id;
        const ok = await confirmToast({
            title: `Delete "${org.name}"?`,
            description: `This permanently deletes the organization and its subscription. Associated user accounts will be deactivated. This action cannot be undone.`,
            confirmLabel: 'Delete Organization',
            confirmVariant: 'danger',
        });
        if (!ok) return;

        setActioningId(orgId);
        try {
            const res = await organizationApi.delete(orgId);
            toastSuccess(res?.message || `Organization "${org.name}" deleted`);
            onRefresh?.();
        } catch (err) {
            toastError(err, 'Failed to delete organization');
        } finally {
            setActioningId(null);
        }
    };

    return (
        <section className="admin-card">
            {/* Top Header & Action */}
            <div className="admin-card__row" style={{ marginBottom: '1.25rem' }}>
                <div>
                    <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: 0 }}>
                        <Building2 size={24} color={isDark ? '#38bdf8' : '#000F45'} />
                        Organizations Management
                    </h2>
                    <p className="admin-card__hint" style={{ margin: '0.25rem 0 0' }}>
                        Manage multi-tenant client organizations, user seat quotas, and subscription lifecycles.
                    </p>
                </div>
                <button
                    type="button"
                    className="admin-btn-create"
                    onClick={onOpenCreateModal}
                >
                    <Plus size={18} /> Add Organization
                </button>
            </div>

            {/* Metrics Overview Cards */}
            <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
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
                        Total Organizations
                    </div>
                    <div style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '4px', color: isDark ? '#f8fafc' : '#0f172a' }}>
                        {metrics.totalOrgs}
                        <span style={{ fontSize: '0.85rem', fontWeight: 500, color: '#16a34a', marginLeft: '8px' }}>
                            ({metrics.activeOrgs} active)
                        </span>
                    </div>
                </div>

                <div style={{
                    padding: '1rem 1.25rem',
                    borderRadius: '12px',
                    background: isDark ? '#0f172a' : '#f8fafc',
                    border: `1px solid ${isDark ? '#1e293b' : '#e2e8f0'}`,
                }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 600, color: isDark ? '#94a3b8' : '#64748b', textTransform: 'uppercase' }}>
                        Total Seat Capacity
                    </div>
                    <div style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '4px', color: isDark ? '#38bdf8' : '#000F45' }}>
                        {metrics.totalCapacity}
                        <span style={{ fontSize: '0.85rem', fontWeight: 500, color: isDark ? '#94a3b8' : '#64748b', marginLeft: '8px' }}>
                            allocated seats
                        </span>
                    </div>
                </div>

                <div style={{
                    padding: '1rem 1.25rem',
                    borderRadius: '12px',
                    background: isDark ? '#0f172a' : '#f8fafc',
                    border: `1px solid ${isDark ? '#1e293b' : '#e2e8f0'}`,
                }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 600, color: isDark ? '#94a3b8' : '#64748b', textTransform: 'uppercase' }}>
                        Active Users / Remaining
                    </div>
                    <div style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '4px', color: isDark ? '#f8fafc' : '#0f172a' }}>
                        {metrics.totalActiveUsers}
                        <span style={{ fontSize: '0.85rem', fontWeight: 500, color: '#0284c7', marginLeft: '8px' }}>
                            / {metrics.totalRemainingSlots} slots free
                        </span>
                    </div>
                </div>
            </div>

            {/* Filter Bar */}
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
                        placeholder="Search by name, email, or phone..."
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
                    <option value="inactive">Inactive Only</option>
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

            {/* Table / List */}
            {loading ? (
                <div className="admin-loading"><Loader2 size={24} className="spin" /> Loading organizations...</div>
            ) : filteredOrgs.length === 0 ? (
                <div className="admin-empty" style={{ padding: '3rem 1rem' }}>
                    <Building2 size={36} style={{ color: '#94a3b8', margin: '0 auto 0.75rem', display: 'block' }} />
                    <p style={{ margin: 0, fontWeight: 600 }}>No organizations found</p>
                    <p style={{ margin: '0.25rem 0 1rem', fontSize: '0.85rem' }}>
                        {searchTerm || statusFilter !== 'all' || planFilter !== 'all'
                            ? 'Try adjusting your filters or search terms.'
                            : 'Get started by creating your first client organization.'}
                    </p>
                    {!searchTerm && statusFilter === 'all' && (
                        <button type="button" className="admin-btn-create" onClick={onOpenCreateModal} style={{ margin: '0 auto' }}>
                            <Plus size={16} /> Create Organization
                        </button>
                    )}
                </div>
            ) : (
                <div className="admin-table-wrap">
                    <table className="admin-table">
                        <thead>
                            <tr>
                                <th>Organization</th>
                                <th>Status</th>
                                <th>Seat Capacity (userLimit)</th>
                                <th>Subscription Plan</th>
                                <th>Applies Quota</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredOrgs.map((org) => {
                                const orgId = org._id || org.id;
                                const activeUsers = org.stats?.activeUsers ?? 0;
                                const userLimit = org.userLimit || org.stats?.userLimit || 1;
                                const remainingSlots = org.stats?.remainingSlots ?? Math.max(0, userLimit - activeUsers);
                                const isLimitReached = org.stats?.isLimitReached || activeUsers >= userLimit;
                                const percentUsed = Math.min(100, Math.round((activeUsers / userLimit) * 100));

                                const sub = org.subscription;
                                const plan = sub?.plan || 'standard';
                                const subStatus = sub?.status || (sub?.isExpired ? 'expired' : 'active');
                                const isSubActive = subStatus === 'active';
                                const daysRemaining = sub?.daysRemaining;
                                const maxApplies = sub?.maxApplies || 1000;
                                const appliedCount = sub?.appliedCount || 0;
                                const appliesPercent = Math.min(100, Math.round((appliedCount / maxApplies) * 100));

                                return (
                                    <tr key={orgId}>
                                        {/* Org info */}
                                        <td>
                                            <div
                                                style={{ fontWeight: 700, fontSize: '0.95rem', cursor: onSelectOrgForWorkspace ? 'pointer' : 'default', color: onSelectOrgForWorkspace ? '#0284c7' : 'inherit' }}
                                                onClick={() => onSelectOrgForWorkspace?.(orgId)}
                                                title={onSelectOrgForWorkspace ? 'Open Organization Workspace' : undefined}
                                            >
                                                {org.name}
                                            </div>
                                            <div style={{ fontSize: '0.8rem', color: isDark ? '#94a3b8' : '#64748b', marginTop: '2px' }}>
                                                {org.email} • {org.phone}
                                            </div>
                                        </td>

                                        {/* Status */}
                                        <td>
                                            <span className={`status-badge ${org.isActive ? 'active' : 'inactive'}`}>
                                                {org.isActive ? 'Active' : 'Deactivated'}
                                            </span>
                                        </td>

                                        {/* Seat Capacity */}
                                        <td style={{ minWidth: '180px' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px', fontSize: '0.82rem' }}>
                                                <span style={{ fontWeight: 600 }}>
                                                    {activeUsers} / {userLimit} active
                                                </span>
                                                <span style={{
                                                    fontSize: '0.75rem',
                                                    fontWeight: 700,
                                                    color: isLimitReached ? '#ef4444' : (remainingSlots <= 1 ? '#f59e0b' : '#16a34a')
                                                }}>
                                                    {isLimitReached ? 'Limit Reached' : `${remainingSlots} slots free`}
                                                </span>
                                            </div>
                                            {/* Progress bar */}
                                            <div style={{
                                                width: '100%',
                                                height: '6px',
                                                borderRadius: '3px',
                                                background: isDark ? '#334155' : '#e2e8f0',
                                                overflow: 'hidden',
                                            }}>
                                                <div style={{
                                                    width: `${percentUsed}%`,
                                                    height: '100%',
                                                    borderRadius: '3px',
                                                    background: isLimitReached ? '#ef4444' : (percentUsed > 80 ? '#f59e0b' : '#0284c7'),
                                                    transition: 'width 0.3s ease',
                                                }} />
                                            </div>
                                        </td>

                                        {/* Subscription */}
                                        <td style={{ minWidth: '160px' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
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
                                                <span style={{
                                                    fontSize: '0.75rem',
                                                    fontWeight: 600,
                                                    color: isSubActive ? '#16a34a' : '#ef4444',
                                                }}>
                                                    {isSubActive ? '● Active' : '● Expired'}
                                                </span>
                                            </div>
                                            <div style={{ fontSize: '0.78rem', color: isDark ? '#94a3b8' : '#64748b', marginTop: '3px' }}>
                                                {daysRemaining != null
                                                    ? `${daysRemaining} days left`
                                                    : (sub?.endDate ? new Date(sub.endDate).toLocaleDateString() : '—')}
                                            </div>
                                        </td>

                                        {/* Visualizer applies */}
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

                                        {/* Actions */}
                                        <td>
                                            <div className="admin-actions">
                                                {/* View organization workspace */}
                                                {onSelectOrgForWorkspace && (
                                                    <button
                                                        type="button"
                                                        title="View Organization Workspace"
                                                        onClick={() => onSelectOrgForWorkspace(orgId)}
                                                        className="btn-icon"
                                                        style={{ color: '#0284c7' }}
                                                    >
                                                        <Building2 size={16} />
                                                    </button>
                                                )}

                                                {/* View users under this org */}
                                                <button
                                                    type="button"
                                                    title="View Organization Users"
                                                    onClick={() => onSelectOrgForUsers?.(orgId)}
                                                    className="btn-icon"
                                                    style={{ color: '#7c3aed' }}
                                                >
                                                    <Users size={16} />
                                                </button>

                                                {/* Edit organization */}
                                                <button
                                                    type="button"
                                                    title="Edit Organization Details"
                                                    onClick={() => onOpenEditModal?.(org)}
                                                    disabled={actioningId === orgId}
                                                    className="btn-icon"
                                                >
                                                    <Edit3 size={16} />
                                                </button>

                                                {/* Renew subscription */}
                                                <button
                                                    type="button"
                                                    title="Renew Subscription"
                                                    onClick={() => onOpenRenewModal?.(org, sub)}
                                                    disabled={actioningId === orgId}
                                                    className="btn-icon"
                                                    style={{ color: '#059669' }}
                                                >
                                                    <CreditCard size={16} />
                                                </button>

                                                {/* Toggle status */}
                                                <button
                                                    type="button"
                                                    title={org.isActive ? 'Deactivate Organization' : 'Activate Organization'}
                                                    onClick={() => handleToggleStatus(org)}
                                                    disabled={actioningId === orgId}
                                                    className="btn-icon"
                                                >
                                                    {actioningId === orgId ? (
                                                        <Loader2 size={16} className="spin" />
                                                    ) : org.isActive ? (
                                                        <ToggleRight size={18} color="#16a34a" />
                                                    ) : (
                                                        <ToggleLeft size={18} color="#94a3b8" />
                                                    )}
                                                </button>

                                                {/* Delete */}
                                                <button
                                                    type="button"
                                                    title="Delete Organization"
                                                    onClick={() => handleDelete(org)}
                                                    disabled={actioningId === orgId}
                                                    className="btn-icon danger"
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    );
}
