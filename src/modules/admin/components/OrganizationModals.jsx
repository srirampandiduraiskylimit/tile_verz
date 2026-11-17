import React, { useState, useEffect } from 'react';
import { Loader2, X, AlertTriangle, CheckCircle2, Calendar, ShieldCheck, Sparkles, Building2 } from 'lucide-react';
import { organizationApi } from '../../../services/api';
import { toastSuccess, toastError, getErrorMessage } from '../../../utils/toast';

/**
 * Modal to create a new organization with optional subscription details.
 */
export function CreateOrganizationModal({ isOpen, onClose, onSuccess, isDark }) {
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [phone, setPhone] = useState('');
    const [userLimit, setUserLimit] = useState(10);
    const [includeSubscription, setIncludeSubscription] = useState(true);
    const [plan, setPlan] = useState('premium');
    const [durationDays, setDurationDays] = useState(365);
    const [maxApplies, setMaxApplies] = useState(1000);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (isOpen) {
            setName('');
            setEmail('');
            setPhone('');
            setUserLimit(10);
            setIncludeSubscription(true);
            setPlan('premium');
            setDurationDays(365);
            setMaxApplies(1000);
            setError(null);
        }
    }, [isOpen]);

    if (!isOpen) return null;

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError(null);

        if (!name.trim() || !email.trim() || !phone.trim()) {
            setError('Organization name, contact email, and phone number are required.');
            return;
        }

        const limitNum = parseInt(userLimit, 10);
        if (isNaN(limitNum) || limitNum < 1) {
            setError('User limit must be at least 1.');
            return;
        }

        setLoading(true);
        try {
            const payload = {
                name: name.trim(),
                email: email.trim(),
                phone: phone.trim(),
                userLimit: limitNum,
            };

            if (includeSubscription) {
                payload.subscription = {
                    plan,
                    durationDays: parseInt(durationDays, 10) || 365,
                    maxApplies: parseInt(maxApplies, 10) || 1000,
                };
            }

            const res = await organizationApi.create(payload);
            toastSuccess(res?.message || `Organization "${name}" created successfully!`);
            onSuccess?.(res);
            onClose();
        } catch (err) {
            const msg = err.response?.data?.message || err.response?.data?.error || getErrorMessage(err, 'Failed to create organization');
            setError(msg);
            toastError(err, 'Failed to create organization');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="admin-modal-overlay" onClick={() => !loading && onClose()}>
            <div className="admin-modal org-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '540px', width: '100%' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <div style={{ padding: '8px', background: isDark ? 'rgba(56, 189, 248, 0.15)' : '#e0f2fe', borderRadius: '10px', color: '#0284c7' }}>
                            <Building2 size={20} />
                        </div>
                        <div>
                            <h3 style={{ margin: 0, fontSize: '1.25rem' }}>Create Organization</h3>
                            <p style={{ margin: 0, fontSize: '0.8rem', color: isDark ? '#94a3b8' : '#64748b' }}>
                                Register a new client organization with seat capacity &amp; plan
                            </p>
                        </div>
                    </div>
                    <button type="button" className="btn-icon" onClick={onClose} disabled={loading} style={{ border: 'none' }}>
                        <X size={18} />
                    </button>
                </div>

                <form onSubmit={handleSubmit}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                        <div className="admin-form-group" style={{ gridColumn: 'span 2' }}>
                            <label>Organization Name <span style={{ color: '#ef4444' }}>*</span></label>
                            <input
                                type="text"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="e.g. Acme Ceramics Ltd"
                                required
                                autoFocus
                            />
                        </div>

                        <div className="admin-form-group">
                            <label>Contact Email <span style={{ color: '#ef4444' }}>*</span></label>
                            <input
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="contact@acmeceramics.com"
                                required
                            />
                        </div>

                        <div className="admin-form-group">
                            <label>Phone Number <span style={{ color: '#ef4444' }}>*</span></label>
                            <input
                                type="tel"
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                                placeholder="+1 234 567 8900"
                                required
                            />
                        </div>

                        <div className="admin-form-group" style={{ gridColumn: 'span 2' }}>
                            <label>
                                User Limit (Seats) <span style={{ color: '#ef4444' }}>*</span>
                            </label>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                <input
                                    type="number"
                                    min="1"
                                    max="500"
                                    value={userLimit}
                                    onChange={(e) => setUserLimit(e.target.value)}
                                    required
                                    style={{ maxWidth: '140px' }}
                                />
                                <span style={{ fontSize: '0.82rem', color: isDark ? '#94a3b8' : '#64748b' }}>
                                    Maximum number of active user accounts allowed under this organization.
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Subscription Section */}
                    <div style={{
                        marginTop: '0.5rem',
                        marginBottom: '1rem',
                        padding: '1rem',
                        borderRadius: '12px',
                        background: isDark ? '#0f172a' : '#f8fafc',
                        border: `1px solid ${isDark ? '#1e293b' : '#e2e8f0'}`
                    }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: includeSubscription ? '0.75rem' : '0' }}>
                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer', margin: 0 }}>
                                <input
                                    type="checkbox"
                                    checked={includeSubscription}
                                    onChange={(e) => setIncludeSubscription(e.target.checked)}
                                />
                                <Sparkles size={16} color="#0284c7" />
                                Configure Initial Subscription
                            </label>
                            <span style={{ fontSize: '0.75rem', color: isDark ? '#94a3b8' : '#64748b' }}>
                                {includeSubscription ? 'Active on create' : 'Default 1-year standard'}
                            </span>
                        </div>

                        {includeSubscription && (
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.75rem', marginTop: '0.75rem' }}>
                                <div className="admin-form-group" style={{ margin: 0 }}>
                                    <label style={{ fontSize: '0.78rem' }}>Plan Tier</label>
                                    <select value={plan} onChange={(e) => setPlan(e.target.value)}>
                                        <option value="standard">Standard</option>
                                        <option value="premium">Premium</option>
                                        <option value="enterprise">Enterprise</option>
                                    </select>
                                </div>
                                <div className="admin-form-group" style={{ margin: 0 }}>
                                    <label style={{ fontSize: '0.78rem' }}>Duration (Days)</label>
                                    <select value={durationDays} onChange={(e) => setDurationDays(Number(e.target.value))}>
                                        <option value={30}>30 Days (1 Mo)</option>
                                        <option value={90}>90 Days (3 Mo)</option>
                                        <option value={180}>180 Days (6 Mo)</option>
                                        <option value={365}>365 Days (1 Yr)</option>
                                        <option value={730}>730 Days (2 Yrs)</option>
                                    </select>
                                </div>
                                <div className="admin-form-group" style={{ margin: 0 }}>
                                    <label style={{ fontSize: '0.78rem' }}>Max Tile Applies</label>
                                    <input
                                        type="number"
                                        min="100"
                                        step="100"
                                        value={maxApplies}
                                        onChange={(e) => setMaxApplies(e.target.value)}
                                    />
                                </div>
                            </div>
                        )}
                    </div>

                    {error && (
                        <div style={{
                            padding: '0.75rem',
                            marginBottom: '1rem',
                            borderRadius: '8px',
                            background: isDark ? 'rgba(239, 68, 68, 0.15)' : '#fee2e2',
                            color: isDark ? '#f87171' : '#dc2626',
                            fontSize: '0.85rem',
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '0.5rem'
                        }}>
                            <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                            <span>{error}</span>
                        </div>
                    )}

                    <div className="admin-modal-actions">
                        <button type="button" onClick={onClose} disabled={loading}>
                            Cancel
                        </button>
                        <button type="submit" disabled={loading} style={{ minWidth: '120px' }}>
                            {loading ? <Loader2 size={18} className="spin" /> : 'Create Organization'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

/**
 * Modal to edit organization details (name, phone, userLimit).
 * Validates against current active users count before lowering limit.
 */
export function EditOrganizationModal({ isOpen, onClose, organization, onSuccess, isDark }) {
    const [name, setName] = useState('');
    const [phone, setPhone] = useState('');
    const [userLimit, setUserLimit] = useState(10);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const activeUsersCount = organization?.stats?.activeUsers ?? 0;
    const orgId = organization?._id || organization?.id;

    useEffect(() => {
        if (isOpen && organization) {
            setName(organization.name || '');
            setPhone(organization.phone || '');
            setUserLimit(organization.userLimit || 10);
            setError(null);
        }
    }, [isOpen, organization]);

    if (!isOpen || !organization) return null;

    const limitNum = parseInt(userLimit, 10);
    const isLowerThanActive = !isNaN(limitNum) && limitNum < activeUsersCount;

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError(null);

        if (!name.trim() || !phone.trim()) {
            setError('Organization name and phone number are required.');
            return;
        }

        if (isNaN(limitNum) || limitNum < 1) {
            setError('User limit must be at least 1.');
            return;
        }

        if (limitNum < activeUsersCount) {
            setError(`Cannot reduce userLimit to ${limitNum}. The organization currently has ${activeUsersCount} active users.`);
            return;
        }

        setLoading(true);
        try {
            const res = await organizationApi.update(orgId, {
                name: name.trim(),
                phone: phone.trim(),
                userLimit: limitNum,
            });
            toastSuccess(res?.message || 'Organization updated successfully');
            onSuccess?.(res);
            onClose();
        } catch (err) {
            const msg = err.response?.data?.message || err.response?.data?.error || getErrorMessage(err, 'Failed to update organization');
            setError(msg);
            toastError(err, 'Failed to update organization');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="admin-modal-overlay" onClick={() => !loading && onClose()}>
            <div className="admin-modal org-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '480px', width: '100%' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <div style={{ padding: '8px', background: isDark ? 'rgba(56, 189, 248, 0.15)' : '#e0f2fe', borderRadius: '10px', color: '#0284c7' }}>
                            <Building2 size={20} />
                        </div>
                        <div>
                            <h3 style={{ margin: 0, fontSize: '1.25rem' }}>Edit Organization</h3>
                            <p style={{ margin: 0, fontSize: '0.8rem', color: isDark ? '#94a3b8' : '#64748b' }}>
                                Update organization contact details and seat capacity
                            </p>
                        </div>
                    </div>
                    <button type="button" className="btn-icon" onClick={onClose} disabled={loading} style={{ border: 'none' }}>
                        <X size={18} />
                    </button>
                </div>

                <form onSubmit={handleSubmit}>
                    <div className="admin-form-group">
                        <label>Organization Name <span style={{ color: '#ef4444' }}>*</span></label>
                        <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            required
                        />
                    </div>

                    <div className="admin-form-group">
                        <label>Contact Phone <span style={{ color: '#ef4444' }}>*</span></label>
                        <input
                            type="tel"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            required
                        />
                    </div>

                    <div className="admin-form-group">
                        <label>
                            User Limit (Active User Seats) <span style={{ color: '#ef4444' }}>*</span>
                        </label>
                        <input
                            type="number"
                            min="1"
                            value={userLimit}
                            onChange={(e) => setUserLimit(e.target.value)}
                            required
                        />
                        <div style={{
                            marginTop: '6px',
                            fontSize: '0.8rem',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '5px',
                            color: isLowerThanActive ? '#ef4444' : (isDark ? '#94a3b8' : '#64748b')
                        }}>
                            {isLowerThanActive ? <AlertTriangle size={14} color="#ef4444" /> : <ShieldCheck size={14} />}
                            <span>
                                Currently active users: <strong>{activeUsersCount}</strong>. Limit cannot be lower than active count.
                            </span>
                        </div>
                    </div>

                    {error && (
                        <div style={{
                            padding: '0.75rem',
                            marginBottom: '1rem',
                            borderRadius: '8px',
                            background: isDark ? 'rgba(239, 68, 68, 0.15)' : '#fee2e2',
                            color: isDark ? '#f87171' : '#dc2626',
                            fontSize: '0.85rem',
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '0.5rem'
                        }}>
                            <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                            <span>{error}</span>
                        </div>
                    )}

                    <div className="admin-modal-actions">
                        <button type="button" onClick={onClose} disabled={loading}>
                            Cancel
                        </button>
                        <button type="submit" disabled={loading || isLowerThanActive}>
                            {loading ? <Loader2 size={18} className="spin" /> : 'Save Changes'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

/**
 * Modal to renew organization subscription.
 * Accessible to SuperAdmin and Org Admin.
 */
export function RenewSubscriptionModal({ isOpen, onClose, organization, subscription, onSuccess, isDark }) {
    const [plan, setPlan] = useState('premium');
    const [durationDays, setDurationDays] = useState(365);
    const [maxApplies, setMaxApplies] = useState(5000);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const orgId = organization?._id || organization?.id || subscription?.organizationId?._id || subscription?.organizationId;
    const orgName = organization?.name || subscription?.organizationId?.name || 'Organization';

    useEffect(() => {
        if (isOpen) {
            setPlan(subscription?.plan || 'premium');
            setDurationDays(365);
            setMaxApplies(subscription?.maxApplies ? subscription.maxApplies * 2 : 5000);
            setError(null);
        }
    }, [isOpen, subscription]);

    if (!isOpen) return null;

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError(null);

        if (!orgId) {
            setError('Organization ID is missing.');
            return;
        }

        setLoading(true);
        try {
            const payload = {
                plan,
                durationDays: parseInt(durationDays, 10) || 365,
                maxApplies: parseInt(maxApplies, 10) || 5000,
            };

            const res = await organizationApi.renewSubscription(orgId, payload);
            toastSuccess(res?.message || `Subscription renewed successfully for ${orgName}!`);
            onSuccess?.(res);
            onClose();
        } catch (err) {
            const msg = err.response?.data?.message || err.response?.data?.error || getErrorMessage(err, 'Failed to renew subscription');
            setError(msg);
            toastError(err, 'Failed to renew subscription');
        } finally {
            setLoading(false);
        }
    };

    const isCurrentActive = subscription?.status === 'active';

    return (
        <div className="admin-modal-overlay" onClick={() => !loading && onClose()}>
            <div className="admin-modal org-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '500px', width: '100%' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <div style={{ padding: '8px', background: isDark ? 'rgba(34, 197, 94, 0.15)' : '#dcfce7', borderRadius: '10px', color: '#16a34a' }}>
                            <Calendar size={20} />
                        </div>
                        <div>
                            <h3 style={{ margin: 0, fontSize: '1.25rem' }}>Renew Subscription</h3>
                            <p style={{ margin: 0, fontSize: '0.8rem', color: isDark ? '#94a3b8' : '#64748b' }}>
                                Extend validity &amp; tile visualizer quota for <strong>{orgName}</strong>
                            </p>
                        </div>
                    </div>
                    <button type="button" className="btn-icon" onClick={onClose} disabled={loading} style={{ border: 'none' }}>
                        <X size={18} />
                    </button>
                </div>

                {/* Current status pill */}
                {subscription && (
                    <div style={{
                        padding: '0.75rem 1rem',
                        borderRadius: '10px',
                        background: isDark ? '#0f172a' : '#f1f5f9',
                        border: `1px solid ${isDark ? '#1e293b' : '#e2e8f0'}`,
                        marginBottom: '1.25rem',
                        fontSize: '0.82rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between'
                    }}>
                        <div>
                            <div style={{ fontWeight: 700, textTransform: 'capitalize' }}>
                                Current: {subscription.plan || 'Standard'} ({subscription.status})
                            </div>
                            <div style={{ color: isDark ? '#94a3b8' : '#64748b', marginTop: '2px' }}>
                                {subscription.daysRemaining != null ? `${subscription.daysRemaining} days remaining` : 'Active'}
                                {subscription.appliedCount != null ? ` • ${subscription.appliedCount} applied` : ''}
                            </div>
                        </div>
                        <span style={{
                            padding: '3px 8px',
                            borderRadius: '6px',
                            fontWeight: 700,
                            fontSize: '0.75rem',
                            background: isCurrentActive ? (isDark ? 'rgba(34, 197, 94, 0.2)' : '#dcfce7') : (isDark ? 'rgba(239, 68, 68, 0.2)' : '#fee2e2'),
                            color: isCurrentActive ? (isDark ? '#4ade80' : '#15803d') : (isDark ? '#f87171' : '#b91c1c')
                        }}>
                            {isCurrentActive ? 'Active' : 'Expired'}
                        </span>
                    </div>
                )}

                <form onSubmit={handleSubmit}>
                    <div className="admin-form-group">
                        <label>Select Plan Tier</label>
                        <select value={plan} onChange={(e) => setPlan(e.target.value)}>
                            <option value="standard">Standard (Basic visualizer access)</option>
                            <option value="premium">Premium (Recommended)</option>
                            <option value="enterprise">Enterprise (High volume &amp; priority)</option>
                        </select>
                    </div>

                    <div className="admin-form-group">
                        <label>Duration Extension</label>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', marginBottom: '8px' }}>
                            {[
                                { label: '30 Days', val: 30 },
                                { label: '90 Days', val: 90 },
                                { label: '180 Days', val: 180 },
                                { label: '1 Year (365d)', val: 365 },
                                { label: '2 Years (730d)', val: 730 },
                            ].map((preset) => (
                                <button
                                    key={preset.val}
                                    type="button"
                                    onClick={() => setDurationDays(preset.val)}
                                    style={{
                                        padding: '7px 10px',
                                        borderRadius: '8px',
                                        fontSize: '0.8rem',
                                        fontWeight: 600,
                                        border: durationDays === preset.val ? '2px solid #000F45' : `1px solid ${isDark ? '#334155' : '#cbd5e1'}`,
                                        background: durationDays === preset.val ? (isDark ? 'rgba(56, 189, 248, 0.15)' : '#e0f2fe') : (isDark ? '#1e293b' : '#fff'),
                                        color: durationDays === preset.val ? (isDark ? '#38bdf8' : '#000F45') : (isDark ? '#cbd5e1' : '#475569'),
                                        cursor: 'pointer'
                                    }}
                                >
                                    {preset.label}
                                </button>
                            ))}
                        </div>
                        <input
                            type="number"
                            min="1"
                            value={durationDays}
                            onChange={(e) => setDurationDays(Number(e.target.value))}
                            placeholder="Custom days"
                        />
                        <span style={{ fontSize: '0.78rem', color: isDark ? '#94a3b8' : '#64748b', display: 'block', marginTop: '4px' }}>
                            {isCurrentActive ? 'Will extend from current end date.' : 'Will reset starting from today.'}
                        </span>
                    </div>

                    <div className="admin-form-group">
                        <label>Max Visualizer Applies Quota</label>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', marginBottom: '8px' }}>
                            {[1000, 2500, 5000, 10000].map((num) => (
                                <button
                                    key={num}
                                    type="button"
                                    onClick={() => setMaxApplies(num)}
                                    style={{
                                        padding: '7px 10px',
                                        borderRadius: '8px',
                                        fontSize: '0.8rem',
                                        fontWeight: 600,
                                        border: maxApplies === num ? '2px solid #000F45' : `1px solid ${isDark ? '#334155' : '#cbd5e1'}`,
                                        background: maxApplies === num ? (isDark ? 'rgba(56, 189, 248, 0.15)' : '#e0f2fe') : (isDark ? '#1e293b' : '#fff'),
                                        color: maxApplies === num ? (isDark ? '#38bdf8' : '#000F45') : (isDark ? '#cbd5e1' : '#475569'),
                                        cursor: 'pointer'
                                    }}
                                >
                                    {num.toLocaleString()} Applies
                                </button>
                            ))}
                        </div>
                        <input
                            type="number"
                            min="100"
                            step="100"
                            value={maxApplies}
                            onChange={(e) => setMaxApplies(Number(e.target.value))}
                            placeholder="Max applies count"
                        />
                    </div>

                    {error && (
                        <div style={{
                            padding: '0.75rem',
                            marginBottom: '1rem',
                            borderRadius: '8px',
                            background: isDark ? 'rgba(239, 68, 68, 0.15)' : '#fee2e2',
                            color: isDark ? '#f87171' : '#dc2626',
                            fontSize: '0.85rem',
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '0.5rem'
                        }}>
                            <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                            <span>{error}</span>
                        </div>
                    )}

                    <div className="admin-modal-actions">
                        <button type="button" onClick={onClose} disabled={loading}>
                            Cancel
                        </button>
                        <button type="submit" disabled={loading} style={{ background: '#059669', borderColor: '#059669' }}>
                            {loading ? <Loader2 size={18} className="spin" /> : 'Confirm Renewal'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
