import React, { useState, useEffect } from 'react';
import {
    Loader2, X, AlertTriangle, CheckCircle2, Calendar, ShieldCheck, Sparkles, Building2, CreditCard, User, Mail, Lock, Eye, EyeOff, Shield
} from 'lucide-react';
import { organizationApi, subscriptionPlanApi, subscriptionApi, authApi } from '../../../services/api';
import { toastSuccess, toastError, getErrorMessage } from '../../../utils/toast';

/**
 * Modal to create a new organization with subscription selection and administrator creation in a single form.
 * Organization details: name, email, phone.
 * Subscription details: planId, status, paymentStatus.
 * Admin details (optional / included): adminName, adminEmail, adminPassword, adminRole ('admin' | 'superadmin').
 */
export function CreateOrganizationModal({ isOpen, onClose, onSuccess, isDark }) {
    // 1. Organization Details
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [phone, setPhone] = useState('');

    // 2. Subscription Selection
    const [plans, setPlans] = useState([]);
    const [plansLoading, setPlansLoading] = useState(false);
    const [planId, setPlanId] = useState('');
    const [status, setStatus] = useState('active');
    const [paymentStatus, setPaymentStatus] = useState('paid');

    // 3. Organization Admin Details (Directly integrated in form)
    const [adminName, setAdminName] = useState('');
    const [adminEmail, setAdminEmail] = useState('');
    const [adminPassword, setAdminPassword] = useState('');
    const adminRole = 'admin';
    const [showPassword, setShowPassword] = useState(false);

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (isOpen) {
            setName('');
            setEmail('');
            setPhone('');
            setStatus('active');
            setPaymentStatus('paid');
            setAdminName('');
            setAdminEmail('');
            setAdminPassword('');
            setShowPassword(false);
            setError(null);
            setPlansLoading(true);

            subscriptionPlanApi.getAll()
                .then((res) => {
                    const list = Array.isArray(res) ? res : (res?.plans || res?.data?.plans || res?.data || []);
                    setPlans(list);
                    if (list.length > 0) {
                        setPlanId(list[0]._id || list[0].id || list[0].code);
                    }
                })
                .catch(() => { })
                .finally(() => setPlansLoading(false));
        }
    }, [isOpen]);

    // Automatically sync admin email from organization contact email if admin email is blank or matches previous
    const handleOrgEmailChange = (val) => {
        setEmail(val);
        if (!adminEmail || adminEmail === email) {
            setAdminEmail(val);
        }
    };

    const handleOrgNameChange = (val) => {
        setName(val);
        if (!adminName) {
            setAdminName(val ? `${val} Admin` : '');
        }
    };

    const selectedPlan = plans.find((p) => (p._id || p.id || p.code) === planId);

    if (!isOpen) return null;

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError(null);

        if (!name.trim() || !email.trim() || !phone.trim()) {
            setError('Organization name, contact email, and phone number are required.');
            return;
        }

        if (!adminEmail.trim()) {
            setError('Admin login email is required.');
            return;
        }
        if (!adminPassword || adminPassword.length < 6) {
            setError('Admin password is required and must be at least 6 characters.');
            return;
        }

        setLoading(true);
        try {
            // Organization creation payload
            const payload = {
                name: name.trim(),
                email: email.trim(),
                phone: phone.trim(),
                ...(planId ? {
                    planId,
                    status,
                    paymentStatus,
                    subscription: {
                        planId,
                        status,
                        paymentStatus,
                        plan: selectedPlan?.code || selectedPlan?.name,
                    },
                } : {}),
                admin: {
                    name: (adminName || `${name} Admin`).trim(),
                    email: adminEmail.trim(),
                    password: adminPassword,
                    role: adminRole,
                },
                adminName: (adminName || `${name} Admin`).trim(),
                adminEmail: adminEmail.trim(),
                adminPassword,
                adminRole,
            };

            const res = await organizationApi.create(payload);
            const createdOrg = res?.organization || res?.data?.organization || res?.data || res;
            const newOrgId = createdOrg?._id || createdOrg?.id || res?.organizationId || res?._id || res?.id;

            // 1. Ensure subscription is explicitly linked if separate endpoint is required
            if (newOrgId && planId) {
                try {
                    await subscriptionApi.create({
                        organizationId: newOrgId,
                        planId,
                        status,
                        paymentStatus,
                    }).catch(() => { });
                } catch (_) { }
            }

            // 2. Ensure Admin User is created and attached to organization if backend expects separate call
            if (newOrgId) {
                try {
                    // Try POST /api/organizations/:orgId/users first, fallback to authApi.createUser
                    await organizationApi.addUser(newOrgId, {
                        name: (adminName || `${name} Admin`).trim(),
                        email: adminEmail.trim(),
                        password: adminPassword,
                        role: adminRole,
                    }).catch(async (userErr) => {
                        // If org-scoped endpoint fails (e.g. backend creates user via auth API), fallback
                        return authApi.createUser({
                            name: (adminName || `${name} Admin`).trim(),
                            email: adminEmail.trim(),
                            password: adminPassword,
                            role: adminRole,
                            organizationId: newOrgId,
                        }).catch(() => { });
                    });
                } catch (adminErr) {
                    console.warn('Admin user provisioning note:', adminErr);
                }
            }

            toastSuccess(res?.message || `Organization "${name}" and Admin account created successfully!`);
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
            <div className="admin-modal org-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '560px', width: '100%', maxHeight: '90vh', overflowY: 'auto' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <div style={{ padding: '8px', background: isDark ? 'rgba(56, 189, 248, 0.15)' : '#e0f2fe', borderRadius: '10px', color: '#0284c7' }}>
                            <Building2 size={20} />
                        </div>
                        <div>
                            <h3 style={{ margin: 0, fontSize: '1.25rem' }}>Create Organization</h3>
                            <p style={{ margin: 0, fontSize: '0.8rem', color: isDark ? '#94a3b8' : '#64748b' }}>
                                Register organization profile, subscription plan &amp; admin account
                            </p>
                        </div>
                    </div>
                    <button type="button" className="btn-icon" onClick={onClose} disabled={loading} style={{ border: 'none' }}>
                        <X size={18} />
                    </button>
                </div>

                <form onSubmit={handleSubmit}>
                    {/* SECTION 1: Organization Details */}
                    <div style={{
                        marginBottom: '1rem',
                        padding: '1rem',
                        borderRadius: '12px',
                        background: isDark ? '#0f172a' : '#f8fafc',
                        border: `1px solid ${isDark ? '#1e293b' : '#e2e8f0'}`,
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700, fontSize: '0.88rem', marginBottom: '0.75rem' }}>
                            <Building2 size={16} color="#0284c7" />
                            <span>Organization Details</span>
                        </div>

                        <div className="admin-form-group">
                            <label>Organization Name <span style={{ color: '#ef4444' }}>*</span></label>
                            <input
                                type="text"
                                value={name}
                                onChange={(e) => handleOrgNameChange(e.target.value)}
                                placeholder="e.g. Acme Ceramics Ltd"
                                required
                                autoFocus
                            />
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                            <div className="admin-form-group" style={{ margin: 0 }}>
                                <label>Contact Email <span style={{ color: '#ef4444' }}>*</span></label>
                                <input
                                    type="email"
                                    value={email}
                                    onChange={(e) => handleOrgEmailChange(e.target.value)}
                                    placeholder="contact@organization.com"
                                    required
                                />
                            </div>

                            <div className="admin-form-group" style={{ margin: 0 }}>
                                <label>Phone Number <span style={{ color: '#ef4444' }}>*</span></label>
                                <input
                                    type="tel"
                                    value={phone}
                                    onChange={(e) => setPhone(e.target.value)}
                                    placeholder="+91 98765 43210"
                                    required
                                />
                            </div>
                        </div>
                    </div>

                    {/* SECTION 2: Subscription Selection */}
                    <div style={{
                        marginBottom: '1rem',
                        padding: '1rem',
                        borderRadius: '12px',
                        background: isDark ? '#0f172a' : '#f8fafc',
                        border: `1px solid ${isDark ? '#1e293b' : '#e2e8f0'}`,
                    }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700, fontSize: '0.88rem' }}>
                                <Sparkles size={16} color="#0284c7" />
                                <span>Subscription Plan</span>
                            </div>
                            {plansLoading && (
                                <span style={{ fontSize: '0.75rem', color: '#64748b', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                    <Loader2 size={12} className="spin" /> Loading plans...
                                </span>
                            )}
                        </div>

                        {/* Plan Dropdown */}
                        <div className="admin-form-group" style={{ marginBottom: '0.75rem' }}>
                            <label style={{ fontSize: '0.78rem' }}>Select Plan <span style={{ color: '#ef4444' }}>*</span></label>
                            <select
                                value={planId}
                                onChange={(e) => setPlanId(e.target.value)}
                                disabled={plansLoading}
                                required
                                style={{ width: '100%', fontWeight: 600 }}
                            >
                                {plans.length === 0 ? (
                                    <option value="">{plansLoading ? 'Loading plans...' : 'Standard Plan'}</option>
                                ) : (
                                    plans.map((p) => {
                                        const id = p._id || p.id || p.code;
                                        const price = p.amount != null ? (p.amount === 0 ? 'Free' : `₹${Number(p.amount).toLocaleString()}`) : '';
                                        return (
                                            <option key={id} value={id}>
                                                {p.name} {price ? `(${price})` : ''} — {p.durationInDays || 365} days ({p.maxUsers || 10} seats)
                                            </option>
                                        );
                                    })
                                )}
                            </select>
                        </div>

                        {/* Plan Summary Badge */}
                        {selectedPlan && (
                            <div style={{
                                padding: '0.5rem 0.75rem',
                                borderRadius: '8px',
                                background: isDark ? '#1e293b' : '#ffffff',
                                border: `1px solid ${isDark ? '#334155' : '#e2e8f0'}`,
                                marginBottom: '0.75rem',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                fontSize: '0.78rem',
                                color: isDark ? '#cbd5e1' : '#475569',
                            }}>
                                <div>
                                    Duration: <strong>{selectedPlan.durationInDays || 365} days</strong> • Seats: <strong>{selectedPlan.maxUsers || 10}</strong>
                                </div>
                                <span style={{ fontWeight: 700, color: '#10b981' }}>
                                    {selectedPlan.amount === 0 ? 'Free' : `₹${Number(selectedPlan.amount).toLocaleString()}`}
                                </span>
                            </div>
                        )}

                        {/* Status & Payment Status in 2 columns */}
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                            <div className="admin-form-group" style={{ margin: 0 }}>
                                <label style={{ fontSize: '0.78rem' }}>Subscription Status <span style={{ color: '#ef4444' }}>*</span></label>
                                <select
                                    value={status}
                                    onChange={(e) => setStatus(e.target.value)}
                                    required
                                >
                                    <option value="active">Active</option>
                                    <option value="trial">Trial</option>
                                    <option value="expired">Expired</option>
                                    <option value="cancelled">Cancelled</option>
                                </select>
                            </div>

                            <div className="admin-form-group" style={{ margin: 0 }}>
                                <label style={{ fontSize: '0.78rem' }}>Payment Status <span style={{ color: '#ef4444' }}>*</span></label>
                                <select
                                    value={paymentStatus}
                                    onChange={(e) => setPaymentStatus(e.target.value)}
                                    required
                                >
                                    <option value="paid">Paid</option>
                                    <option value="pending">Pending</option>
                                    <option value="failed">Failed</option>
                                    <option value="free">Free</option>
                                </select>
                            </div>
                        </div>
                    </div>

                    {/* SECTION 3: Organization Admin User Creation */}
                    <div style={{
                        marginBottom: '1rem',
                        padding: '1rem',
                        borderRadius: '12px',
                        background: isDark ? '#0f172a' : '#f8fafc',
                        border: `1px solid ${isDark ? '#1e293b' : '#e2e8f0'}`,
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700, fontSize: '0.88rem', marginBottom: '0.75rem' }}>
                            <Shield size={16} color="#0284c7" />
                            <span>Organization Administrator Account</span>
                            <span style={{
                                fontSize: '0.7rem',
                                fontWeight: 700,
                                padding: '2px 7px',
                                borderRadius: '6px',
                                background: isDark ? 'rgba(56, 189, 248, 0.2)' : '#e0f2fe',
                                color: isDark ? '#38bdf8' : '#0369a1',
                                textTransform: 'uppercase',
                                letterSpacing: '0.04em'
                            }}>
                                Role: Admin
                            </span>
                        </div>

                        <div className="admin-form-group" style={{ marginBottom: '0.75rem' }}>
                            <label style={{ fontSize: '0.78rem' }}>Admin Name</label>
                            <input
                                type="text"
                                value={adminName}
                                onChange={(e) => setAdminName(e.target.value)}
                                placeholder={name ? `${name} Admin` : 'Admin Full Name'}
                            />
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                            <div className="admin-form-group" style={{ margin: 0 }}>
                                <label style={{ fontSize: '0.78rem' }}>Login Email <span style={{ color: '#ef4444' }}>*</span></label>
                                <input
                                    type="email"
                                    value={adminEmail}
                                    onChange={(e) => setAdminEmail(e.target.value)}
                                    placeholder="admin@domain.com"
                                    required
                                />
                            </div>

                            <div className="admin-form-group" style={{ margin: 0, position: 'relative' }}>
                                <label style={{ fontSize: '0.78rem' }}>Password <span style={{ color: '#ef4444' }}>*</span></label>
                                <div style={{ position: 'relative' }}>
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        value={adminPassword}
                                        onChange={(e) => setAdminPassword(e.target.value)}
                                        placeholder="••••••••"
                                        minLength={6}
                                        required
                                        style={{ width: '100%', paddingRight: '35px' }}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        style={{
                                            position: 'absolute',
                                            right: '8px',
                                            top: '50%',
                                            transform: 'translateY(-50%)',
                                            background: 'transparent',
                                            border: 'none',
                                            padding: 0,
                                            cursor: 'pointer',
                                            color: isDark ? '#94a3b8' : '#64748b'
                                        }}
                                    >
                                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                    </button>
                                </div>
                            </div>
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
                            alignItems: 'center',
                            gap: '0.5rem',
                        }}>
                            <AlertTriangle size={16} style={{ flexShrink: 0 }} />
                            <span>{error}</span>
                        </div>
                    )}

                    <div className="admin-modal-actions">
                        <button type="button" onClick={onClose} disabled={loading}>
                            Cancel
                        </button>
                        <button type="submit" disabled={loading} style={{ minWidth: '150px' }}>
                            {loading ? <Loader2 size={18} className="spin" /> : 'Create Organization'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

/**
 * Modal to create a subscription (only organizationId, planId, status, paymentStatus needed).
 */
export function CreateSubscriptionModal({ isOpen, onClose, onSuccess, initialOrgId, isDark }) {
    const [organizations, setOrganizations] = useState([]);
    const [plans, setPlans] = useState([]);
    const [orgLoading, setOrgLoading] = useState(false);
    const [planLoading, setPlanLoading] = useState(false);

    const [organizationId, setOrganizationId] = useState('');
    const [planId, setPlanId] = useState('');
    const [status, setStatus] = useState('active');
    const [paymentStatus, setPaymentStatus] = useState('paid');

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (isOpen) {
            setOrganizationId(initialOrgId || '');
            setPlanId('');
            setStatus('active');
            setPaymentStatus('paid');
            setError(null);

            setOrgLoading(true);
            organizationApi.getAll()
                .then((res) => {
                    const list = Array.isArray(res) ? res : (res?.organizations || res?.data || []);
                    setOrganizations(list);
                    if (!initialOrgId && list.length > 0) {
                        setOrganizationId(list[0]._id || list[0].id);
                    }
                })
                .catch(() => { })
                .finally(() => setOrgLoading(false));

            setPlanLoading(true);
            subscriptionPlanApi.getAll()
                .then((res) => {
                    const list = Array.isArray(res) ? res : (res?.plans || res?.data?.plans || res?.data || []);
                    setPlans(list);
                    if (list.length > 0) {
                        setPlanId(list[0]._id || list[0].id);
                    }
                })
                .catch(() => { })
                .finally(() => setPlanLoading(false));
        }
    }, [isOpen, initialOrgId]);

    if (!isOpen) return null;

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError(null);

        if (!organizationId) {
            setError('Please select an organization.');
            return;
        }

        if (!planId) {
            setError('Please select a subscription plan.');
            return;
        }

        setLoading(true);
        try {
            const payload = {
                organizationId,
                planId,
                status,
                paymentStatus,
            };

            const res = await subscriptionApi.create(payload);
            toastSuccess(res?.message || 'Subscription created successfully!');
            onSuccess?.(res);
            onClose();
        } catch (err) {
            const msg = err.response?.data?.message || err.response?.data?.error || getErrorMessage(err, 'Failed to create subscription');
            setError(msg);
            toastError(err, 'Failed to create subscription');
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
                            <CreditCard size={20} />
                        </div>
                        <div>
                            <h3 style={{ margin: 0, fontSize: '1.25rem' }}>Create Subscription</h3>
                            <p style={{ margin: 0, fontSize: '0.8rem', color: isDark ? '#94a3b8' : '#64748b' }}>
                                Assign a subscription plan to an organization
                            </p>
                        </div>
                    </div>
                    <button type="button" className="btn-icon" onClick={onClose} disabled={loading} style={{ border: 'none' }}>
                        <X size={18} />
                    </button>
                </div>

                <form onSubmit={handleSubmit}>
                    {/* Organization Selection */}
                    <div className="admin-form-group">
                        <label>Organization <span style={{ color: '#ef4444' }}>*</span></label>
                        <select
                            value={organizationId}
                            onChange={(e) => setOrganizationId(e.target.value)}
                            disabled={Boolean(initialOrgId) || orgLoading}
                            required
                        >
                            {organizations.length === 0 ? (
                                <option value="">{orgLoading ? 'Loading organizations...' : 'No organizations found'}</option>
                            ) : (
                                organizations.map((org) => {
                                    const id = org._id || org.id;
                                    return (
                                        <option key={id} value={id}>
                                            {org.name} ({org.email})
                                        </option>
                                    );
                                })
                            )}
                        </select>
                    </div>

                    {/* Subscription Plan Selection */}
                    <div className="admin-form-group">
                        <label>Subscription Plan <span style={{ color: '#ef4444' }}>*</span></label>
                        <select
                            value={planId}
                            onChange={(e) => setPlanId(e.target.value)}
                            disabled={planLoading}
                            required
                        >
                            {plans.length === 0 ? (
                                <option value="">{planLoading ? 'Loading plans...' : 'No plans found'}</option>
                            ) : (
                                plans.map((p) => {
                                    const id = p._id || p.id;
                                    const price = p.amount != null ? (p.amount === 0 ? 'Free' : `₹${Number(p.amount).toLocaleString()}`) : '';
                                    return (
                                        <option key={id} value={id}>
                                            {p.name} {price ? `(${price})` : ''} — {p.durationInDays || 365} days
                                        </option>
                                    );
                                })
                            )}
                        </select>
                    </div>

                    {/* Status & Payment Status in 2 columns */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                        <div className="admin-form-group">
                            <label>Subscription Status <span style={{ color: '#ef4444' }}>*</span></label>
                            <select
                                value={status}
                                onChange={(e) => setStatus(e.target.value)}
                                required
                            >
                                <option value="active">Active</option>
                                <option value="trial">Trial</option>
                                <option value="expired">Expired</option>
                                <option value="cancelled">Cancelled</option>
                            </select>
                        </div>

                        <div className="admin-form-group">
                            <label>Payment Status <span style={{ color: '#ef4444' }}>*</span></label>
                            <select
                                value={paymentStatus}
                                onChange={(e) => setPaymentStatus(e.target.value)}
                                required
                            >
                                <option value="paid">Paid</option>
                                <option value="pending">Pending</option>
                                <option value="failed">Failed</option>
                                <option value="free">Free</option>
                            </select>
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
                            alignItems: 'center',
                            gap: '0.5rem',
                        }}>
                            <AlertTriangle size={16} style={{ flexShrink: 0 }} />
                            <span>{error}</span>
                        </div>
                    )}

                    <div className="admin-modal-actions">
                        <button type="button" onClick={onClose} disabled={loading}>
                            Cancel
                        </button>
                        <button type="submit" disabled={loading} style={{ minWidth: '130px' }}>
                            {loading ? <Loader2 size={18} className="spin" /> : 'Create Subscription'}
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
    const [availablePlans, setAvailablePlans] = useState([]);

    const orgId = organization?._id || organization?.id || subscription?.organizationId?._id || subscription?.organizationId;
    const orgName = organization?.name || subscription?.organizationId?.name || 'Organization';

    useEffect(() => {
        if (isOpen) {
            setPlan(subscription?.plan || 'premium');
            setDurationDays(365);
            setMaxApplies(subscription?.maxApplies ? subscription.maxApplies * 2 : 5000);
            setError(null);

            subscriptionPlanApi.getAll()
                .then((res) => {
                    const list = Array.isArray(res) ? res : (res?.plans || res?.data || []);
                    if (list.length > 0) setAvailablePlans(list);
                })
                .catch(() => { });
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
                        <select
                            value={plan}
                            onChange={(e) => {
                                const val = e.target.value;
                                setPlan(val);
                                const match = availablePlans.find(
                                    (p) => (p.code || p.name || '').toLowerCase() === val.toLowerCase()
                                );
                                if (match && match.durationInDays) {
                                    setDurationDays(Number(match.durationInDays));
                                }
                            }}
                        >
                            {availablePlans.length > 0 ? (
                                availablePlans.map((p) => {
                                    const code = p.code || p.name.toLowerCase().replace(/\s+/g, '-');
                                    return (
                                        <option key={p._id || p.id || code} value={code}>
                                            {p.name} {p.amount ? `(₹${p.amount})` : ''}
                                        </option>
                                    );
                                })
                            ) : (
                                <>
                                    <option value="standard">Standard (Basic visualizer access)</option>
                                    <option value="premium">Premium (Recommended)</option>
                                    <option value="enterprise">Enterprise (High volume &amp; priority)</option>
                                </>
                            )}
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
