import React, { useState, useEffect, useMemo } from 'react';
import {
    Sparkles, Plus, Edit3, Trash2, CheckCircle2,
    Loader2, AlertTriangle, X, Shield, Calendar, Users, DollarSign
} from 'lucide-react';
import { subscriptionPlanApi } from '../../../services/api';
import { confirmToast, toastError, toastSuccess } from '../../../utils/toast';

export default function SubscriptionPlansModule({ isDark }) {
    const [plans, setPlans] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');

    // Modal state
    const [modalOpen, setModalOpen] = useState(false);
    const [editingPlan, setEditingPlan] = useState(null);
    const [formData, setFormData] = useState({
        name: '',
        code: '',
        description: '',
        amount: 0,
        maxUsers: 10,
        durationInDays: 365,
        isTrial: false,
        features: '',
    });
    const [saving, setSaving] = useState(false);
    const [formError, setFormError] = useState(null);

    const loadPlans = async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await subscriptionPlanApi.getAll();
            const list = Array.isArray(res) ? res : (res?.plans || res?.data || []);
            setPlans(list);
        } catch (err) {
            setError(err.response?.data?.error || err.response?.data?.message || 'Failed to load subscription plans');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadPlans();
    }, []);

    const openCreateModal = () => {
        setEditingPlan(null);
        setFormData({
            name: '',
            code: '',
            description: '',
            amount: 0,
            maxUsers: 10,
            durationInDays: 365,
            isTrial: false,
            features: '3D Room Visualizer, High Resolution Export, Unlimited Tile Browsing',
        });
        setFormError(null);
        setModalOpen(true);
    };

    const openEditModal = (plan) => {
        setEditingPlan(plan);
        const featuresStr = Array.isArray(plan.features) ? plan.features.join(', ') : (plan.features || '');
        setFormData({
            name: plan.name || '',
            code: plan.code || '',
            description: plan.description || '',
            amount: plan.amount != null ? plan.amount : 0,
            maxUsers: plan.maxUsers || 10,
            durationInDays: plan.durationInDays || 365,
            isTrial: Boolean(plan.isTrial),
            features: featuresStr,
        });
        setFormError(null);
        setModalOpen(true);
    };

    const handleDeletePlan = async (plan) => {
        const planId = plan._id || plan.id;
        const ok = await confirmToast({
            title: `Delete Plan "${plan.name}"?`,
            description: 'This will remove the subscription plan template. Existing subscribed organizations will not be affected.',
            confirmLabel: 'Delete Plan',
        });
        if (!ok) return;

        try {
            await subscriptionPlanApi.delete(planId);
            toastSuccess(`Plan "${plan.name}" deleted`);
            setPlans((prev) => prev.filter((p) => (p._id || p.id) !== planId));
        } catch (err) {
            toastError(err, 'Failed to delete plan');
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setFormError(null);

        if (!formData.name.trim() || !formData.code.trim()) {
            setFormError('Plan name and unique code are required.');
            return;
        }

        const featuresArray = formData.features
            ? formData.features.split(',').map((f) => f.trim()).filter(Boolean)
            : [];

        const payload = {
            name: formData.name.trim(),
            code: formData.code.trim().toLowerCase(),
            description: formData.description.trim(),
            amount: Number(formData.amount) || 0,
            maxUsers: Number(formData.maxUsers) || 1,
            durationInDays: Number(formData.durationInDays) || 30,
            isTrial: Boolean(formData.isTrial),
            features: featuresArray,
        };

        setSaving(true);
        try {
            if (editingPlan) {
                const planId = editingPlan._id || editingPlan.id;
                const res = await subscriptionPlanApi.update(planId, payload);
                toastSuccess(res?.message || `Plan "${payload.name}" updated successfully`);
            } else {
                const res = await subscriptionPlanApi.create(payload);
                toastSuccess(res?.message || `Plan "${payload.name}" created successfully`);
            }
            setModalOpen(false);
            loadPlans();
        } catch (err) {
            const msg = err.response?.data?.message || err.response?.data?.error || 'Failed to save plan';
            setFormError(msg);
            toastError(err, 'Failed to save plan');
        } finally {
            setSaving(false);
        }
    };

    const filteredPlans = useMemo(() => {
        if (!searchTerm.trim()) return plans;
        const q = searchTerm.toLowerCase();
        return plans.filter(
            (p) =>
                (p.name || '').toLowerCase().includes(q) ||
                (p.code || '').toLowerCase().includes(q) ||
                (p.description || '').toLowerCase().includes(q)
        );
    }, [plans, searchTerm]);

    return (
        <section className="admin-card">
            {/* Header */}
            <div className="admin-card__row" style={{ marginBottom: '1.25rem' }}>
                <div>
                    <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: 0 }}>
                        <Sparkles size={24} color={isDark ? '#38bdf8' : '#000F45'} />
                        Subscription Plans
                    </h2>
                    <p className="admin-card__hint" style={{ margin: '0.25rem 0 0' }}>
                        Define and configure pricing tiers, seat limits, features, and durations for client organizations.
                    </p>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                        type="button"
                        className="admin-btn-create"
                        onClick={openCreateModal}
                    >
                        <Plus size={18} /> Create New Plan
                    </button>
                </div>
            </div>

            {/* Metrics */}
            <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                gap: '1rem',
                marginBottom: '1.5rem',
            }}>
                <div style={{
                    padding: '1rem',
                    borderRadius: '12px',
                    background: isDark ? '#0f172a' : '#f8fafc',
                    border: `1px solid ${isDark ? '#1e293b' : '#e2e8f0'}`,
                }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 600, color: isDark ? '#94a3b8' : '#64748b', textTransform: 'uppercase' }}>
                        Total Plans
                    </div>
                    <div style={{ fontSize: '1.65rem', fontWeight: 800, marginTop: '4px', color: isDark ? '#f8fafc' : '#0f172a' }}>
                        {plans.length}
                    </div>
                </div>

                <div style={{
                    padding: '1rem',
                    borderRadius: '12px',
                    background: isDark ? '#0f172a' : '#f8fafc',
                    border: `1px solid ${isDark ? '#1e293b' : '#e2e8f0'}`,
                }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 600, color: isDark ? '#94a3b8' : '#64748b', textTransform: 'uppercase' }}>
                        Paid Tiers
                    </div>
                    <div style={{ fontSize: '1.65rem', fontWeight: 800, marginTop: '4px', color: '#10b981' }}>
                        {plans.filter((p) => !p.isTrial && Number(p.amount) > 0).length}
                    </div>
                </div>

                <div style={{
                    padding: '1rem',
                    borderRadius: '12px',
                    background: isDark ? '#0f172a' : '#f8fafc',
                    border: `1px solid ${isDark ? '#1e293b' : '#e2e8f0'}`,
                }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 600, color: isDark ? '#94a3b8' : '#64748b', textTransform: 'uppercase' }}>
                        Trial / Free Plans
                    </div>
                    <div style={{ fontSize: '1.65rem', fontWeight: 800, marginTop: '4px', color: '#38bdf8' }}>
                        {plans.filter((p) => p.isTrial || Number(p.amount) === 0).length}
                    </div>
                </div>
            </div>

            {/* Search */}
            <div style={{ marginBottom: '1.25rem' }}>
                <input
                    type="text"
                    placeholder="Search plans by name, code, or description..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="admin-input"
                    style={{ width: '100%', maxWidth: '400px' }}
                />
            </div>

            {error && <p className="admin-error" style={{ marginBottom: '1rem' }}>{error}</p>}

            {/* Plans Grid */}
            {loading ? (
                <div className="admin-loading" style={{ padding: '2.5rem' }}>
                    <Loader2 size={24} className="spin" /> Loading subscription plans...
                </div>
            ) : filteredPlans.length === 0 ? (
                <div className="admin-empty" style={{ padding: '3rem 1rem' }}>
                    <Sparkles size={36} style={{ color: '#94a3b8', margin: '0 auto 0.75rem', display: 'block' }} />
                    <p style={{ margin: 0, fontWeight: 600 }}>No subscription plans found</p>
                    <p style={{ margin: '0.25rem 0 1rem', fontSize: '0.85rem' }}>
                        {searchTerm ? 'No plans match your search query.' : 'Create your first subscription plan template.'}
                    </p>
                    <button type="button" className="admin-btn-create" onClick={openCreateModal} style={{ margin: '0 auto' }}>
                        <Plus size={16} /> Create Plan
                    </button>
                </div>
            ) : (
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))',
                    gap: '1.25rem',
                }}>
                    {filteredPlans.map((plan) => {
                        const planId = plan._id || plan.id;
                        const featuresList = Array.isArray(plan.features)
                            ? plan.features
                            : (plan.features ? String(plan.features).split(',') : []);

                        return (
                            <div
                                key={planId}
                                style={{
                                    borderRadius: '14px',
                                    padding: '1.5rem',
                                    background: isDark ? '#0f172a' : '#ffffff',
                                    border: `1px solid ${isDark ? '#1e293b' : '#e2e8f0'}`,
                                    boxShadow: '0 4px 12px rgba(0,0,0,0.04)',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    justifyContent: 'space-between',
                                    transition: 'transform 0.15s ease, box-shadow 0.15s ease',
                                }}
                            >
                                <div>
                                    {/* Header badge & name */}
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                                        <div>
                                            <span style={{
                                                display: 'inline-block',
                                                padding: '2px 8px',
                                                borderRadius: '6px',
                                                fontSize: '0.72rem',
                                                fontWeight: 800,
                                                letterSpacing: '0.04em',
                                                textTransform: 'uppercase',
                                                background: plan.isTrial ? 'rgba(56, 189, 248, 0.15)' : 'rgba(99, 102, 241, 0.15)',
                                                color: plan.isTrial ? '#38bdf8' : '#818cf8',
                                                marginBottom: '6px',
                                            }}>
                                                {plan.code || 'TIER'}
                                            </span>
                                            <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700, color: isDark ? '#f8fafc' : '#0f172a' }}>
                                                {plan.name}
                                            </h3>
                                        </div>

                                        <div style={{ textAlign: 'right' }}>
                                            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: isDark ? '#f8fafc' : '#000F45' }}>
                                                {plan.amount != null ? (plan.amount === 0 ? 'Free' : `₹${Number(plan.amount).toLocaleString()}`) : '₹0'}
                                            </div>
                                            <div style={{ fontSize: '0.75rem', color: isDark ? '#94a3b8' : '#64748b' }}>
                                                {plan.durationInDays || 365} days
                                            </div>
                                        </div>
                                    </div>

                                    {plan.description && (
                                        <p style={{ fontSize: '0.82rem', color: isDark ? '#94a3b8' : '#64748b', margin: '0 0 1rem 0', lineHeight: 1.4 }}>
                                            {plan.description}
                                        </p>
                                    )}

                                    {/* Plan Specifications */}
                                    <div style={{
                                        display: 'flex',
                                        gap: '0.75rem',
                                        flexWrap: 'wrap',
                                        padding: '0.75rem',
                                        borderRadius: '8px',
                                        background: isDark ? '#1e293b' : '#f8fafc',
                                        marginBottom: '1rem',
                                        fontSize: '0.8rem',
                                    }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                                            <Users size={14} color="#38bdf8" />
                                            <span>Max Seats: <strong>{plan.maxUsers || 10}</strong></span>
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                                            <Calendar size={14} color="#10b981" />
                                            <span>Duration: <strong>{plan.durationInDays || 365}d</strong></span>
                                        </div>
                                        {plan.isTrial && (
                                            <span style={{ color: '#f59e0b', fontWeight: 700 }}>● Free Trial</span>
                                        )}
                                    </div>

                                    {/* Features list */}
                                    {featuresList.length > 0 && (
                                        <div style={{ marginBottom: '1.25rem' }}>
                                            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: isDark ? '#94a3b8' : '#64748b', textTransform: 'uppercase', marginBottom: '6px' }}>
                                                Included Features
                                            </div>
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                                                {featuresList.map((f, i) => (
                                                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', color: isDark ? '#cbd5e1' : '#334155' }}>
                                                        <CheckCircle2 size={13} color="#10b981" style={{ flexShrink: 0 }} />
                                                        <span>{f.trim()}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Actions */}
                                <div style={{
                                    display: 'flex',
                                    gap: '0.5rem',
                                    borderTop: `1px solid ${isDark ? '#1e293b' : '#e2e8f0'}`,
                                    paddingTop: '0.85rem',
                                    marginTop: '0.5rem',
                                    justifyContent: 'flex-end',
                                }}>
                                    <button
                                        type="button"
                                        className="btn-icon"
                                        onClick={() => openEditModal(plan)}
                                        title="Edit Plan"
                                        style={{ color: '#0284c7' }}
                                    >
                                        <Edit3 size={16} />
                                    </button>
                                    <button
                                        type="button"
                                        className="btn-icon danger"
                                        onClick={() => handleDeletePlan(plan)}
                                        title="Delete Plan"
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Create / Edit Plan Modal */}
            {modalOpen && (
                <div className="admin-modal-overlay" onClick={() => !saving && setModalOpen(false)}>
                    <div className="admin-modal org-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '520px', width: '100%' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                                <div style={{ padding: '8px', background: isDark ? 'rgba(56, 189, 248, 0.15)' : '#e0f2fe', borderRadius: '10px', color: '#0284c7' }}>
                                    <Sparkles size={20} />
                                </div>
                                <div>
                                    <h3 style={{ margin: 0, fontSize: '1.25rem' }}>
                                        {editingPlan ? 'Edit Subscription Plan' : 'Create Subscription Plan'}
                                    </h3>
                                    <p style={{ margin: 0, fontSize: '0.8rem', color: isDark ? '#94a3b8' : '#64748b' }}>
                                        Configure subscription pricing, duration, and feature access
                                    </p>
                                </div>
                            </div>
                            <button type="button" className="btn-icon" onClick={() => setModalOpen(false)} disabled={saving} style={{ border: 'none' }}>
                                <X size={18} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit}>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                <div className="admin-form-group">
                                    <label>Plan Name <span style={{ color: '#ef4444' }}>*</span></label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Enterprise Pro"
                                        value={formData.name}
                                        onChange={(e) => setFormData((f) => ({ ...f, name: e.target.value }))}
                                        required
                                    />
                                </div>

                                <div className="admin-form-group">
                                    <label>Plan Code <span style={{ color: '#ef4444' }}>*</span></label>
                                    <input
                                        type="text"
                                        placeholder="e.g. enterprise-pro"
                                        value={formData.code}
                                        onChange={(e) => setFormData((f) => ({ ...f, code: e.target.value }))}
                                        required
                                    />
                                </div>
                            </div>

                            <div className="admin-form-group">
                                <label>Description</label>
                                <textarea
                                    className="admin-input"
                                    rows={2}
                                    placeholder="Brief summary of who this plan is designed for..."
                                    value={formData.description}
                                    onChange={(e) => setFormData((f) => ({ ...f, description: e.target.value }))}
                                    style={{ width: '100%', boxSizing: 'border-box' }}
                                />
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.75rem' }}>
                                <div className="admin-form-group">
                                    <label>Price (₹)</label>
                                    <input
                                        type="number"
                                        min="0"
                                        placeholder="0"
                                        value={formData.amount}
                                        onChange={(e) => setFormData((f) => ({ ...f, amount: e.target.value }))}
                                    />
                                </div>

                                <div className="admin-form-group">
                                    <label>Max Users</label>
                                    <input
                                        type="number"
                                        min="1"
                                        placeholder="10"
                                        value={formData.maxUsers}
                                        onChange={(e) => setFormData((f) => ({ ...f, maxUsers: e.target.value }))}
                                    />
                                </div>

                                <div className="admin-form-group">
                                    <label>Duration (Days)</label>
                                    <select
                                        value={formData.durationInDays}
                                        onChange={(e) => setFormData((f) => ({ ...f, durationInDays: Number(e.target.value) }))}
                                    >
                                        <option value={14}>14 Days (Trial)</option>
                                        <option value={30}>30 Days (1 Mo)</option>
                                        <option value={90}>90 Days (3 Mo)</option>
                                        <option value={180}>180 Days (6 Mo)</option>
                                        <option value={365}>365 Days (1 Yr)</option>
                                        <option value={730}>730 Days (2 Yrs)</option>
                                    </select>
                                </div>
                            </div>

                            <div className="admin-form-group">
                                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontWeight: 600 }}>
                                    <input
                                        type="checkbox"
                                        checked={formData.isTrial}
                                        onChange={(e) => setFormData((f) => ({ ...f, isTrial: e.target.checked }))}
                                    />
                                    Mark as Free Trial Tier
                                </label>
                            </div>

                            <div className="admin-form-group">
                                <label>Included Features (comma-separated)</label>
                                <textarea
                                    className="admin-input"
                                    rows={3}
                                    placeholder="e.g. 3D Room Visualizer, Tile Uploads, Unlimited Room Exports, VIP Support"
                                    value={formData.features}
                                    onChange={(e) => setFormData((f) => ({ ...f, features: e.target.value }))}
                                    style={{ width: '100%', boxSizing: 'border-box' }}
                                />
                            </div>

                            {formError && (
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
                                    <AlertTriangle size={16} />
                                    <span>{formError}</span>
                                </div>
                            )}

                            <div className="admin-modal-actions">
                                <button type="button" onClick={() => setModalOpen(false)} disabled={saving}>
                                    Cancel
                                </button>
                                <button type="submit" disabled={saving} style={{ minWidth: '110px' }}>
                                    {saving ? <Loader2 size={18} className="spin" /> : (editingPlan ? 'Save Changes' : 'Create Plan')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </section>
    );
}
