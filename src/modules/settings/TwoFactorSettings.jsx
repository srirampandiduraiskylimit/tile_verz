import React, { useState, useEffect, useCallback } from 'react';
import {
    ShieldCheck,
    Smartphone,
    Mail,
    Key,
    Copy,
    Check,
    Download,
    RefreshCw,
    Eye,
    EyeOff,
    AlertTriangle,
    ArrowRight,
    ArrowLeft,
    CheckCircle2,
    X,
    LockKeyhole
} from 'lucide-react';
import { authApi } from '../../services/api';
import { toastSuccess, toastError } from '../../utils/toast';
import { useAppSelector } from '../../store/hooks';

const TwoFactorSettings = ({ isDark }) => {
    const authUser = useAppSelector((state) => state.auth.user);

    // Main status state
    const [statusLoading, setStatusLoading] = useState(true);
    const [twoFactorStatus, setTwoFactorStatus] = useState({
        isTwoFactorEnabled: true,
        method: 'totp',
        remainingBackupCodes: 0,
    });

    // Setup / Switch method workflow states
    const [isSettingUp, setIsSettingUp] = useState(false);
    const [setupStep, setSetupStep] = useState('choose_method'); // 'choose_method' | 'verify' | 'backup_codes'
    const [selectedMethod, setSelectedMethod] = useState('totp'); // 'totp' | 'email'
    const [setupData, setSetupData] = useState(null); // { qrCodeUrl, secret, otpauthUri, message }
    const [verificationCode, setVerificationCode] = useState('');
    const [setupLoading, setSetupLoading] = useState(false);
    const [verifyLoading, setVerifyLoading] = useState(false);
    const [setupError, setSetupError] = useState(null);
    const [newBackupCodes, setNewBackupCodes] = useState([]);
    const [copiedSecret, setCopiedSecret] = useState(false);
    const [copiedBackupCodes, setCopiedBackupCodes] = useState(false);
    const [resendCooldown, setResendCooldown] = useState(0);

    // Regenerate backup codes modal
    const [showRegenerateModal, setShowRegenerateModal] = useState(false);
    const [regeneratePassword, setRegeneratePassword] = useState('');
    const [showRegeneratePassword, setShowRegeneratePassword] = useState(false);
    const [regenerateLoading, setRegenerateLoading] = useState(false);
    const [regenerateError, setRegenerateError] = useState(null);
    const [regeneratedCodes, setRegeneratedCodes] = useState([]);

    // Fetch current 2FA status from backend
    const loadStatus = useCallback(async () => {
        try {
            setStatusLoading(true);
            const res = await authApi.get2FAStatus();
            setTwoFactorStatus({
                isTwoFactorEnabled: Boolean(res.isTwoFactorEnabled),
                method: res.method || 'totp',
                remainingBackupCodes: typeof res.remainingBackupCodes === 'number' ? res.remainingBackupCodes : 0,
            });
        } catch (err) {
            console.error('Failed to load 2FA status:', err);
            if (authUser) {
                setTwoFactorStatus((prev) => ({
                    ...prev,
                    isTwoFactorEnabled: Boolean(authUser.isTwoFactorEnabled),
                    method: authUser.twoFactorMethod || 'totp',
                }));
            }
        } finally {
            setStatusLoading(false);
        }
    }, [authUser]);

    useEffect(() => {
        loadStatus();
    }, [loadStatus]);

    // Resend cooldown timer
    useEffect(() => {
        if (resendCooldown <= 0) return;
        const timer = setInterval(() => {
            setResendCooldown((t) => (t > 1 ? t - 1 : 0));
        }, 1000);
        return () => clearInterval(timer);
    }, [resendCooldown]);

    // Start setup / method switch
    const handleStartSetup = async (method) => {
        setSelectedMethod(method);
        setSetupLoading(true);
        setSetupError(null);
        setVerificationCode('');
        try {
            const data = await authApi.setup2FA(method);
            setSetupData(data);
            setSetupStep('verify');
            if (method === 'email') {
                setResendCooldown(30);
                toastSuccess('Verification code sent to your email.');
            }
        } catch (err) {
            const msg = err.response?.data?.error || 'Failed to initiate 2FA setup.';
            setSetupError(msg);
            toastError(err, msg);
        } finally {
            setSetupLoading(false);
        }
    };

    // Resend Email OTP during setup
    const handleResendSetupEmail = async () => {
        if (resendCooldown > 0 || setupLoading) return;
        setSetupLoading(true);
        try {
            await authApi.setup2FA('email');
            setResendCooldown(30);
            toastSuccess('New verification code sent to your email.');
        } catch (err) {
            const msg = err.response?.data?.error || 'Failed to resend code.';
            toastError(err, msg);
        } finally {
            setSetupLoading(false);
        }
    };

    // Verify 6-digit code and complete activation/switch
    const handleVerifySetup = async (e) => {
        if (e) e.preventDefault();
        if (!verificationCode.trim()) {
            setSetupError('Please enter the 6-digit verification code.');
            return;
        }
        setVerifyLoading(true);
        setSetupError(null);
        try {
            const res = await authApi.verify2FASetup(verificationCode.trim());
            setNewBackupCodes(res.backupCodes || []);
            setSetupStep('backup_codes');
            await loadStatus();
            toastSuccess('Two-factor authentication updated successfully!');
        } catch (err) {
            const msg = err.response?.data?.error || 'Invalid verification code. Please check and try again.';
            setSetupError(msg);
            toastError(err, msg);
        } finally {
            setVerifyLoading(false);
        }
    };

    // Copy TOTP secret to clipboard
    const handleCopySecret = () => {
        if (!setupData?.secret) return;
        navigator.clipboard.writeText(setupData.secret);
        setCopiedSecret(true);
        setTimeout(() => setCopiedSecret(false), 2500);
        toastSuccess('Secret key copied to clipboard.');
    };

    // Copy backup codes to clipboard
    const handleCopyBackupCodes = (codes) => {
        const text = codes.join('\n');
        navigator.clipboard.writeText(text);
        setCopiedBackupCodes(true);
        setTimeout(() => setCopiedBackupCodes(false), 2500);
        toastSuccess('Backup recovery codes copied to clipboard.');
    };

    // Download backup codes as a .txt file
    const handleDownloadBackupCodes = (codes) => {
        const text = [
            '====================================================',
            'TILEVERZ - TWO-FACTOR AUTHENTICATION BACKUP CODES',
            '====================================================',
            '',
            `Account: ${authUser?.email || 'Your Account'}`,
            `Generated On: ${new Date().toLocaleString()}`,
            '',
            'Keep these emergency recovery codes in a safe, offline place.',
            'Each code can only be used once to access your account if',
            'you lose access to your authenticator app or email.',
            '',
            'BACKUP CODES:',
            ...codes.map((c, i) => `  ${i + 1}. ${c}`),
            '',
            '====================================================',
        ].join('\n');

        const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `tileverz-2fa-backup-codes-${Date.now()}.txt`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        toastSuccess('Backup codes downloaded.');
    };

    // Complete setup and close modal
    const handleFinishSetup = () => {
        setIsSettingUp(false);
        setSetupStep('choose_method');
        setSetupData(null);
        setVerificationCode('');
        setNewBackupCodes([]);
        loadStatus();
    };

    // Regenerate Backup Codes
    const handleConfirmRegenerate = async (e) => {
        if (e) e.preventDefault();
        if (!regeneratePassword) {
            setRegenerateError('Please enter your current password to regenerate backup codes.');
            return;
        }
        setRegenerateLoading(true);
        setRegenerateError(null);
        try {
            const res = await authApi.regenerateBackupCodes(regeneratePassword);
            setRegeneratedCodes(res.backupCodes || []);
            setRegeneratePassword('');
            toastSuccess('New backup recovery codes generated!');
            await loadStatus();
        } catch (err) {
            const msg = err.response?.data?.error || 'Failed to generate backup codes. Verify password.';
            setRegenerateError(msg);
            toastError(err, msg);
        } finally {
            setRegenerateLoading(false);
        }
    };

    // Theme Tokens
    const cardBg = isDark ? '#111827' : '#ffffff';
    const cardBorder = isDark ? '#1e293b' : '#e2e8f0';
    const textPrimary = isDark ? '#f8fafc' : '#0f172a';
    const textSecondary = isDark ? '#94a3b8' : '#64748b';
    const inputBg = isDark ? '#1e293b' : '#ffffff';
    const inputBorder = isDark ? '#334155' : '#cbd5e1';
    const subCardBg = isDark ? '#0f172a' : '#f8fafc';

    return (
        <div style={{
            maxWidth: '600px',
            background: cardBg,
            padding: '2rem',
            borderRadius: '1rem',
            border: `1px solid ${cardBorder}`,
            boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
            marginBottom: '2rem',
            fontFamily: 'inherit'
        }}>
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '10px',
                        background: isDark ? 'rgba(34, 197, 94, 0.15)' : '#dcfce7',
                        color: '#16a34a',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}>
                        <ShieldCheck size={20} />
                    </div>
                    <div>
                        <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700, color: textPrimary }}>
                            Two-Factor Authentication (2FA)
                        </h3>
                        <p style={{ margin: '2px 0 0 0', fontSize: '0.825rem', color: textSecondary }}>
                            Mandatory security policy active for all Tileverz accounts.
                        </p>
                    </div>
                </div>

                {/* Status Badge */}
                <div>
                    {statusLoading ? (
                        <span style={{ fontSize: '0.8rem', color: textSecondary }}>Checking...</span>
                    ) : (
                        <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '4px 10px',
                            borderRadius: '999px',
                            background: isDark ? 'rgba(34, 197, 94, 0.2)' : '#dcfce7',
                            color: isDark ? '#4ade80' : '#15803d',
                            fontSize: '0.775rem',
                            fontWeight: 700,
                            letterSpacing: '0.02em',
                        }}>
                            <LockKeyhole size={13} />
                            Mandatory &bull; Active ({twoFactorStatus.method === 'email' ? 'Email OTP' : 'Authenticator App'})
                        </span>
                    )}
                </div>
            </div>

            {/* Main Content Area */}
            {!isSettingUp ? (
                <div>
                    <div style={{
                        padding: '1.25rem',
                        borderRadius: '12px',
                        background: subCardBg,
                        border: `1px solid ${cardBorder}`,
                        marginBottom: '1.5rem',
                    }}>
                        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
                            <div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                                    {twoFactorStatus.method === 'email' ? (
                                        <Mail size={18} style={{ color: isDark ? '#60a5fa' : '#2563eb' }} />
                                    ) : (
                                        <Smartphone size={18} style={{ color: isDark ? '#60a5fa' : '#2563eb' }} />
                                    )}
                                    <span style={{ fontWeight: 700, fontSize: '0.925rem', color: textPrimary }}>
                                        {twoFactorStatus.method === 'email' ? 'Email Verification Code' : 'Authenticator App (TOTP)'}
                                    </span>
                                </div>
                                <p style={{ margin: 0, fontSize: '0.825rem', color: textSecondary, lineHeight: 1.5 }}>
                                    {twoFactorStatus.method === 'email'
                                        ? `A 6-digit one-time passcode is dispatched to ${authUser?.email || 'your email'} on every login.`
                                        : '6-digit codes generated via your mobile authenticator app (Google Authenticator, Authy, Microsoft Authenticator).'}
                                </p>
                            </div>
                        </div>

                        <div style={{
                            marginTop: '1rem',
                            paddingTop: '0.75rem',
                            borderTop: `1px solid ${isDark ? '#1e293b' : '#e2e8f0'}`,
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            fontSize: '0.825rem'
                        }}>
                            <span style={{ color: textSecondary }}>
                                Emergency Backup Codes Remaining:
                            </span>
                            <span style={{
                                fontWeight: 700,
                                color: twoFactorStatus.remainingBackupCodes > 2 ? (isDark ? '#4ade80' : '#15803d') : '#ef4444'
                            }}>
                                {twoFactorStatus.remainingBackupCodes} remaining
                            </span>
                        </div>
                    </div>

                    {/* Action Buttons (Only Regenerate Codes and Switch Method - Disable 2FA is removed because 2FA is mandatory) */}
                    <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                        <button
                            type="button"
                            onClick={() => {
                                setRegeneratedCodes([]);
                                setRegeneratePassword('');
                                setRegenerateError(null);
                                setShowRegenerateModal(true);
                            }}
                            style={{
                                padding: '0.65rem 1.15rem',
                                background: isDark ? '#1e293b' : '#f1f5f9',
                                color: textPrimary,
                                border: `1px solid ${isDark ? '#334155' : '#cbd5e1'}`,
                                borderRadius: '8px',
                                fontSize: '0.85rem',
                                fontWeight: 600,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '8px',
                                transition: 'all 0.2s ease',
                            }}
                        >
                            <RefreshCw size={15} /> Regenerate Backup Codes
                        </button>

                        <button
                            type="button"
                            onClick={() => {
                                setIsSettingUp(true);
                                setSetupStep('choose_method');
                                setSetupError(null);
                            }}
                            style={{
                                padding: '0.65rem 1.15rem',
                                background: isDark ? '#1e293b' : '#f1f5f9',
                                color: textPrimary,
                                border: `1px solid ${isDark ? '#334155' : '#cbd5e1'}`,
                                borderRadius: '8px',
                                fontSize: '0.85rem',
                                fontWeight: 600,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '8px',
                                transition: 'all 0.2s ease',
                            }}
                        >
                            <Key size={15} /> Switch Method
                        </button>
                    </div>
                </div>
            ) : (
                /* SWITCH METHOD WIZARD */
                <div style={{
                    padding: '1.25rem',
                    borderRadius: '12px',
                    background: subCardBg,
                    border: `1px solid ${cardBorder}`,
                }}>
                    {/* Setup Step 1: Choose Method */}
                    {setupStep === 'choose_method' && (
                        <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                                <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: textPrimary }}>
                                    Step 1: Choose 2FA Method
                                </h4>
                                <button
                                    type="button"
                                    onClick={() => setIsSettingUp(false)}
                                    style={{ background: 'transparent', border: 'none', color: textSecondary, cursor: 'pointer' }}
                                >
                                    <X size={18} />
                                </button>
                            </div>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '1.5rem' }}>
                                {/* Option 1: TOTP */}
                                <div
                                    onClick={() => setSelectedMethod('totp')}
                                    style={{
                                        padding: '1rem',
                                        borderRadius: '10px',
                                        border: `2px solid ${selectedMethod === 'totp' ? '#000F45' : cardBorder}`,
                                        background: selectedMethod === 'totp' ? (isDark ? 'rgba(0, 15, 69, 0.4)' : '#eef2ff') : cardBg,
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        transition: 'all 0.15s ease',
                                    }}
                                >
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                        <div style={{
                                            width: '38px',
                                            height: '38px',
                                            borderRadius: '8px',
                                            background: '#4f46e5',
                                            color: '#ffffff',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                        }}>
                                            <Smartphone size={20} />
                                        </div>
                                        <div>
                                            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: textPrimary }}>
                                                Authenticator App (TOTP)
                                                <span style={{
                                                    marginLeft: '8px',
                                                    fontSize: '0.7rem',
                                                    padding: '2px 8px',
                                                    borderRadius: '999px',
                                                    background: '#dcfce7',
                                                    color: '#15803d',
                                                    fontWeight: 700,
                                                }}>
                                                    Recommended
                                                </span>
                                            </div>
                                            <div style={{ fontSize: '0.8rem', color: textSecondary }}>
                                                Google Authenticator, Microsoft Authenticator, Authy, or 1Password.
                                            </div>
                                        </div>
                                    </div>
                                    <div style={{
                                        width: '18px',
                                        height: '18px',
                                        borderRadius: '50%',
                                        border: `2px solid ${selectedMethod === 'totp' ? '#000F45' : '#cbd5e1'}`,
                                        background: selectedMethod === 'totp' ? '#000F45' : 'transparent',
                                    }} />
                                </div>

                                {/* Option 2: Email OTP */}
                                <div
                                    onClick={() => setSelectedMethod('email')}
                                    style={{
                                        padding: '1rem',
                                        borderRadius: '10px',
                                        border: `2px solid ${selectedMethod === 'email' ? '#000F45' : cardBorder}`,
                                        background: selectedMethod === 'email' ? (isDark ? 'rgba(0, 15, 69, 0.4)' : '#eef2ff') : cardBg,
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        transition: 'all 0.15s ease',
                                    }}
                                >
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                        <div style={{
                                            width: '38px',
                                            height: '38px',
                                            borderRadius: '8px',
                                            background: '#0284c7',
                                            color: '#ffffff',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                        }}>
                                            <Mail size={20} />
                                        </div>
                                        <div>
                                            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: textPrimary }}>
                                                Email Verification OTP
                                            </div>
                                            <div style={{ fontSize: '0.8rem', color: textSecondary }}>
                                                Sends a 6-digit code to <strong>{authUser?.email || 'your email'}</strong> on login.
                                            </div>
                                        </div>
                                    </div>
                                    <div style={{
                                        width: '18px',
                                        height: '18px',
                                        borderRadius: '50%',
                                        border: `2px solid ${selectedMethod === 'email' ? '#000F45' : '#cbd5e1'}`,
                                        background: selectedMethod === 'email' ? '#000F45' : 'transparent',
                                    }} />
                                </div>
                            </div>

                            {setupError && (
                                <p style={{ color: '#ef4444', fontSize: '0.85rem', margin: '0 0 1rem 0' }}>{setupError}</p>
                            )}

                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                                <button
                                    type="button"
                                    onClick={() => setIsSettingUp(false)}
                                    style={{
                                        padding: '0.65rem 1.25rem',
                                        background: 'transparent',
                                        color: textSecondary,
                                        border: `1px solid ${cardBorder}`,
                                        borderRadius: '8px',
                                        fontWeight: 600,
                                        cursor: 'pointer'
                                    }}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleStartSetup(selectedMethod)}
                                    disabled={setupLoading}
                                    style={{
                                        padding: '0.65rem 1.5rem',
                                        background: '#000F45',
                                        color: '#ffffff',
                                        border: 'none',
                                        borderRadius: '8px',
                                        fontWeight: 700,
                                        cursor: setupLoading ? 'not-allowed' : 'pointer',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '8px'
                                    }}
                                >
                                    {setupLoading ? 'Preparing...' : 'Continue'} <ArrowRight size={16} />
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Setup Step 2: Verify Setup */}
                    {setupStep === 'verify' && (
                        <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                                <button
                                    type="button"
                                    onClick={() => setSetupStep('choose_method')}
                                    style={{
                                        background: 'transparent',
                                        border: 'none',
                                        color: textSecondary,
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '6px',
                                        fontSize: '0.85rem',
                                        fontWeight: 600
                                    }}
                                >
                                    <ArrowLeft size={16} /> Back
                                </button>
                                <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: textPrimary }}>
                                    Step 2: Confirm Verification Code
                                </h4>
                                <button
                                    type="button"
                                    onClick={() => setIsSettingUp(false)}
                                    style={{ background: 'transparent', border: 'none', color: textSecondary, cursor: 'pointer' }}
                                >
                                    <X size={18} />
                                </button>
                            </div>

                            {selectedMethod === 'totp' ? (
                                /* TOTP QR + Secret Section */
                                <div style={{ marginBottom: '1.5rem' }}>
                                    <p style={{ margin: '0 0 1rem 0', fontSize: '0.85rem', color: textSecondary }}>
                                        Scan this QR code with <strong>Google Authenticator</strong>, <strong>Authy</strong>, or your preferred authenticator app:
                                    </p>

                                    <div style={{ display: 'flex', gap: '20px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '1rem' }}>
                                        {/* QR Code Image */}
                                        {setupData?.qrCodeUrl && (
                                            <div style={{
                                                padding: '10px',
                                                background: '#ffffff',
                                                borderRadius: '12px',
                                                border: `1px solid ${cardBorder}`,
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
                                            }}>
                                                <img
                                                    src={setupData.qrCodeUrl}
                                                    alt="2FA QR Code"
                                                    style={{ width: '150px', height: '150px', display: 'block' }}
                                                />
                                            </div>
                                        )}

                                        {/* Secret Key Text for Manual Entry */}
                                        <div style={{ flex: 1, minWidth: '200px' }}>
                                            <div style={{ fontSize: '0.8rem', color: textSecondary, marginBottom: '6px' }}>
                                                Can&apos;t scan? Enter this secret manually:
                                            </div>
                                            <div style={{
                                                padding: '8px 12px',
                                                background: inputBg,
                                                border: `1px solid ${inputBorder}`,
                                                borderRadius: '8px',
                                                fontFamily: 'monospace',
                                                fontSize: '0.9rem',
                                                fontWeight: 700,
                                                color: textPrimary,
                                                letterSpacing: '0.08em',
                                                wordBreak: 'break-all',
                                                marginBottom: '8px',
                                            }}>
                                                {setupData?.secret}
                                            </div>
                                            <button
                                                type="button"
                                                onClick={handleCopySecret}
                                                style={{
                                                    padding: '6px 12px',
                                                    background: isDark ? '#1e293b' : '#f1f5f9',
                                                    color: textPrimary,
                                                    border: `1px solid ${cardBorder}`,
                                                    borderRadius: '6px',
                                                    fontSize: '0.8rem',
                                                    fontWeight: 600,
                                                    cursor: 'pointer',
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: '6px',
                                                }}
                                            >
                                                {copiedSecret ? <Check size={14} color="#22c55e" /> : <Copy size={14} />}
                                                {copiedSecret ? 'Copied!' : 'Copy Secret Key'}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                /* Email OTP Section */
                                <div style={{
                                    padding: '1.25rem',
                                    borderRadius: '10px',
                                    background: isDark ? 'rgba(2, 132, 199, 0.1)' : '#f0f9ff',
                                    border: `1px solid ${isDark ? 'rgba(2, 132, 199, 0.2)' : '#bae6fd'}`,
                                    marginBottom: '1.5rem',
                                }}>
                                    <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                                        <Mail size={20} color="#0284c7" style={{ marginTop: '2px', flexShrink: 0 }} />
                                        <div>
                                            <div style={{ fontWeight: 700, color: textPrimary, fontSize: '0.9rem', marginBottom: '4px' }}>
                                                Check your inbox
                                            </div>
                                            <div style={{ fontSize: '0.825rem', color: textSecondary, lineHeight: 1.5 }}>
                                                A 6-digit confirmation code was sent to <strong>{authUser?.email || 'your email'}</strong>. Enter it below to activate.
                                            </div>
                                            <button
                                                type="button"
                                                onClick={handleResendSetupEmail}
                                                disabled={resendCooldown > 0 || setupLoading}
                                                style={{
                                                    marginTop: '10px',
                                                    background: 'transparent',
                                                    border: 'none',
                                                    color: resendCooldown > 0 ? textSecondary : '#0284c7',
                                                    fontWeight: 700,
                                                    fontSize: '0.8rem',
                                                    cursor: resendCooldown > 0 ? 'not-allowed' : 'pointer',
                                                    padding: 0
                                                }}
                                            >
                                                {resendCooldown > 0 ? `Resend code in ${resendCooldown}s` : 'Resend Code'}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Verification Form */}
                            <form onSubmit={handleVerifySetup}>
                                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: textPrimary, marginBottom: '6px' }}>
                                    Enter 6-Digit Code to Confirm
                                </label>
                                <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '12px' }}>
                                    <input
                                        type="text"
                                        maxLength={6}
                                        placeholder="000000"
                                        value={verificationCode}
                                        onChange={(e) => setVerificationCode(e.target.value.replace(/[^0-9]/g, ''))}
                                        style={{
                                            padding: '12px 16px',
                                            borderRadius: '8px',
                                            border: `1px solid ${inputBorder}`,
                                            background: inputBg,
                                            color: textPrimary,
                                            fontSize: '1.25rem',
                                            fontWeight: 700,
                                            letterSpacing: '0.3em',
                                            textAlign: 'center',
                                            maxWidth: '220px',
                                            outline: 'none',
                                        }}
                                        autoFocus
                                    />
                                    <button
                                        type="submit"
                                        disabled={verifyLoading || verificationCode.length !== 6}
                                        style={{
                                            padding: '12px 24px',
                                            background: (verifyLoading || verificationCode.length !== 6) ? '#cbd5e1' : '#000F45',
                                            color: '#ffffff',
                                            border: 'none',
                                            borderRadius: '8px',
                                            fontWeight: 700,
                                            fontSize: '0.9rem',
                                            cursor: (verifyLoading || verificationCode.length !== 6) ? 'not-allowed' : 'pointer',
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '8px'
                                        }}
                                    >
                                        {verifyLoading ? 'Updating...' : 'Confirm & Save'}
                                    </button>
                                </div>

                                {setupError && (
                                    <p style={{ color: '#ef4444', fontSize: '0.85rem', margin: '0 0 1rem 0' }}>{setupError}</p>
                                )}
                            </form>
                        </div>
                    )}

                    {/* Setup Step 3: Backup Recovery Codes */}
                    {setupStep === 'backup_codes' && (
                        <div>
                            <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
                                <div style={{
                                    width: '48px',
                                    height: '48px',
                                    borderRadius: '50%',
                                    background: '#dcfce7',
                                    color: '#15803d',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    marginBottom: '10px'
                                }}>
                                    <CheckCircle2 size={28} />
                                </div>
                                <h4 style={{ margin: '0 0 6px 0', fontSize: '1.2rem', fontWeight: 700, color: textPrimary }}>
                                    2FA Method Updated!
                                </h4>
                                <p style={{ margin: 0, fontSize: '0.85rem', color: textSecondary }}>
                                    Save your updated emergency backup recovery codes below.
                                </p>
                            </div>

                            {/* Warning Box */}
                            <div style={{
                                padding: '12px 16px',
                                borderRadius: '10px',
                                background: isDark ? 'rgba(234, 179, 8, 0.1)' : '#fefce8',
                                border: `1px solid ${isDark ? 'rgba(234, 179, 8, 0.2)' : '#fef08a'}`,
                                display: 'flex',
                                gap: '10px',
                                alignItems: 'flex-start',
                                marginBottom: '1.25rem',
                            }}>
                                <AlertTriangle size={18} color="#ca8a04" style={{ marginTop: '2px', flexShrink: 0 }} />
                                <div style={{ fontSize: '0.825rem', color: isDark ? '#fef08a' : '#854d0e', lineHeight: 1.5 }}>
                                    <strong>Important:</strong> If you lose access to your device or email, these recovery codes are the <strong>only way</strong> to access your account. Each code can only be used once.
                                </div>
                            </div>

                            {/* Backup Codes Grid */}
                            <div style={{
                                display: 'grid',
                                gridTemplateColumns: 'repeat(2, 1fr)',
                                gap: '8px',
                                background: cardBg,
                                padding: '1rem',
                                borderRadius: '10px',
                                border: `1px solid ${cardBorder}`,
                                marginBottom: '1.25rem',
                            }}>
                                {newBackupCodes.map((code, index) => (
                                    <div
                                        key={index}
                                        style={{
                                            padding: '8px 12px',
                                            borderRadius: '6px',
                                            background: subCardBg,
                                            fontFamily: 'monospace',
                                            fontSize: '0.925rem',
                                            fontWeight: 700,
                                            color: textPrimary,
                                            letterSpacing: '0.05em',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                        }}
                                    >
                                        <span style={{ fontSize: '0.75rem', color: textSecondary }}>#{index + 1}</span>
                                        <span>{code}</span>
                                    </div>
                                ))}
                            </div>

                            {/* Action Buttons for Backup Codes */}
                            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
                                <button
                                    type="button"
                                    onClick={() => handleCopyBackupCodes(newBackupCodes)}
                                    style={{
                                        flex: 1,
                                        padding: '0.65rem 1rem',
                                        background: isDark ? '#1e293b' : '#f1f5f9',
                                        color: textPrimary,
                                        border: `1px solid ${cardBorder}`,
                                        borderRadius: '8px',
                                        fontWeight: 600,
                                        fontSize: '0.85rem',
                                        cursor: 'pointer',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '6px',
                                    }}
                                >
                                    {copiedBackupCodes ? <Check size={15} color="#22c55e" /> : <Copy size={15} />}
                                    {copiedBackupCodes ? 'Copied!' : 'Copy All Codes'}
                                </button>

                                <button
                                    type="button"
                                    onClick={() => handleDownloadBackupCodes(newBackupCodes)}
                                    style={{
                                        flex: 1,
                                        padding: '0.65rem 1rem',
                                        background: isDark ? '#1e293b' : '#f1f5f9',
                                        color: textPrimary,
                                        border: `1px solid ${cardBorder}`,
                                        borderRadius: '8px',
                                        fontWeight: 600,
                                        fontSize: '0.85rem',
                                        cursor: 'pointer',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '6px',
                                    }}
                                >
                                    <Download size={15} /> Download as .txt
                                </button>
                            </div>

                            <button
                                type="button"
                                onClick={handleFinishSetup}
                                style={{
                                    width: '100%',
                                    padding: '0.75rem',
                                    background: '#000F45',
                                    color: '#ffffff',
                                    border: 'none',
                                    borderRadius: '8px',
                                    fontWeight: 700,
                                    fontSize: '0.95rem',
                                    cursor: 'pointer',
                                }}
                            >
                                I Have Saved My Backup Codes
                            </button>
                        </div>
                    )}
                </div>
            )}

            {/* REGENERATE BACKUP CODES MODAL */}
            {showRegenerateModal && (
                <div style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    background: 'rgba(0,0,0,0.6)',
                    backdropFilter: 'blur(4px)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 9999,
                    padding: '20px'
                }}>
                    <div style={{
                        maxWidth: '480px',
                        width: '100%',
                        background: cardBg,
                        border: `1px solid ${cardBorder}`,
                        borderRadius: '16px',
                        padding: '1.75rem',
                        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)',
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '1rem' }}>
                            <div style={{
                                width: '40px',
                                height: '40px',
                                borderRadius: '10px',
                                background: isDark ? 'rgba(59, 130, 246, 0.15)' : '#eff6ff',
                                color: '#2563eb',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                            }}>
                                <RefreshCw size={20} />
                            </div>
                            <div>
                                <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, color: textPrimary }}>
                                    Regenerate Backup Codes
                                </h3>
                                <p style={{ margin: 0, fontSize: '0.8rem', color: textSecondary }}>
                                    Generate 8 new emergency recovery codes
                                </p>
                            </div>
                        </div>

                        {regeneratedCodes.length === 0 ? (
                            <>
                                <p style={{ fontSize: '0.85rem', color: textSecondary, lineHeight: 1.5, margin: '0 0 1.25rem 0' }}>
                                    Generating new backup codes will <strong>permanently invalidate all previous backup codes</strong>. Confirm your current password to continue.
                                </p>

                                <form onSubmit={handleConfirmRegenerate}>
                                    <label style={{ display: 'block', fontSize: '0.825rem', fontWeight: 700, color: textPrimary, marginBottom: '6px' }}>
                                        Current Password
                                    </label>
                                    <div style={{ position: 'relative', marginBottom: '1rem' }}>
                                        <input
                                            type={showRegeneratePassword ? 'text' : 'password'}
                                            placeholder="Enter your current password"
                                            value={regeneratePassword}
                                            onChange={(e) => setRegeneratePassword(e.target.value)}
                                            style={{
                                                width: '100%',
                                                padding: '10px 40px 10px 12px',
                                                borderRadius: '8px',
                                                border: `1px solid ${inputBorder}`,
                                                background: inputBg,
                                                color: textPrimary,
                                                fontSize: '0.9rem',
                                                outline: 'none',
                                                boxSizing: 'border-box'
                                            }}
                                            autoFocus
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowRegeneratePassword(!showRegeneratePassword)}
                                            style={{
                                                position: 'absolute',
                                                right: '10px',
                                                top: '50%',
                                                transform: 'translateY(-50%)',
                                                background: 'transparent',
                                                border: 'none',
                                                color: textSecondary,
                                                cursor: 'pointer',
                                            }}
                                        >
                                            {showRegeneratePassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                        </button>
                                    </div>

                                    {regenerateError && (
                                        <p style={{ color: '#ef4444', fontSize: '0.85rem', margin: '0 0 1rem 0' }}>{regenerateError}</p>
                                    )}

                                    <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                                        <button
                                            type="button"
                                            onClick={() => setShowRegenerateModal(false)}
                                            style={{
                                                padding: '0.65rem 1.25rem',
                                                background: 'transparent',
                                                color: textSecondary,
                                                border: `1px solid ${cardBorder}`,
                                                borderRadius: '8px',
                                                fontWeight: 600,
                                                cursor: 'pointer'
                                            }}
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            type="submit"
                                            disabled={regenerateLoading || !regeneratePassword}
                                            style={{
                                                padding: '0.65rem 1.25rem',
                                                background: '#000F45',
                                                color: '#ffffff',
                                                border: 'none',
                                                borderRadius: '8px',
                                                fontWeight: 700,
                                                cursor: regenerateLoading || !regeneratePassword ? 'not-allowed' : 'pointer'
                                            }}
                                        >
                                            {regenerateLoading ? 'Generating...' : 'Generate New Codes'}
                                        </button>
                                    </div>
                                </form>
                            </>
                        ) : (
                            /* Display Freshly Generated Codes */
                            <div>
                                <p style={{ fontSize: '0.85rem', color: textSecondary, lineHeight: 1.5, margin: '0 0 1rem 0' }}>
                                    Here are your 8 new backup recovery codes. Save them now; your old codes no longer work:
                                </p>

                                <div style={{
                                    display: 'grid',
                                    gridTemplateColumns: 'repeat(2, 1fr)',
                                    gap: '8px',
                                    background: subCardBg,
                                    padding: '1rem',
                                    borderRadius: '10px',
                                    border: `1px solid ${cardBorder}`,
                                    marginBottom: '1rem',
                                }}>
                                    {regeneratedCodes.map((code, index) => (
                                        <div
                                            key={index}
                                            style={{
                                                padding: '6px 10px',
                                                borderRadius: '6px',
                                                background: cardBg,
                                                fontFamily: 'monospace',
                                                fontSize: '0.875rem',
                                                fontWeight: 700,
                                                color: textPrimary,
                                                letterSpacing: '0.05em',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                            }}
                                        >
                                            <span style={{ fontSize: '0.75rem', color: textSecondary }}>#{index + 1}</span>
                                            <span>{code}</span>
                                        </div>
                                    ))}
                                </div>

                                <div style={{ display: 'flex', gap: '8px', marginBottom: '1.25rem' }}>
                                    <button
                                        type="button"
                                        onClick={() => handleCopyBackupCodes(regeneratedCodes)}
                                        style={{
                                            flex: 1,
                                            padding: '0.6rem',
                                            background: isDark ? '#1e293b' : '#f1f5f9',
                                            color: textPrimary,
                                            border: `1px solid ${cardBorder}`,
                                            borderRadius: '8px',
                                            fontWeight: 600,
                                            fontSize: '0.825rem',
                                            cursor: 'pointer',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '6px'
                                        }}
                                    >
                                        {copiedBackupCodes ? <Check size={14} color="#22c55e" /> : <Copy size={14} />}
                                        {copiedBackupCodes ? 'Copied' : 'Copy'}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleDownloadBackupCodes(regeneratedCodes)}
                                        style={{
                                            flex: 1,
                                            padding: '0.6rem',
                                            background: isDark ? '#1e293b' : '#f1f5f9',
                                            color: textPrimary,
                                            border: `1px solid ${cardBorder}`,
                                            borderRadius: '8px',
                                            fontWeight: 600,
                                            fontSize: '0.825rem',
                                            cursor: 'pointer',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '6px'
                                        }}
                                    >
                                        <Download size={14} /> Download
                                    </button>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => setShowRegenerateModal(false)}
                                    style={{
                                        width: '100%',
                                        padding: '0.75rem',
                                        background: '#000F45',
                                        color: '#ffffff',
                                        border: 'none',
                                        borderRadius: '8px',
                                        fontWeight: 700,
                                        fontSize: '0.9rem',
                                        cursor: 'pointer'
                                    }}
                                >
                                    Done
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default TwoFactorSettings;
