import React from 'react';
import {
    Building2, Users, CreditCard, Sparkles, AlertTriangle, CheckCircle2,
    Calendar, Phone, Mail, ShieldCheck, ArrowRight, UserPlus, RefreshCw
} from 'lucide-react';

export default function MyOrganizationModule({
    organization,
    subscription,
    loading,
    onRefresh,
    onNavigateToUsers,
    onOpenCreateUser,
    onOpenRenewModal,
    onOpenCreateOrg,
    isSuperAdmin,
    isDark
}) {
    if (loading) {
        return (
            <section className="admin-card">
                <div className="admin-loading" style={{ padding: '2rem' }}>
                    <RefreshCw size={24} className="spin" /> Loading organization details...
                </div>
            </section>
        );
    }

    if (!organization) {
        return (
            <section className="admin-card">
                <div className="admin-empty">
                    <Building2 size={36} style={{ color: '#94a3b8', margin: '0 auto 0.75rem', display: 'block' }} />
                    <p style={{ margin: 0, fontWeight: 600 }}>Organization profile not found</p>
                    <p style={{ margin: '0.25rem 0 1rem', fontSize: '0.85rem' }}>
                        {isSuperAdmin
                            ? 'No organization selected or no client organizations have been registered yet.'
                            : 'Your account is not linked to an active organization or data is syncing.'}
                    </p>
                    <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                        <button type="button" className="btn-icon" onClick={onRefresh} style={{ padding: '0.6rem 1rem' }}>
                            <RefreshCw size={16} /> Retry Sync
                        </button>
                        {onOpenCreateOrg && (
                            <button type="button" className="admin-btn-create" onClick={onOpenCreateOrg}>
                                <Building2 size={16} /> + Create Organization
                            </button>
                        )}
                    </div>
                </div>
            </section>
        );
    }

    const orgName = organization.name || 'Organization';
    const email = organization.email || '—';
    const phone = organization.phone || '—';
    const isActive = organization.isActive !== false;

    // Stats
    const activeUsers = organization.stats?.activeUsers ?? 0;
    const totalUsers = organization.stats?.totalUsers ?? activeUsers;
    const userLimit = organization.userLimit || organization.stats?.userLimit || 1;
    const remainingSlots = organization.stats?.remainingSlots ?? Math.max(0, userLimit - activeUsers);
    const isLimitReached = organization.stats?.isLimitReached || activeUsers >= userLimit;
    const percentSeatsUsed = Math.min(100, Math.round((activeUsers / userLimit) * 100));

    // Subscription
    const sub = subscription || organization.subscription;
    const plan = sub?.plan || 'standard';
    const subStatus = sub?.status || (sub?.isExpired ? 'expired' : 'active');
    const isSubActive = subStatus === 'active';
    const daysRemaining = sub?.daysRemaining;
    const maxApplies = sub?.maxApplies || 1000;
    const appliedCount = sub?.appliedCount || 0;
    const appliesPercent = Math.min(100, Math.round((appliedCount / maxApplies) * 100));
    const isExpiringSoon = isSubActive && daysRemaining != null && daysRemaining <= 30;

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            {/* Organization Header Banner */}
            <div style={{
                padding: '1.75rem 2rem',
                borderRadius: '16px',
                background: isDark
                    ? 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)'
                    : 'linear-gradient(135deg, #000F45 0%, #001a6e 100%)',
                color: '#ffffff',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '1.25rem',
                boxShadow: '0 10px 25px rgba(0, 15, 69, 0.2)',
            }}>
                <div>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '4px 10px', background: 'rgba(255, 255, 255, 0.15)', borderRadius: '9999px', fontSize: '0.78rem', fontWeight: 700, marginBottom: '8px' }}>
                        <Building2 size={13} /> Organization Workspace
                    </div>
                    <h1 style={{ fontSize: '1.85rem', fontWeight: 800, margin: '0 0 6px', letterSpacing: '-0.02em', color: '#fff' }}>
                        {orgName}
                    </h1>
                    <div style={{ display: 'flex', gap: '1.25rem', flexWrap: 'wrap', fontSize: '0.85rem', opacity: 0.9 }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                            <Mail size={14} /> {email}
                        </span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                            <Phone size={14} /> {phone}
                        </span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                            <ShieldCheck size={14} /> Status: {isActive ? 'Active Workspace' : 'Deactivated'}
                        </span>
                    </div>
                </div>

                <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                    <button
                        type="button"
                        onClick={onNavigateToUsers}
                        style={{
                            padding: '10px 18px',
                            borderRadius: '10px',
                            background: '#ffffff',
                            color: '#000F45',
                            border: 'none',
                            fontWeight: 700,
                            fontSize: '0.88rem',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            cursor: 'pointer',
                            boxShadow: '0 2px 8px rgba(0,0,0,0.15)'
                        }}
                    >
                        <Users size={16} /> Manage Team <ArrowRight size={14} />
                    </button>
                    {!isLimitReached && isSubActive && onOpenCreateUser && (
                        <button
                            type="button"
                            onClick={onOpenCreateUser}
                            style={{
                                padding: '10px 18px',
                                borderRadius: '10px',
                                background: '#38bdf8',
                                color: '#000F45',
                                border: 'none',
                                fontWeight: 700,
                                fontSize: '0.88rem',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                cursor: 'pointer',
                                boxShadow: '0 2px 8px rgba(56, 189, 248, 0.25)'
                            }}
                        >
                            <UserPlus size={16} /> Add Team Member
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => onOpenRenewModal?.(organization, sub)}
                        style={{
                            padding: '10px 18px',
                            borderRadius: '10px',
                            background: 'rgba(255, 255, 255, 0.15)',
                            color: '#ffffff',
                            border: '1px solid rgba(255, 255, 255, 0.3)',
                            fontWeight: 700,
                            fontSize: '0.88rem',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            cursor: 'pointer',
                        }}
                    >
                        <CreditCard size={16} /> Subscription Details
                    </button>
                </div>
            </div>

            {/* Warning Banner if limit reached or subscription expiring */}
            {isLimitReached && (
                <div style={{
                    padding: '1rem 1.25rem',
                    borderRadius: '12px',
                    background: isDark ? 'rgba(239, 68, 68, 0.15)' : '#fee2e2',
                    border: `1px solid ${isDark ? '#7f1d1d' : '#fecaca'}`,
                    color: isDark ? '#f87171' : '#b91c1c',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '0.75rem'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <AlertTriangle size={20} style={{ flexShrink: 0 }} />
                        <div>
                            <strong>Organization User Limit Reached ({userLimit} of {userLimit} active)</strong>
                            <div style={{ fontSize: '0.85rem', marginTop: '2px', opacity: 0.9 }}>
                                All active seat slots are occupied. Deactivate inactive users to free up seats, or contact your platform Super Admin to increase your limit.
                            </div>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onNavigateToUsers}
                        style={{
                            padding: '6px 14px',
                            borderRadius: '8px',
                            background: isDark ? '#ef4444' : '#dc2626',
                            color: '#fff',
                            border: 'none',
                            fontWeight: 700,
                            fontSize: '0.82rem',
                            cursor: 'pointer'
                        }}
                    >
                        Review Users
                    </button>
                </div>
            )}

            {!isSubActive && (
                <div style={{
                    padding: '1rem 1.25rem',
                    borderRadius: '12px',
                    background: isDark ? 'rgba(239, 68, 68, 0.15)' : '#fee2e2',
                    border: `1px solid ${isDark ? '#7f1d1d' : '#fecaca'}`,
                    color: isDark ? '#f87171' : '#b91c1c',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '0.75rem'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <AlertTriangle size={20} style={{ flexShrink: 0 }} />
                        <div>
                            <strong>Organization Subscription Expired</strong>
                            <div style={{ fontSize: '0.85rem', marginTop: '2px', opacity: 0.9 }}>
                                User creation and visualizer tile applications are currently locked until subscription is renewed.
                            </div>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => onOpenRenewModal?.(organization, sub)}
                        style={{
                            padding: '6px 14px',
                            borderRadius: '8px',
                            background: '#16a34a',
                            color: '#fff',
                            border: 'none',
                            fontWeight: 700,
                            fontSize: '0.82rem',
                            cursor: 'pointer'
                        }}
                    >
                        Renew Subscription
                    </button>
                </div>
            )}

            {isExpiringSoon && (
                <div style={{
                    padding: '1rem 1.25rem',
                    borderRadius: '12px',
                    background: isDark ? 'rgba(245, 158, 11, 0.15)' : '#fef3c7',
                    border: `1px solid ${isDark ? '#78350f' : '#fde68a'}`,
                    color: isDark ? '#fbbf24' : '#92400e',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '0.75rem'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <Calendar size={20} style={{ flexShrink: 0 }} />
                        <div>
                            <strong>Subscription Expiring in {daysRemaining} Days</strong>
                            <div style={{ fontSize: '0.85rem', marginTop: '2px', opacity: 0.9 }}>
                                Renew now to ensure uninterrupted 3D tile visualizer access for your sales team.
                            </div>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => onOpenRenewModal?.(organization, sub)}
                        style={{
                            padding: '6px 14px',
                            borderRadius: '8px',
                            background: isDark ? '#f59e0b' : '#d97706',
                            color: '#fff',
                            border: 'none',
                            fontWeight: 700,
                            fontSize: '0.82rem',
                            cursor: 'pointer'
                        }}
                    >
                        Renew Now
                    </button>
                </div>
            )}

            {/* 2-Column Grid: Capacity & Subscription */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.25rem' }}>
                {/* Seat Capacity Card */}
                <div className="admin-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                    <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                            <h2 style={{ fontSize: '1.15rem', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <Users size={18} color="#0284c7" /> Seat Quota &amp; Capacity
                            </h2>
                            <span style={{
                                padding: '3px 9px',
                                borderRadius: '6px',
                                fontSize: '0.75rem',
                                fontWeight: 700,
                                background: isLimitReached ? '#fee2e2' : '#dcfce7',
                                color: isLimitReached ? '#dc2626' : '#15803d'
                            }}>
                                {isLimitReached ? 'Limit Reached' : `${remainingSlots} Slots Available`}
                            </span>
                        </div>

                        {/* Progress meter */}
                        <div style={{ marginBottom: '1.25rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', fontWeight: 600, marginBottom: '6px' }}>
                                <span>Active Users</span>
                                <span>{activeUsers} / {userLimit} seats ({percentSeatsUsed}%)</span>
                            </div>
                            <div style={{
                                width: '100%',
                                height: '10px',
                                borderRadius: '5px',
                                background: isDark ? '#1e293b' : '#e2e8f0',
                                overflow: 'hidden'
                            }}>
                                <div style={{
                                    width: `${percentSeatsUsed}%`,
                                    height: '100%',
                                    borderRadius: '5px',
                                    background: isLimitReached ? '#ef4444' : (percentSeatsUsed > 80 ? '#f59e0b' : '#0284c7'),
                                    transition: 'width 0.4s ease'
                                }} />
                            </div>
                        </div>

                        {/* Metric Tiles */}
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem', marginBottom: '1rem' }}>
                            <div style={{ padding: '0.75rem', borderRadius: '10px', background: isDark ? '#0f172a' : '#f8fafc', border: `1px solid ${isDark ? '#1e293b' : '#e2e8f0'}` }}>
                                <div style={{ fontSize: '0.72rem', color: isDark ? '#94a3b8' : '#64748b', fontWeight: 600 }}>ACTIVE</div>
                                <div style={{ fontSize: '1.35rem', fontWeight: 800, marginTop: '2px', color: '#16a34a' }}>{activeUsers}</div>
                            </div>
                            <div style={{ padding: '0.75rem', borderRadius: '10px', background: isDark ? '#0f172a' : '#f8fafc', border: `1px solid ${isDark ? '#1e293b' : '#e2e8f0'}` }}>
                                <div style={{ fontSize: '0.72rem', color: isDark ? '#94a3b8' : '#64748b', fontWeight: 600 }}>MAX LIMIT</div>
                                <div style={{ fontSize: '1.35rem', fontWeight: 800, marginTop: '2px' }}>{userLimit}</div>
                            </div>
                            <div style={{ padding: '0.75rem', borderRadius: '10px', background: isDark ? '#0f172a' : '#f8fafc', border: `1px solid ${isDark ? '#1e293b' : '#e2e8f0'}` }}>
                                <div style={{ fontSize: '0.72rem', color: isDark ? '#94a3b8' : '#64748b', fontWeight: 600 }}>REMAINING</div>
                                <div style={{ fontSize: '1.35rem', fontWeight: 800, marginTop: '2px', color: remainingSlots === 0 ? '#ef4444' : '#0284c7' }}>{remainingSlots}</div>
                            </div>
                        </div>

                        <p style={{ fontSize: '0.8rem', color: isDark ? '#94a3b8' : '#64748b', margin: 0, lineHeight: 1.4 }}>
                            Only <strong>active</strong> team members count towards your seat limit. Deactivated accounts do not consume seats and can be reactivated when slots free up.
                        </p>
                    </div>

                    <div style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: `1px solid ${isDark ? '#1e293b' : '#e2e8f0'}`, display: 'flex', justifyContent: 'flex-end' }}>
                        <button
                            type="button"
                            onClick={onOpenCreateUser || onNavigateToUsers}
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                background: '#000F45',
                                color: '#fff',
                                padding: '8px 16px',
                                borderRadius: '8px',
                                fontWeight: 600,
                                fontSize: '0.85rem',
                                border: 'none',
                                cursor: 'pointer'
                            }}
                        >
                            <UserPlus size={15} /> Add Team Member
                        </button>
                    </div>
                </div>

                {/* Subscription Card */}
                <div className="admin-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                    <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                            <h2 style={{ fontSize: '1.15rem', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <CreditCard size={18} color="#7c3aed" /> Subscription &amp; Quota
                            </h2>
                            <div style={{ display: 'flex', gap: '6px' }}>
                                <span style={{
                                    padding: '3px 9px',
                                    borderRadius: '6px',
                                    fontSize: '0.75rem',
                                    fontWeight: 700,
                                    textTransform: 'capitalize',
                                    background: plan === 'enterprise' ? '#ede9fe' : (plan === 'premium' ? '#dbeafe' : '#f1f5f9'),
                                    color: plan === 'enterprise' ? '#6d28d9' : (plan === 'premium' ? '#1d4ed8' : '#475569')
                                }}>
                                    {plan} Plan
                                </span>
                                <span style={{
                                    padding: '3px 9px',
                                    borderRadius: '6px',
                                    fontSize: '0.75rem',
                                    fontWeight: 700,
                                    background: isSubActive ? '#dcfce7' : '#fee2e2',
                                    color: isSubActive ? '#15803d' : '#dc2626'
                                }}>
                                    {isSubActive ? 'Active' : 'Expired'}
                                </span>
                            </div>
                        </div>

                        {/* Validity period */}
                        <div style={{
                            padding: '0.75rem 1rem',
                            borderRadius: '10px',
                            background: isDark ? '#0f172a' : '#f8fafc',
                            border: `1px solid ${isDark ? '#1e293b' : '#e2e8f0'}`,
                            marginBottom: '1rem'
                        }}>
                            <div style={{ fontSize: '0.75rem', color: isDark ? '#94a3b8' : '#64748b', fontWeight: 600 }}>
                                VALIDITY STATUS
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '2px' }}>
                                <span style={{ fontSize: '1.2rem', fontWeight: 800, color: isSubActive ? (daysRemaining <= 30 ? '#f59e0b' : '#16a34a') : '#ef4444' }}>
                                    {daysRemaining != null ? `${daysRemaining} Days Remaining` : (isSubActive ? 'Active' : 'Expired')}
                                </span>
                                <span style={{ fontSize: '0.8rem', color: isDark ? '#94a3b8' : '#64748b' }}>
                                    Expires: {sub?.endDate ? new Date(sub.endDate).toLocaleDateString() : '—'}
                                </span>
                            </div>
                        </div>

                        {/* Visualizer applies */}
                        <div style={{ marginBottom: '1rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', fontWeight: 600, marginBottom: '6px' }}>
                                <span>3D Room Visualizer Applies</span>
                                <span>{appliedCount.toLocaleString()} / {maxApplies.toLocaleString()} used</span>
                            </div>
                            <div style={{
                                width: '100%',
                                height: '10px',
                                borderRadius: '5px',
                                background: isDark ? '#1e293b' : '#e2e8f0',
                                overflow: 'hidden'
                            }}>
                                <div style={{
                                    width: `${appliesPercent}%`,
                                    height: '100%',
                                    borderRadius: '5px',
                                    background: appliesPercent > 90 ? '#ef4444' : '#10b981',
                                    transition: 'width 0.4s ease'
                                }} />
                            </div>
                        </div>

                        <p style={{ fontSize: '0.8rem', color: isDark ? '#94a3b8' : '#64748b', margin: 0, lineHeight: 1.4 }}>
                            Applies are used whenever your staff renders or exports customized tile surfaces in Room Canvas.
                        </p>
                    </div>

                    <div style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: `1px solid ${isDark ? '#1e293b' : '#e2e8f0'}`, display: 'flex', justifyContent: 'flex-end' }}>
                        <button
                            type="button"
                            onClick={() => onOpenRenewModal?.(organization, sub)}
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                background: '#059669',
                                color: '#fff',
                                padding: '8px 16px',
                                borderRadius: '8px',
                                fontWeight: 600,
                                fontSize: '0.85rem',
                                border: 'none',
                                cursor: 'pointer'
                            }}
                        >
                            <CreditCard size={15} /> Renew / Extend Plan
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
