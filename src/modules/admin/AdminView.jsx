import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useAppSelector } from '../../store/hooks';
import { useApp } from '../../context/AppContext';
import {
    getAppSettings,
    updateAppSettings,
    authApi,
    contactApi,
    getRoomCategories,
    getRoomImageListByCategory,
    uploadRoomImage,
    deleteRoomImageById,
    getVisualizerTiles,
    uploadVisualizerTile,
    deleteVisualizerTile,
    updateVisualizerTile,
    organizationApi,
    subscriptionApi,
} from '../../services/api';

import Captcha from "../../components/Captcha";
import MyOrganizationModule from './components/MyOrganizationModule';
import OrganizationsModule from './components/OrganizationsModule';
import SubscriptionsModule from './components/SubscriptionsModule';
import SubscriptionPlansModule from './components/SubscriptionPlansModule';
import { CreateOrganizationModal, EditOrganizationModal, RenewSubscriptionModal } from './components/OrganizationModals';

import { Cloud, Database, Users, Trash2, UserCheck, UserX, Loader2, UserPlus, Mail, FolderOpen, Edit3, Eye, EyeOff, ShieldCheck, ShieldAlert, KeyRound, Building2, CreditCard, Sparkles } from 'lucide-react';
import { confirmToast, toastError, toastSuccess } from '../../utils/toast';
import TileImageCropper from '../../components/image-cropper/TileImageCropper';
import { TILE_SIZE_OPTIONS, UPLOAD_TILE_SIZE_OPTIONS, CUSTOM_SIZE_VALUE, getSizeByLabel, isCustomSize } from '../../utils/tileSizeOptions';
function summarizeTileVisibility(tile, userLabelById) {
    const modeRaw = tile?.visibilityMode ?? tile?.visibility_mode ?? null;
    const key = String(tile?.key || '');
    const inferred = key.startsWith('tiles-default/') ? 'default' : null;
    const mode = modeRaw || inferred || 'default';
    const raw = tile?.assignedUserIds ?? tile?.assigned_user_ids;
    const ids = Array.isArray(raw) ? raw : [];
    if (mode === 'particular' || mode === 'restricted') {
        if (!ids.length) return 'Particular';
        const labels = ids
            .map((id) => userLabelById?.get?.(String(id)) || String(id))
            .filter(Boolean);
        return labels.length ? `Particular — ${labels.join(', ')}` : 'Particular';
    }
    return 'Default';
}


export default function AdminView() {
    const { settings } = useApp();
    const isDark = (settings?.theme || 'dark') === 'dark';
    const user = useAppSelector((state) => state.auth.user);
    const isSuperAdmin = user?.role === 'superAdmin' || user?.role === 'superadmin' || user?.role === 'super_admin';
    const isAdmin = user?.role === 'admin';
    const [activeModule, setActiveModule] = useState(() => {
        try {
            const params = new URLSearchParams(window.location.search);
            const tab = params.get('tab');
            if (tab && ['control', 'organization', 'subscriptions', 'plans', 'users', 'assets', 'contact'].includes(tab)) {
                if (user?.role === 'admin' && (tab === 'control' || tab === 'subscriptions' || tab === 'plans')) return 'organization';
                return tab;
            }
        } catch (_) { }
        return user?.role === 'admin' ? 'organization' : 'control';
    }); // 'control' | 'organization' | 'subscriptions' | 'plans' | 'users' | 'assets' | 'contact'

    // Organization module state
    const [organizations, setOrganizations] = useState([]);
    const [orgsLoading, setOrgsLoading] = useState(false);
    const [selectedOrgId, setSelectedOrgId] = useState('');
    const [currentOrg, setCurrentOrg] = useState(null);
    const [currentSub, setCurrentSub] = useState(null);
    const [orgDetailLoading, setOrgDetailLoading] = useState(false);
    const [orgViewMode, setOrgViewMode] = useState(isSuperAdmin ? 'all' : 'detail'); // 'detail' (MyOrganizationModule) | 'all' (OrganizationsModule)

    // Organization modals state
    const [createOrgModalOpen, setCreateOrgModalOpen] = useState(false);
    const [editOrgModalOpen, setEditOrgModalOpen] = useState(false);
    const [editOrgTarget, setEditOrgTarget] = useState(null);
    const [renewModalOpen, setRenewModalOpen] = useState(false);
    const [renewOrgTarget, setRenewOrgTarget] = useState(null);
    const [renewSubTarget, setRenewSubTarget] = useState(null);
    const [imageCloudStorage, setImageCloudStorage] = useState('cloudinary');
    const [appSettingsLoading, setAppSettingsLoading] = useState(false);
    const [appSettingsSaving, setAppSettingsSaving] = useState(false);
    const [appSettingsError, setAppSettingsError] = useState(null);
    const [appSettingsSaved, setAppSettingsSaved] = useState(false);

    // Design & Room Canvas config (OTP-protected)
    const [tilePickerMode, setTilePickerMode] = useState('dropdown'); // 'dropdown' | 'fullList'
    const [roleFeatures, setRoleFeatures] = useState({
        admin: { canUploadTiles: true, canDeleteOwnTiles: true },
        user: { canUploadTiles: true, canDeleteOwnTiles: true },
    });
    const [featureSavePending, setFeatureSavePending] = useState(false);

    const [users, setUsers] = useState([]);
    const [usersLoading, setUsersLoading] = useState(false);
    const [actioningId, setActioningId] = useState(null);
    const [error, setError] = useState(null);

    const [createModalOpen, setCreateModalOpen] = useState(false);
    const [createForm, setCreateForm] = useState({ name: '', email: '', password: '', role: 'user' });
    const [createLoading, setCreateLoading] = useState(false);
    const [createError, setCreateError] = useState(null);

    const [editModalOpen, setEditModalOpen] = useState(false);
    const [editLoading, setEditLoading] = useState(false);
    const [editError, setEditError] = useState(null);
    const [resetPasswordLoading, setResetPasswordLoading] = useState(false);
    const [editTarget, setEditTarget] = useState(null);
    const [editForm, setEditForm] = useState({ name: '', email: '', password: '', role: 'user' });
    const [editPasswordVisible, setEditPasswordVisible] = useState(false);

    const [contacts, setContacts] = useState([]);
    const [contactsLoading, setContactsLoading] = useState(false);
    const [contactFilter, setContactFilter] = useState('');

    const [roomCategories, setRoomCategories] = useState(['living-room']);
    const [assetCategory, setAssetCategory] = useState('living-room');
    const [categoryRooms, setCategoryRooms] = useState([]);
    const [assetLoading, setAssetLoading] = useState(false);
    const [assetUploading, setAssetUploading] = useState(false);
    const [tileAssets, setTileAssets] = useState([]);
    const [tileForm, setTileForm] = useState({
        name: '', category: 'general', surfaceType: 'floor', sizeKey: '300 × 450 mm', unit: 'mm', customWidth: 300, customHeight: 450,
    });
    /** Super-admin upload: everyone vs selected admin/user accounts only */
    const [tileVisibilityMode, setTileVisibilityMode] = useState('default');
    const [tileAssignedAdminId, setTileAssignedAdminId] = useState('');
    const [selectedTileFile, setSelectedTileFile] = useState(null);
    const [selectedTilePreviewUrl, setSelectedTilePreviewUrl] = useState(null);
    const [lastUploadedTileUrl, setLastUploadedTileUrl] = useState(null);
    const [tilePreviewTile, setTilePreviewTile] = useState(null);
    const [tileCropModalOpen, setTileCropModalOpen] = useState(false);
    const [tilePage, setTilePage] = useState(1);
    const [tilePageSize, setTilePageSize] = useState(10);
    const [tileDropActive, setTileDropActive] = useState(false);
    const tileFileInputRef = useRef(null);
    const tileDropzoneRef = useRef(null);

    useEffect(() => {
        if (!selectedTilePreviewUrl) return;
        return () => URL.revokeObjectURL(selectedTilePreviewUrl);
    }, [selectedTilePreviewUrl]);

    useEffect(() => {
        if (user?.role === 'admin' && ['control'].includes(activeModule)) {
            setActiveModule('organization');
        }
    }, [user?.role, activeModule]);

    const requireSuperAdminOtp = useCallback(() => {
        const requiredOtp = process.env.REACT_APP_SUPERADMIN_OTP;
        if (!requiredOtp) return true;
        const otp = window.prompt('Enter OTP to confirm (Super Admin only):');
        return otp != null && String(otp).trim() === String(requiredOtp).trim();
    }, []);

    const loadSettings = useCallback(() => {
        setAppSettingsLoading(true);
        setAppSettingsError(null);
        getAppSettings()
            .then((data) => {
                setImageCloudStorage(data.imageCloudStorage || 'cloudinary');
                setTilePickerMode(data.tilePickerMode === 'fullList' ? 'fullList' : 'dropdown');
                if (data.roleFeatures) {
                    setRoleFeatures({
                        admin: { canUploadTiles: data.roleFeatures.admin?.canUploadTiles !== false, canDeleteOwnTiles: data.roleFeatures.admin?.canDeleteOwnTiles !== false },
                        user: { canUploadTiles: data.roleFeatures.user?.canUploadTiles !== false, canDeleteOwnTiles: data.roleFeatures.user?.canDeleteOwnTiles !== false },
                    });
                }
            })
            .catch((err) => setAppSettingsError(err.response?.data?.error || 'Failed to load'))
            .finally(() => setAppSettingsLoading(false));
    }, []);

    const loadUsers = useCallback(() => {
        setUsersLoading(true);
        setError(null);
        authApi.listUsers()
            .then(setUsers)
            .catch((err) => setError(err.response?.data?.error || 'Failed to load users'))
            .finally(() => setUsersLoading(false));
    }, []);

    const loadContacts = useCallback(() => {
        setContactsLoading(true);
        contactApi.list()
            .then((data) => setContacts(Array.isArray(data) ? data : []))
            .catch(() => setContacts([]))
            .finally(() => setContactsLoading(false));
    }, []);

    const loadAssetConfig = useCallback(async (category) => {
        setAssetLoading(true);
        try {
            const [cats, rooms, tiles] = await Promise.all([
                getRoomCategories().catch(() => ['living-room']),
                getRoomImageListByCategory(category || assetCategory).catch(() => []),
                getVisualizerTiles().catch(() => []),
            ]);
            const normalizedCats = Array.isArray(cats) && cats.length ? cats : ['living-room'];
            setRoomCategories(normalizedCats);
            setCategoryRooms(Array.isArray(rooms) ? rooms : []);
            setTileAssets(Array.isArray(tiles) ? tiles : []);
            if (category && !normalizedCats.includes(assetCategory)) setAssetCategory(normalizedCats[0]);
        } finally {
            setAssetLoading(false);
        }
    }, [assetCategory]);

    const organizationsRef = useRef([]);
    useEffect(() => {
        organizationsRef.current = organizations;
    }, [organizations]);

    const activeFetchingOrgIdRef = useRef(null);

    const loadAllOrganizations = useCallback(async () => {
        setOrgsLoading(true);
        try {
            const res = await organizationApi.getAll();
            const list = Array.isArray(res) ? res : (res?.organizations || res?.data?.organizations || res?.data || []);
            setOrganizations(list);
            if (list.length > 0) {
                setSelectedOrgId((prev) => {
                    const exists = list.some(o => (o._id || o.id) === prev);
                    const targetId = exists ? prev : (list[0]._id || list[0].id);
                    const initial = list.find(o => (o._id || o.id) === targetId) || list[0];
                    if (initial) {
                        setCurrentOrg((curr) => curr || initial);
                        if (initial.subscription) {
                            setCurrentSub((curr) => curr || initial.subscription);
                        }
                    }
                    return targetId;
                });
            }
        } catch (err) {
            console.error('Failed to load organizations:', err);
        } finally {
            setOrgsLoading(false);
        }
    }, []);

    const loadOrganizationDetails = useCallback(async (orgId) => {
        if (!orgId) return;
        activeFetchingOrgIdRef.current = orgId;
        setOrgDetailLoading(true);
        try {
            const [orgRes, subRes] = await Promise.allSettled([
                organizationApi.getById(orgId),
                organizationApi.getSubscription(orgId)
            ]);

            if (activeFetchingOrgIdRef.current !== orgId) return;

            if (orgRes.status === 'fulfilled') {
                const val = orgRes.value;
                const org = val?.organization || val?.data?.organization || val?.data || val;
                if (org && (org._id || org.id || org.name)) {
                    setCurrentOrg(org);
                } else {
                    const found = organizationsRef.current.find(o => (o._id || o.id) === orgId);
                    if (found) setCurrentOrg(found);
                }
            } else {
                const found = organizationsRef.current.find(o => (o._id || o.id) === orgId);
                if (found) setCurrentOrg(found);
            }

            if (subRes.status === 'fulfilled') {
                const sVal = subRes.value;
                const sub = sVal?.subscription || sVal?.data?.subscription || sVal?.data || sVal;
                if (sub && (sub._id || sub.id || sub.plan || sub.status)) {
                    setCurrentSub(sub);
                } else {
                    const found = organizationsRef.current.find(o => (o._id || o.id) === orgId);
                    setCurrentSub(found?.subscription || null);
                }
            } else {
                const found = organizationsRef.current.find(o => (o._id || o.id) === orgId);
                setCurrentSub(found?.subscription || null);
            }
        } catch (err) {
            console.error('Failed to load organization details:', err);
        } finally {
            if (activeFetchingOrgIdRef.current === orgId) {
                setOrgDetailLoading(false);
            }
        }
    }, []);

    const userOrgId = typeof user?.organizationId === 'object'
        ? user?.organizationId?._id || user?.organizationId?.id
        : user?.organizationId;

    useEffect(() => {
        if (activeModule === 'organization') {
            if (isSuperAdmin) {
                loadAllOrganizations();
            } else if (userOrgId) {
                loadOrganizationDetails(userOrgId);
            }
        }
    }, [activeModule, isSuperAdmin, userOrgId, loadAllOrganizations, loadOrganizationDetails]);

    useEffect(() => {
        if (activeModule === 'organization' && isSuperAdmin && selectedOrgId) {
            loadOrganizationDetails(selectedOrgId);
        }
    }, [activeModule, isSuperAdmin, selectedOrgId, loadOrganizationDetails]);

    useEffect(() => { if (activeModule === 'control') loadSettings(); }, [activeModule, loadSettings]);
    useEffect(() => { if (activeModule === 'users') loadUsers(); }, [activeModule, loadUsers]);
    useEffect(() => {
        if (activeModule === 'assets' && isSuperAdmin) loadUsers();
    }, [activeModule, isSuperAdmin, loadUsers]);

    const assignableTileAccounts = useMemo(
        () => (users || []).filter((u) => u.role === 'user'),
        [users]
    );

    const userLabelById = useMemo(() => {
        const m = new Map();
        (users || []).forEach((u) => {
            const id = String(u._id || u.id || '');
            if (!id) return;
            const label = u.name ? `${u.name} (${u.email})` : (u.email || id);
            m.set(id, label);
        });
        return m;
    }, [users]);

    useEffect(() => { if (activeModule === 'contact') loadContacts(); }, [activeModule, loadContacts]);
    useEffect(() => { if (activeModule === 'assets') loadAssetConfig(assetCategory); }, [activeModule, assetCategory, loadAssetConfig]);

    const handleSaveTilePickerMode = async (mode) => {
        if (!requireSuperAdminOtp()) {
            toastError(null, 'Invalid OTP');
            return;
        }
        // Optimistically update UI so change is visible even if backend ignores the field
        setTilePickerMode(mode);
        setFeatureSavePending(true);
        setAppSettingsError(null);
        try {
            await updateAppSettings({ tilePickerMode: mode });
            toastSuccess('Tile picker mode updated');
        } catch (err) {
            toastError(err, 'Update failed');
        } finally {
            setFeatureSavePending(false);
        }
    };

    const handleSaveRoleFeatures = async () => {
        if (!requireSuperAdminOtp()) {
            toastError(null, 'Invalid OTP');
            return;
        }
        setFeatureSavePending(true);
        setAppSettingsError(null);
        try {
            await updateAppSettings({ roleFeatures });
            toastSuccess('Role features saved');
        } catch (err) {
            toastError(err, 'Update failed');
        } finally {
            setFeatureSavePending(false);
        }
    };

    const handleSaveStorage = async (value) => {
        setAppSettingsError(null);
        setAppSettingsSaved(false);
        setAppSettingsSaving(true);
        try {
            await updateAppSettings({ imageCloudStorage: value });
            setImageCloudStorage(value);
            setAppSettingsSaved(true);
            toastSuccess('Storage updated');
        } catch (err) {
            setAppSettingsError(err.response?.data?.error || 'Update failed');
            toastError(err, 'Failed to update storage');
        } finally {
            setAppSettingsSaving(false);
        }
    };

    const handleToggleStatus = async (user) => {
        setActioningId(user._id);
        setError(null);
        try {
            await authApi.updateUserStatus(user._id, !user.isActive);
            setUsers((prev) => prev.map((u) => (u._id === user._id ? { ...u, isActive: !u.isActive } : u)));
            toastSuccess(`User ${!user.isActive ? 'activated' : 'deactivated'}`);
        } catch (err) {
            setError(err.response?.data?.error || 'Failed to update');
            toastError(err, 'Failed to update user');
        } finally {
            setActioningId(null);
        }
    };

    const handleDeleteUser = async (user) => {
        const ok = await confirmToast({
            title: 'Delete user?',
            description: `${user.name} (${user.email}) will be permanently removed.`,
            confirmLabel: 'Delete',
        });
        if (!ok) return;
        setActioningId(user._id);
        setError(null);
        try {
            await authApi.deleteUser(user._id);
            setUsers((prev) => prev.filter((u) => u._id !== user._id));
            toastSuccess('User deleted');
        } catch (err) {
            setError(err.response?.data?.error || 'Failed to delete');
            toastError(err, 'Failed to delete user');
        } finally {
            setActioningId(null);
        }
    };

    const handleResetUser2FA = async (targetUser) => {
        const ok = await confirmToast({
            title: 'Reset 2FA for user?',
            description: `Two-Factor Authentication for ${targetUser.name} (${targetUser.email}) will be disabled. They will be able to log in with just their password.`,
            confirmLabel: 'Reset 2FA',
        });
        if (!ok) return;
        setActioningId(targetUser._id);
        setError(null);
        try {
            await authApi.resetUser2FA(targetUser._id);
            setUsers((prev) => prev.map((u) => (u._id === targetUser._id ? { ...u, isTwoFactorEnabled: false } : u)));
            toastSuccess(`2FA has been disabled for ${targetUser.name}`);
        } catch (err) {
            setError(err.response?.data?.error || 'Failed to reset 2FA');
            toastError(err, 'Failed to reset 2FA');
        } finally {
            setActioningId(null);
        }
    };

    const openEditUser = (u) => {
        setEditError(null);
        setEditTarget(u);
        setEditForm({
            name: u?.name || '',
            email: u?.email || '',
            password: '',
            role: u?.role || 'user',
        });
        setEditPasswordVisible(false);
        setEditModalOpen(true);
    };

    const handleResetPassword = async () => {
        if (!editTarget?._id) return;
        setResetPasswordLoading(true);
        setEditError(null);
        try {
            const result = await authApi.resetUserPassword(editTarget._id);
            const tempPassword = result?.tempPassword;
            if (!tempPassword) {
                throw new Error('Temporary password missing from response');
            }
            setEditForm((f) => ({ ...f, password: tempPassword }));
            setEditPasswordVisible(true);
            toastSuccess('Temporary password generated');
        } catch (err) {
            const msg = err.response?.data?.error || 'Failed to reset password';
            setEditError(msg);
            toastError(err, 'Failed to reset password');
        } finally {
            setResetPasswordLoading(false);
        }
    };

    const handleEditUser = async (e) => {
        e.preventDefault();
        if (!editTarget?._id) return;
        setEditLoading(true);
        setEditError(null);
        try {
            const payload = {
                name: String(editForm.name || '').trim(),
                email: String(editForm.email || '').trim(),
                role: editForm.role,
                ...(editForm.password ? { password: editForm.password } : {}),
            };
            const result = await authApi.updateUser(editTarget._id, payload);
            const updated = result?.user || null;
            if (updated?._id) {
                setUsers((prev) => prev.map((u) => (u._id === updated._id ? { ...u, ...updated } : u)));
            } else {
                // Fallback: reload users if backend returns a different shape
                loadUsers();
            }
            setEditModalOpen(false);
            setEditTarget(null);
            setEditForm({ name: '', email: '', password: '', role: 'user' });
            setEditPasswordVisible(false);
            toastSuccess('User updated');
        } catch (err) {
            setEditError(err.response?.data?.error || 'Failed to update user');
            toastError(err, 'Failed to update user');
        } finally {
            setEditLoading(false);
        }
    };


    const handleCreateUser = async (e) => {
        e.preventDefault();

        if (
            !createForm.name.trim() ||
            !createForm.email.trim() ||
            !createForm.password.trim()
        ) {
            setCreateError("Name, email, and password are required");
            return;
        }

        if (!captchaId || !captchaAnswer.trim()) {
            setCreateError("Please enter CAPTCHA");
            return;
        }

        setCreateLoading(true);
        setCreateError(null);

        try {
            const created = await authApi.createUser({
                name: createForm.name.trim(),
                email: createForm.email.trim(),
                password: createForm.password,
                role: createForm.role,
                captchaId,
                captchaAnswer,
            });

            const u = {
                ...created.user,
                _id: created.user.id || created.user._id,
            };

            setUsers((prev) => [u, ...prev]);

            setCreateModalOpen(false);

            setCreateForm({
                name: "",
                email: "",
                password: "",
                role: "user",
            });

            setCaptchaAnswer("");
            setCaptchaId("");

            toastSuccess("User created");

        } catch (err) {
            setCreateError(
                err.response?.data?.message ||
                err.response?.data?.error ||
                "Failed to create user"
            );

            toastError(err, "Failed to create user");

        } finally {
            setCreateLoading(false);
            setCaptchaVersion((prev) => prev + 1);
        }
    };

    const handleRoomAssetUpload = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setAssetUploading(true);
        try {
            const formData = new FormData();
            formData.append('room', file);
            formData.append('category', assetCategory);
            await uploadRoomImage(formData);
            await loadAssetConfig(assetCategory);
            toastSuccess('Room uploaded');
        } catch (err) {
            toastError(err, 'Failed to upload room');
        } finally {
            setAssetUploading(false);
            e.target.value = '';
        }
    };
    const handleDeleteRoomAsset = async (id) => {
        if (!id) return;
        const ok = await confirmToast({ title: 'Delete room asset?', description: 'This room image will be removed from the category.' });
        if (!ok) return;
        try {
            await deleteRoomImageById(id);
            await loadAssetConfig(assetCategory);
            toastSuccess('Room deleted');
        } catch (err) {
            toastError(err, 'Failed to delete room');
        }
    };
    const handleSelectTileFile = (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        if (!file.type?.startsWith('image/')) {
            toastError(null, 'Please select an image file.');
            return;
        }
        if (selectedTilePreviewUrl) URL.revokeObjectURL(selectedTilePreviewUrl);
        setLastUploadedTileUrl(null);
        setSelectedTileFile(file);
        setSelectedTilePreviewUrl(URL.createObjectURL(file));
        setTileCropModalOpen(true);
    };
    const focusTileDropzone = useCallback(() => {
        const el = tileDropzoneRef.current;
        if (!el) return;
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        requestAnimationFrame(() => el.focus?.());
    }, []);
    const handleSetTileFile = useCallback((file) => {
        if (!file) return;
        if (!file.type?.startsWith('image/')) {
            toastError(null, 'Please use an image file.');
            return;
        }
        if (selectedTilePreviewUrl) URL.revokeObjectURL(selectedTilePreviewUrl);
        setLastUploadedTileUrl(null);
        setSelectedTileFile(file);
        setSelectedTilePreviewUrl(URL.createObjectURL(file));
        setTileCropModalOpen(true);
    }, [selectedTilePreviewUrl]);
    const handleTileDrop = useCallback((e) => {
        e.preventDefault();
        e.stopPropagation();
        setTileDropActive(false);
        const file = e.dataTransfer?.files?.[0];
        if (!file) return;
        handleSetTileFile(file);
    }, [handleSetTileFile]);
    const handleTilePaste = useCallback((e) => {
        const items = Array.from(e.clipboardData?.items || []);
        const imageItem = items.find((it) => it.kind === 'file' && String(it.type || '').startsWith('image/'));
        if (!imageItem) return;
        const file = imageItem.getAsFile();
        if (!file) return;
        e.preventDefault();
        handleSetTileFile(file);
        focusTileDropzone();
    }, [handleSetTileFile, focusTileDropzone]);
    useEffect(() => {
        if (activeModule !== 'assets') return;
        const onPaste = (e) => {
            const items = Array.from(e.clipboardData?.items || []);
            const imageItem = items.find((it) => it.kind === 'file' && String(it.type || '').startsWith('image/'));
            if (!imageItem) return;
            const file = imageItem.getAsFile();
            if (!file) return;
            e.preventDefault();
            handleSetTileFile(file);
            focusTileDropzone();
        };
        window.addEventListener('paste', onPaste, true);
        return () => window.removeEventListener('paste', onPaste, true);
    }, [activeModule, handleSetTileFile, focusTileDropzone]);
    const handleClearTilePreview = () => {
        if (selectedTilePreviewUrl) URL.revokeObjectURL(selectedTilePreviewUrl);
        setSelectedTileFile(null);
        setSelectedTilePreviewUrl(null);
    };
    const handleTileAssetUpload = async () => {
        if (!selectedTileFile) {
            toastError(null, 'Tile image is required.');
            return;
        }
        if (!String(tileForm.name || '').trim()) {
            toastError(null, 'Tile name is required.');
            return;
        }
        if (tileVisibilityMode === 'particular' && !tileAssignedAdminId) {
            toastError(null, 'Select a user for particular visibility.');
            return;
        }
        setAssetUploading(true);
        const { width, height } = getSizeByLabel(tileForm.sizeKey, tileForm.customWidth, tileForm.customHeight);
        const formData = new FormData();
        formData.append('tile', selectedTileFile);
        formData.append('name', String(tileForm.name || '').trim());
        formData.append('category', String(tileForm.category || '').trim());
        formData.append('surfaceType', tileForm.surfaceType);
        formData.append('width', String(width));
        formData.append('height', String(height));
        formData.append('unit', tileForm.unit);
        formData.append('visibilityMode', tileVisibilityMode === 'particular' ? 'particular' : 'default');
        formData.append(
            'assignedUserIds',
            JSON.stringify(tileVisibilityMode === 'particular' && tileAssignedAdminId ? [tileAssignedAdminId] : [])
        );
        try {
            const result = await uploadVisualizerTile(formData);
            setLastUploadedTileUrl(result?.url || null);
            handleClearTilePreview();
            setTileForm((p) => ({ ...p, name: '' }));
            setTileVisibilityMode('default');
            setTileAssignedAdminId('');
            await loadAssetConfig(assetCategory);
            toastSuccess('Tile uploaded');
        } catch (err) {
            toastError(err, 'Failed to upload tile');
        } finally {
            setAssetUploading(false);
        }
    };
    const handleTileToggle = async (id, isActive) => {
        try {
            await updateVisualizerTile(id, { isActive: !isActive });
            await loadAssetConfig(assetCategory);
            toastSuccess(isActive ? 'Tile disabled' : 'Tile enabled');
        } catch (err) {
            toastError(err, 'Failed to update tile');
        }
    };
    const handleTileDelete = async (id) => {
        const ok = await confirmToast({ title: 'Delete tile?', description: 'This tile will be removed from the default library.' });
        if (!ok) return;
        try {
            await deleteVisualizerTile(id);
            await loadAssetConfig(assetCategory);
            toastSuccess('Tile deleted');
        } catch (err) {
            toastError(err, 'Failed to delete tile');
        }
    };

    const openReplyMail = (row) => {
        const to = encodeURIComponent(row.email || '');
        const subject = encodeURIComponent(`Re: Your inquiry - Tileverz`);
        const body = encodeURIComponent(
            `Hi ${[row.firstName, row.lastName].filter(Boolean).join(' ') || 'there'},\n\nThank you for reaching out.\n\n`
        );
        window.location.href = `mailto:${to}?subject=${subject}&body=${body}`;
    };

    const filteredContacts = contactFilter.trim()
        ? contacts.filter((c) => {
            const q = contactFilter.toLowerCase();
            const name = [c.firstName, c.lastName].filter(Boolean).join(' ').toLowerCase();
            const email = (c.email || '').toLowerCase();
            const message = (c.message || '').toLowerCase();
            return name.includes(q) || email.includes(q) || message.includes(q);
        })
        : contacts;


    const [captchaId, setCaptchaId] = useState("");
    const [captchaAnswer, setCaptchaAnswer] = useState("");
    const [captchaVersion, setCaptchaVersion] = useState(0);

    return (
        <div className="admin-view">
            <div className="admin-view__header">
                <h1>Admin</h1>
                <p>Control settings and user management. Secure access only.</p>
            </div>

            <div className="admin-view__tabs">
                {isSuperAdmin && (
                    <button
                        type="button"
                        className={activeModule === 'control' ? 'active' : ''}
                        onClick={() => setActiveModule('control')}
                    >
                        <span className="admin-tab-icon"><Database size={18} /></span>
                        <span className="admin-tab-label">Control Setting</span>
                    </button>
                )}
                {(isSuperAdmin || isAdmin) && (
                    <button
                        type="button"
                        className={activeModule === 'organization' ? 'active' : ''}
                        onClick={() => setActiveModule('organization')}
                    >
                        <span className="admin-tab-icon"><Building2 size={18} /></span>
                        <span className="admin-tab-label">
                            {isSuperAdmin ? 'Organizations' : 'My Organization'}
                        </span>
                        {isSuperAdmin && organizations?.length > 0 && (
                            <span className="admin-tab-badge">{organizations.length}</span>
                        )}
                    </button>
                )}
                {isSuperAdmin && (
                    <button
                        type="button"
                        className={activeModule === 'subscriptions' ? 'active' : ''}
                        onClick={() => setActiveModule('subscriptions')}
                    >
                        <span className="admin-tab-icon"><CreditCard size={18} /></span>
                        <span className="admin-tab-label">Subscriptions</span>
                    </button>
                )}
                {isSuperAdmin && (
                    <button
                        type="button"
                        className={activeModule === 'plans' ? 'active' : ''}
                        onClick={() => setActiveModule('plans')}
                    >
                        <span className="admin-tab-icon"><Sparkles size={18} /></span>
                        <span className="admin-tab-label">Subscription Plans</span>
                    </button>
                )}
                <button
                    type="button"
                    className={activeModule === 'users' ? 'active' : ''}
                    onClick={() => setActiveModule('users')}
                >
                    <span className="admin-tab-icon"><Users size={18} /></span>
                    <span className="admin-tab-label">User Module</span>
                    {users?.length > 0 && <span className="admin-tab-badge">{users.length}</span>}
                </button>
                {(isSuperAdmin || isAdmin) && (
                    <button
                        type="button"
                        className={activeModule === 'assets' ? 'active' : ''}
                        onClick={() => setActiveModule('assets')}
                    >
                        <span className="admin-tab-icon"><FolderOpen size={18} /></span>
                        <span className="admin-tab-label">Room Assets</span>
                    </button>
                )}
                <button
                    type="button"
                    className={activeModule === 'contact' ? 'active' : ''}
                    onClick={() => setActiveModule('contact')}
                >
                    <span className="admin-tab-icon"><Mail size={18} /></span>
                    <span className="admin-tab-label">Contact</span>
                    {contacts?.length > 0 && <span className="admin-tab-badge">{contacts.length}</span>}
                </button>
            </div>

            {activeModule === 'control' && (
                <section className="admin-card">
                    <h2>Image storage (AWS / Cloudinary)</h2>
                    <p className="admin-card__hint">Choose where room images and exports are stored. Changes apply to new uploads.</p>
                    {appSettingsLoading ? (
                        <div className="admin-loading"><Loader2 size={24} className="spin" /> Loading…</div>
                    ) : (
                        <>
                            <div className="admin-storage-btns">
                                <button
                                    type="button"
                                    className={imageCloudStorage === 'cloudinary' ? 'active' : ''}
                                    onClick={() => handleSaveStorage('cloudinary')}
                                    disabled={appSettingsSaving}
                                >
                                    <Cloud size={20} /> Cloudinary
                                </button>
                                {/* <button
                                    type="button"
                                    className={imageCloudStorage === 's3' ? 'active' : ''}
                                    onClick={() => handleSaveStorage('s3')}
                                    disabled={appSettingsSaving}
                                >
                                    <Database size={20} /> AWS S3
                                </button> */}
                            </div>
                            {appSettingsError && <p className="admin-error">{appSettingsError}</p>}
                            {appSettingsSaved && <p className="admin-success">Storage updated.</p>}
                        </>
                    )}

                    <hr style={{ margin: '1.5rem 0', border: 'none', borderTop: `1px solid ${isDark ? '#1e293b' : '#e2e8f0'}` }} />

                    <h2 style={{ marginBottom: '0.5rem', fontSize: '1.25rem', color: isDark ? '#f8fafc' : '#0f172a' }}>Design &amp; Room Canvas</h2>
                    <p className="admin-card__hint">Configure tile picker UI and role features. All changes require OTP verification.</p>

                    <div style={{ marginBottom: '1.25rem' }}>
                        <div style={{ fontSize: '0.875rem', fontWeight: 700, color: isDark ? '#f8fafc' : '#475569', marginBottom: '0.5rem' }}>Tile picker UI mode</div>
                        <p style={{ fontSize: '0.8rem', color: isDark ? '#94a3b8' : '#64748b', margin: '0 0 0.5rem 0' }}>How tiles are shown in Room Canvas sidepanel: dropdown + search, or full list only.</p>
                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <button
                                type="button"
                                onClick={() => handleSaveTilePickerMode('dropdown')}
                                disabled={featureSavePending || tilePickerMode === 'dropdown'}
                                style={{
                                    padding: '0.6rem 1rem',
                                    borderRadius: '10px',
                                    border: tilePickerMode === 'dropdown' ? '2px solid #000F45' : (isDark ? '1px solid #334155' : '1px solid #e2e8f0'),
                                    background: tilePickerMode === 'dropdown' ? (isDark ? 'rgba(0, 15, 69, 0.4)' : '#eef2ff') : (isDark ? '#1e293b' : '#fff'),
                                    color: tilePickerMode === 'dropdown' ? (isDark ? '#38bdf8' : '#000F45') : (isDark ? '#cbd5e1' : '#64748b'),
                                    fontWeight: 600,
                                    fontSize: '0.875rem',
                                    cursor: featureSavePending ? 'not-allowed' : 'pointer',
                                }}
                            >
                                Dropdown + Search
                            </button>
                            <button
                                type="button"
                                onClick={() => handleSaveTilePickerMode('fullList')}
                                disabled={featureSavePending || tilePickerMode === 'fullList'}
                                style={{
                                    padding: '0.6rem 1rem',
                                    borderRadius: '10px',
                                    border: tilePickerMode === 'fullList' ? (isDark ? '2px solid #ef4444' : '2px solid #0f172a') : (isDark ? '1px solid #334155' : '1px solid #e2e8f0'),
                                    background: tilePickerMode === 'fullList' ? (isDark ? 'rgba(239, 68, 68, 0.2)' : '#0f172a') : (isDark ? '#1e293b' : '#fff'),
                                    color: tilePickerMode === 'fullList' ? (isDark ? '#f87171' : '#fff') : (isDark ? '#cbd5e1' : '#64748b'),
                                    fontWeight: 600,
                                    fontSize: '0.875rem',
                                    cursor: featureSavePending ? 'not-allowed' : 'pointer',
                                }}
                            >
                                Full List
                            </button>
                        </div>
                        {featureSavePending && <span style={{ fontSize: '0.8rem', color: isDark ? '#94a3b8' : '#64748b', marginLeft: '0.5rem' }}>Saving…</span>}
                    </div>

                    <div style={{ marginBottom: '1rem' }}>
                        <div style={{ fontSize: '0.875rem', fontWeight: 700, color: isDark ? '#f8fafc' : '#475569', marginBottom: '0.5rem' }}>Room delete (×)</div>
                        <p style={{ fontSize: '0.8rem', color: isDark ? '#94a3b8' : '#64748b', margin: 0 }}>Delete button for rooms is <strong>only for Super Admin</strong>. Admin and users do not see room delete; no toggle needed.</p>
                    </div>

                    <div style={{ marginBottom: '1rem' }}>
                        <div style={{ fontSize: '0.875rem', fontWeight: 700, color: isDark ? '#f8fafc' : '#475569', marginBottom: '0.5rem' }}>Role features (Admin &amp; User)</div>
                        <p style={{ fontSize: '0.8rem', color: isDark ? '#94a3b8' : '#64748b', margin: '0 0 0.75rem 0' }}>Super Admin has all features by default. Configure what Admin and User can do in Room Canvas. Saving requires OTP.</p>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', maxWidth: '520px' }}>
                            <div className="admin-role-box" style={{ border: `1px solid ${isDark ? '#1e293b' : '#e2e8f0'}`, borderRadius: '10px', padding: '0.75rem 1rem', background: isDark ? '#0f172a' : '#f8fafc' }}>
                                <div style={{ fontWeight: 700, color: isDark ? '#60a5fa' : '#1d4ed8', marginBottom: '0.5rem', fontSize: '0.9rem' }}>Admin</div>
                                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem', cursor: 'pointer', fontSize: '0.85rem', color: isDark ? '#f1f5f9' : '#1e293b' }}>
                                    <input type="checkbox" checked={roleFeatures.admin.canUploadTiles} onChange={(e) => setRoleFeatures((r) => ({ ...r, admin: { ...r.admin, canUploadTiles: e.target.checked } }))} />
                                    Can upload tiles
                                </label>
                                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.85rem', color: isDark ? '#f1f5f9' : '#1e293b' }}>
                                    <input type="checkbox" checked={roleFeatures.admin.canDeleteOwnTiles} onChange={(e) => setRoleFeatures((r) => ({ ...r, admin: { ...r.admin, canDeleteOwnTiles: e.target.checked } }))} />
                                    Can delete own tiles
                                </label>
                            </div>
                            <div className="admin-role-box" style={{ border: `1px solid ${isDark ? '#1e293b' : '#e2e8f0'}`, borderRadius: '10px', padding: '0.75rem 1rem', background: isDark ? '#0f172a' : '#f8fafc' }}>
                                <div style={{ fontWeight: 700, color: isDark ? '#60a5fa' : '#1d4ed8', marginBottom: '0.5rem', fontSize: '0.9rem' }}>User</div>
                                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem', cursor: 'pointer', fontSize: '0.85rem', color: isDark ? '#f1f5f9' : '#1e293b' }}>
                                    <input type="checkbox" checked={roleFeatures.user.canUploadTiles} onChange={(e) => setRoleFeatures((r) => ({ ...r, user: { ...r.user, canUploadTiles: e.target.checked } }))} />
                                    Can upload tiles
                                </label>
                                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.85rem', color: isDark ? '#f1f5f9' : '#1e293b' }}>
                                    <input type="checkbox" checked={roleFeatures.user.canDeleteOwnTiles} onChange={(e) => setRoleFeatures((r) => ({ ...r, user: { ...r.user, canDeleteOwnTiles: e.target.checked } }))} />
                                    Can delete own tiles
                                </label>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={handleSaveRoleFeatures}
                            disabled={featureSavePending}
                            style={{
                                marginTop: '0.75rem',
                                padding: '0.5rem 1rem',
                                borderRadius: '8px',
                                border: 'none',
                                background: featureSavePending ? (isDark ? '#334155' : '#cbd5e1') : '#000F45',
                                color: '#fff',
                                fontWeight: 600,
                                fontSize: '0.875rem',
                                cursor: featureSavePending ? 'not-allowed' : 'pointer',
                            }}
                        >
                            {featureSavePending ? 'Saving…' : 'Save role features (OTP required)'}
                        </button>
                    </div>
                </section>
            )}

            {activeModule === 'organization' && (
                <div>
                    {isSuperAdmin && (
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            flexWrap: 'wrap',
                            gap: '0.75rem',
                            marginBottom: '1rem',
                            padding: '0.75rem 1rem',
                            borderRadius: '12px',
                            background: isDark ? '#111827' : '#ffffff',
                            border: `1px solid ${isDark ? '#1e293b' : '#e2e8f0'}`
                        }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                                <div style={{ display: 'inline-flex', background: isDark ? '#1e293b' : '#f1f5f9', padding: '3px', borderRadius: '8px' }}>
                                    <button
                                        type="button"
                                        onClick={() => setOrgViewMode('detail')}
                                        style={{
                                            border: 'none',
                                            padding: '6px 12px',
                                            borderRadius: '6px',
                                            fontSize: '0.82rem',
                                            fontWeight: 600,
                                            cursor: 'pointer',
                                            background: orgViewMode === 'detail' ? (isDark ? '#0284c7' : '#000F45') : 'transparent',
                                            color: orgViewMode === 'detail' ? '#ffffff' : (isDark ? '#94a3b8' : '#64748b'),
                                            transition: 'all 0.15s ease'
                                        }}
                                    >
                                        Workspace View
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setOrgViewMode('all')}
                                        style={{
                                            border: 'none',
                                            padding: '6px 12px',
                                            borderRadius: '6px',
                                            fontSize: '0.82rem',
                                            fontWeight: 600,
                                            cursor: 'pointer',
                                            background: orgViewMode === 'all' ? (isDark ? '#0284c7' : '#000F45') : 'transparent',
                                            color: orgViewMode === 'all' ? '#ffffff' : (isDark ? '#94a3b8' : '#64748b'),
                                            transition: 'all 0.15s ease'
                                        }}
                                    >
                                        All Organizations ({organizations?.length || 0})
                                    </button>
                                </div>

                                {orgViewMode === 'detail' && organizations?.length > 0 && (
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                        <span style={{ fontSize: '0.82rem', color: isDark ? '#94a3b8' : '#64748b', fontWeight: 600 }}>Switch Org:</span>
                                        <select
                                            className="admin-select"
                                            value={selectedOrgId || ''}
                                            onChange={(e) => {
                                                const newId = e.target.value;
                                                setSelectedOrgId(newId);
                                                const match = organizations.find((o) => (o._id || o.id) === newId);
                                                if (match) {
                                                    setCurrentOrg(match);
                                                    if (match.subscription) setCurrentSub(match.subscription);
                                                }
                                            }}
                                            style={{ minWidth: '180px', padding: '5px 10px', fontSize: '0.82rem' }}
                                        >
                                            {organizations.map((org) => {
                                                const id = org._id || org.id;
                                                return (
                                                    <option key={id} value={id}>
                                                        {org.name} {org.isActive === false ? '(Inactive)' : ''}
                                                    </option>
                                                );
                                            })}
                                        </select>
                                    </div>
                                )}
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                {orgViewMode === 'detail' && currentOrg && (
                                    <button
                                        type="button"
                                        className="btn-icon"
                                        onClick={() => {
                                            setEditOrgTarget(currentOrg);
                                            setEditOrgModalOpen(true);
                                        }}
                                        title="Edit this organization"
                                        style={{ padding: '6px 10px', fontSize: '0.82rem', gap: '4px', display: 'inline-flex', alignItems: 'center' }}
                                    >
                                        <Edit3 size={14} /> Edit Org
                                    </button>
                                )}
                                <button
                                    type="button"
                                    className="admin-btn-create"
                                    onClick={() => setCreateOrgModalOpen(true)}
                                    style={{ padding: '6px 12px', fontSize: '0.82rem' }}
                                >
                                    <Building2 size={15} /> + New Organization
                                </button>
                            </div>
                        </div>
                    )}

                    {(!isSuperAdmin || orgViewMode === 'detail') ? (
                        <MyOrganizationModule
                            organization={currentOrg}
                            subscription={currentSub}
                            loading={!currentOrg && (orgDetailLoading || orgsLoading)}
                            onRefresh={() => {
                                if (selectedOrgId) {
                                    loadOrganizationDetails(selectedOrgId);
                                } else if (!isSuperAdmin) {
                                    const myOrgId = typeof user?.organizationId === 'object'
                                        ? user.organizationId._id || user.organizationId.id
                                        : user?.organizationId;
                                    if (myOrgId) loadOrganizationDetails(myOrgId);
                                }
                            }}
                            onNavigateToUsers={() => setActiveModule('users')}
                            onOpenCreateUser={() => {
                                setCreateModalOpen(true);
                                setCreateError(null);
                                setCreateForm({ name: '', email: '', password: '', role: 'user' });
                            }}
                            onOpenRenewModal={() => {
                                setRenewOrgTarget(currentOrg);
                                setRenewSubTarget(currentSub);
                                setRenewModalOpen(true);
                            }}
                            onOpenCreateOrg={() => setCreateOrgModalOpen(true)}
                            isSuperAdmin={isSuperAdmin}
                            isDark={isDark}
                        />
                    ) : (
                        <OrganizationsModule
                            organizations={organizations}
                            loading={organizations.length === 0 && orgsLoading}
                            onRefresh={loadAllOrganizations}
                            onSelectOrgForUsers={(orgId) => {
                                setActiveModule('users');
                            }}
                            onSelectOrgForWorkspace={(orgId) => {
                                setSelectedOrgId(orgId);
                                const match = organizations.find((o) => (o._id || o.id) === orgId);
                                if (match) {
                                    setCurrentOrg(match);
                                    if (match.subscription) setCurrentSub(match.subscription);
                                }
                                setOrgViewMode('detail');
                            }}
                            onOpenCreateModal={() => setCreateOrgModalOpen(true)}
                            onOpenEditModal={(org) => {
                                setEditOrgTarget(org);
                                setEditOrgModalOpen(true);
                            }}
                            onOpenRenewModal={(org) => {
                                setRenewOrgTarget(org);
                                setRenewSubTarget(org?.subscription || null);
                                setRenewModalOpen(true);
                            }}
                            isDark={isDark}
                        />
                    )}
                </div>
            )}

            {activeModule === 'subscriptions' && isSuperAdmin && (
                <SubscriptionsModule
                    onOpenRenewModal={(org, sub) => {
                        setRenewOrgTarget(org);
                        setRenewSubTarget(sub);
                        setRenewModalOpen(true);
                    }}
                    isDark={isDark}
                />
            )}

            {activeModule === 'plans' && isSuperAdmin && (
                <SubscriptionPlansModule isDark={isDark} />
            )}

            {activeModule === 'users' && (
                <section className="admin-card">
                    <div className="admin-card__row">
                        <div>
                            <h2>Admin &amp; users</h2>
                            <p className="admin-card__hint">Create, activate, deactivate, or delete user accounts.</p>
                        </div>
                        <button
                            type="button"
                            className="admin-btn-create"
                            onClick={() => { setCreateModalOpen(true); setCreateError(null); setCreateForm({ name: '', email: '', password: '', role: 'user' }); }}
                        >
                            <UserPlus size={18} /> Create User
                        </button>
                    </div>
                    {error && <p className="admin-error">{error}</p>}
                    {usersLoading ? (
                        <div className="admin-loading"><Loader2 size={24} className="spin" /> Loading…</div>
                    ) : (
                        <div className="admin-table-wrap">
                            <table className="admin-table">
                                <thead>
                                    <tr>
                                        <th>Name</th>
                                        <th>Email</th>
                                        <th>Role</th>
                                        <th>Status</th>
                                        <th>2FA</th>
                                        <th>Created</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {users.map((u) => (
                                        <tr key={u._id}>
                                            <td>{u.name}</td>
                                            <td>{u.email}</td>
                                            <td><span className={`role-badge role-${u.role}`}>{u.role}</span></td>
                                            <td>
                                                <span className={`status-badge ${u.isActive ? 'active' : 'inactive'}`}>
                                                    {u.isActive ? 'Active' : 'Inactive'}
                                                </span>
                                            </td>
                                            <td>
                                                <span style={{
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: '5px',
                                                    fontSize: '0.75rem',
                                                    fontWeight: 600,
                                                    padding: '3px 8px',
                                                    borderRadius: '6px',
                                                    background: u.isTwoFactorEnabled
                                                        ? (isDark ? 'rgba(34, 197, 94, 0.15)' : '#dcfce7')
                                                        : (isDark ? '#1e293b' : '#f1f5f9'),
                                                    color: u.isTwoFactorEnabled
                                                        ? (isDark ? '#4ade80' : '#15803d')
                                                        : (isDark ? '#94a3b8' : '#64748b'),
                                                }}>
                                                    {u.isTwoFactorEnabled ? <ShieldCheck size={13} /> : <ShieldAlert size={13} />}
                                                    {u.isTwoFactorEnabled
                                                        ? (u.twoFactorMethod === 'email' ? 'Email OTP' : 'Authenticator')
                                                        : 'Off'}
                                                </span>
                                            </td>
                                            <td>{u.createdAt ? new Date(u.createdAt).toLocaleDateString() : '—'}</td>
                                            <td>
                                                <div className="admin-actions">
                                                    {isSuperAdmin && (
                                                        <button
                                                            type="button"
                                                            title="Edit"
                                                            onClick={() => openEditUser(u)}
                                                            disabled={actioningId === u._id}
                                                            className="btn-icon"
                                                        >
                                                            <Edit3 size={16} />
                                                        </button>
                                                    )}
                                                    {isSuperAdmin && u.isTwoFactorEnabled && (
                                                        <button
                                                            type="button"
                                                            title="Reset 2FA (Emergency Unlock)"
                                                            onClick={() => handleResetUser2FA(u)}
                                                            disabled={actioningId === u._id}
                                                            className="btn-icon"
                                                            style={{ color: '#f59e0b' }}
                                                        >
                                                            <KeyRound size={16} />
                                                        </button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        title={u.isActive ? 'Deactivate' : 'Activate'}
                                                        onClick={() => handleToggleStatus(u)}
                                                        disabled={actioningId === u._id}
                                                        className="btn-icon"
                                                    >
                                                        {actioningId === u._id ? <Loader2 size={16} className="spin" /> : u.isActive ? <UserX size={16} /> : <UserCheck size={16} />}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        title="Delete"
                                                        onClick={() => handleDeleteUser(u)}
                                                        disabled={actioningId === u._id}
                                                        className="btn-icon danger"
                                                    >
                                                        <Trash2 size={16} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                            {users.length === 0 && <p className="admin-empty">No admin or user accounts yet. Click &quot;Create User&quot; to add one.</p>}
                        </div>
                    )}
                </section>
            )}

            {activeModule === 'assets' && (
                <section className="admin-card">
                    {isSuperAdmin ? (
                        <>
                            <h2>Room category assets (admin)</h2>
                            <p className="admin-card__hint">Upload category-based room scenes and default size-based tiles for the room canvas visualizer.</p>
                            <div className="admin-assets-row">
                                <select value={assetCategory} onChange={(e) => setAssetCategory(e.target.value)} className="admin-select">
                                    {roomCategories.map((c) => <option key={c} value={c}>{c}</option>)}
                                </select>
                                <label className="admin-btn-upload" style={{ color: isDark ? '#f8fafc' : '#0f172a', background: isDark ? '#1e293b' : '#f1f5f9', border: `1px solid ${isDark ? '#334155' : '#e2e8f0'}` }}>
                                    {assetUploading ? 'Uploading…' : 'Upload room'}
                                    <input type="file" accept="image/*" onChange={handleRoomAssetUpload} style={{ display: 'none' }} />
                                </label>
                                {assetLoading && <span className="admin-loading-text" style={{ color: isDark ? '#94a3b8' : '#64748b' }}>Refreshing…</span>}
                            </div>
                            <div className="admin-rooms-grid">
                                {categoryRooms.map((room) => (
                                    <div key={room.id || room.key} className="admin-room-card">
                                        <img src={room.url} alt={room.filename} />
                                        <div className="admin-room-card-body">
                                            <span className="admin-room-filename">{room.filename}</span>
                                            <button type="button" onClick={() => handleDeleteRoomAsset(room.id)} className="admin-btn-small danger">Delete</button>
                                        </div>
                                    </div>
                                ))}
                                {!categoryRooms.length && !assetLoading && <div className="admin-empty-inline">No rooms in selected category.</div>}
                            </div>
                            <h3 className="admin-card-h3">Tile library (size-based):</h3>
                            <p className="admin-card__hint" style={{ marginTop: '-0.25rem', marginBottom: '0.75rem' }}>
                                Choose who can see uploaded tiles in the room canvas: <strong>Default</strong> (all admins and users) or <strong>Particular</strong> (only selected users).
                            </p>
                        </>
                    ) : (
                        <>
                            <h2>Tile library (admin)</h2>
                            <p className="admin-card__hint">Admins can manage (enable/disable/delete) tiles.</p>
                            {assetLoading && <div className="admin-loading"><Loader2 size={24} className="spin" /> Loading…</div>}
                        </>
                    )}
                    {selectedTilePreviewUrl ? (
                        <div className="admin-tile-preview" style={{ background: isDark ? '#0f172a' : '#f8fafc', border: `1px solid ${isDark ? '#1e293b' : '#e2e8f0'}` }}>
                            <span className="admin-tile-preview-label" style={{ color: isDark ? '#cbd5e1' : '#64748b' }}>Preview — confirm then click Upload</span>
                            <img src={selectedTilePreviewUrl} alt="Selected tile preview" className="admin-tile-preview-img" />
                            <button type="button" onClick={handleClearTilePreview} className="admin-btn-small">Clear</button>
                        </div>
                    ) : lastUploadedTileUrl ? (
                        <div className="admin-tile-preview" style={{ background: isDark ? '#0f172a' : '#f8fafc', border: `1px solid ${isDark ? '#1e293b' : '#e2e8f0'}` }}>
                            <span className="admin-tile-preview-label" style={{ color: isDark ? '#cbd5e1' : '#64748b' }}>Last uploaded</span>
                            <img src={lastUploadedTileUrl} alt="Last uploaded tile" className="admin-tile-preview-img" />
                            <button type="button" onClick={() => setLastUploadedTileUrl(null)} className="admin-btn-small">Clear</button>
                        </div>
                    ) : null}
                    {isSuperAdmin && (
                        <div className="admin-tile-form">
                            <div
                                ref={tileDropzoneRef}
                                role="button"
                                tabIndex={0}
                                onClick={() => tileFileInputRef.current?.click?.()}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') tileFileInputRef.current?.click?.();
                                }}
                                onDragOver={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setTileDropActive(true);
                                }}
                                onDragEnter={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setTileDropActive(true);
                                }}
                                onDragLeave={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setTileDropActive(false);
                                }}
                                onDrop={handleTileDrop}
                                onPaste={handleTilePaste}
                                style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: 6,
                                    alignItems: 'flex-start',
                                    justifyContent: 'center',
                                    padding: '12px 14px',
                                    borderRadius: 10,
                                    border: `2px dashed ${tileDropActive ? '#000F45' : (isDark ? '#334155' : '#e2e8f0')}`,
                                    background: tileDropActive ? (isDark ? 'rgba(220, 38, 38, 0.2)' : '#fff1f2') : (isDark ? '#0f172a' : '#f8fafc'),
                                    color: isDark ? '#f8fafc' : '#0f172a',
                                    cursor: 'pointer',
                                    userSelect: 'none',
                                    gridColumn: '1 / -1',
                                    outline: 'none',
                                }}
                                title="Click to select, drag & drop, or paste an image"
                            >
                                <div style={{ fontWeight: 800, fontSize: '0.95rem', color: isDark ? '#f8fafc' : '#0f172a' }}>
                                    Tile image
                                </div>
                                <div style={{ fontSize: '0.8125rem', color: isDark ? '#94a3b8' : '#64748b' }}>
                                    Click to select • Drag & drop • Paste (Ctrl+V)
                                </div>
                                {selectedTileFile ? (
                                    <div style={{ fontSize: '0.8125rem', color: isDark ? '#60a5fa' : '#334155' }}>
                                        Selected: {selectedTileFile.name}
                                    </div>
                                ) : null}
                                <input
                                    ref={tileFileInputRef}
                                    type="file"
                                    accept="image/*"
                                    onChange={handleSelectTileFile}
                                    style={{ display: 'none' }}
                                />
                            </div>
                            <input type="text" placeholder="Tile name" value={tileForm.name} onChange={(e) => setTileForm((p) => ({ ...p, name: e.target.value }))} className="admin-input" />
                            <input type="text" placeholder="Category" value={tileForm.category} onChange={(e) => setTileForm((p) => ({ ...p, category: e.target.value }))} className="admin-input" />
                            <select value={tileForm.surfaceType} onChange={(e) => setTileForm((p) => ({ ...p, surfaceType: e.target.value }))} className="admin-select">
                                <option value="floor">Floor</option>
                                <option value="wall">Wall</option>
                                <option value="both">Floor &amp; Wall</option>
                            </select>
                            <div className="admin-tile-visibility" style={{ gridColumn: '1 / -1', border: `1px solid ${isDark ? '#1e293b' : '#e2e8f0'}`, borderRadius: 8, padding: '12px 14px', background: isDark ? '#0f172a' : '#f8fafc' }}>
                                <div style={{ fontSize: '0.8125rem', fontWeight: 700, color: isDark ? '#f8fafc' : '#334155', marginBottom: 8 }}>Who can use this tile</div>
                                <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, cursor: 'pointer', fontSize: '0.875rem', color: isDark ? '#f1f5f9' : '#1e293b' }}>
                                    <input
                                        type="radio"
                                        name="tileVis"
                                        checked={tileVisibilityMode === 'default'}
                                        onChange={() => { setTileVisibilityMode('default'); setTileAssignedAdminId(''); }}
                                    />
                                    Default — show to all admins and users
                                </label>
                                <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, cursor: 'pointer', fontSize: '0.875rem', color: isDark ? '#f1f5f9' : '#1e293b' }}>
                                    <input
                                        type="radio"
                                        name="tileVis"
                                        checked={tileVisibilityMode === 'particular'}
                                        onChange={() => { setTileVisibilityMode('particular'); }}
                                    />
                                    Particular — choose user in the list below
                                </label>
                                {tileVisibilityMode === 'particular' && (
                                    <>
                                        {usersLoading ? (
                                            <p className="admin-loading-text" style={{ margin: 0 }}>Loading users…</p>
                                        ) : assignableTileAccounts.length === 0 ? (
                                            <p className="admin-card__hint" style={{ margin: 0 }}>No user accounts yet. Create a user under User Module.</p>
                                        ) : (
                                            <div style={{ marginTop: 4 }}>
                                                <select
                                                    value={tileAssignedAdminId}
                                                    onChange={(e) => setTileAssignedAdminId(e.target.value)}
                                                    className="admin-select"
                                                    style={{ width: '100%' }}
                                                >
                                                    <option value="">Select user…</option>
                                                    {assignableTileAccounts.map((u) => {
                                                        const uid = String(u._id || u.id);
                                                        return (
                                                            <option key={uid} value={uid}>
                                                                {u.name || u.email} — {u.email}
                                                            </option>
                                                        );
                                                    })}
                                                </select>
                                                <p className="admin-card__hint" style={{ margin: '6px 0 0', fontSize: '0.75rem' }}>
                                                    This is single-select (like Floor/Wall and Size dropdowns). Tile will be visible only to this user (and super admin).
                                                </p>
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>
                            <select value={tileForm.sizeKey} onChange={(e) => setTileForm((p) => ({ ...p, sizeKey: e.target.value }))} className="admin-select">
                                {UPLOAD_TILE_SIZE_OPTIONS.map((opt) => (
                                    <option key={opt.label} value={opt.label}>{opt.label}</option>
                                ))}
                                <option value={CUSTOM_SIZE_VALUE}>Custom size</option>
                            </select>
                            {isCustomSize(tileForm.sizeKey) && (
                                <>
                                    <input type="number" min={1} placeholder="Width" value={tileForm.customWidth} onChange={(e) => setTileForm((p) => ({ ...p, customWidth: e.target.value }))} className="admin-input num" />
                                    <input type="number" min={1} placeholder="Height" value={tileForm.customHeight} onChange={(e) => setTileForm((p) => ({ ...p, customHeight: e.target.value }))} className="admin-input num" />
                                </>
                            )}
                            {selectedTileFile && (
                                <button
                                    type="button"
                                    onClick={() => setTileCropModalOpen(true)}
                                    disabled={assetUploading}
                                    className="btn-icon"
                                    style={{ whiteSpace: 'nowrap' }}
                                >
                                    Auto Crop
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={handleTileAssetUpload}
                                disabled={
                                    assetUploading
                                    || (tileVisibilityMode === 'particular' && usersLoading)
                                }
                                className="admin-btn-upload primary"
                            >
                                {assetUploading ? 'Uploading…' : 'Upload tile'}
                            </button>
                        </div>
                    )}
                    <div
                        className="admin-table-wrap"
                        style={{
                            maxHeight: '420px',
                            overflowY: 'auto',
                            overflowX: 'auto',
                            border: `1px solid ${isDark ? '#1e293b' : '#e2e8f0'}`,
                            borderRadius: '10px',
                        }}
                    >
                        <table className="admin-table">
                            <thead style={{ position: 'sticky', top: 0, zIndex: 2 }}>
                                <tr>
                                    <th>Tile</th>
                                    <th>Category</th>
                                    <th>Surface</th>
                                    <th>Visibility</th>
                                    <th>Image</th>
                                    <th>Size</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {tileAssets
                                    .slice((tilePage - 1) * tilePageSize, tilePage * tilePageSize)
                                    .map((tile) => (
                                    <tr key={tile._id || tile.id}>
                                        <td>{tile.name}</td>
                                        <td>{tile.category}</td>
                                        <td>{tile.surfaceType}</td>
                                        <td style={{ fontSize: '0.8125rem', color: isDark ? '#cbd5e1' : '#475569', maxWidth: 240 }}>{summarizeTileVisibility(tile, userLabelById)}</td>
                                        <td>
                                            <button type="button" onClick={() => setTilePreviewTile(tile)} className="admin-tile-thumb-btn" title="Click to preview">
                                                <img src={tile.url} alt={tile._id || tile.name} className="admin-tile-thumb-img" />
                                            </button>
                                        </td>
                                        <td>{tile.size?.width} × {tile.size?.height} {String(tile.size?.unit || 'mm').toUpperCase()}</td>
                                        <td>
                                            <div className="admin-actions">
                                                <button type="button" onClick={() => handleTileToggle(tile._id || tile.id, tile.isActive)} className="btn-icon">{tile.isActive ? 'Disable' : 'Enable'}</button>
                                                <button type="button" onClick={() => handleTileDelete(tile._id || tile.id)} className="btn-icon danger">Delete</button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {!tileAssets.length && <tr><td colSpan="7" className="admin-td-empty">No tile assets yet.</td></tr>}
                            </tbody>
                        </table>
                    </div>
                    {tileAssets.length > 0 && (() => {
                        const totalPages = Math.max(1, Math.ceil(tileAssets.length / tilePageSize));
                        const safePage = Math.min(tilePage, totalPages);
                        const startIdx = (safePage - 1) * tilePageSize + 1;
                        const endIdx = Math.min(safePage * tilePageSize, tileAssets.length);
                        return (
                            <div style={{
                                display: 'flex',
                                flexWrap: 'wrap',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                gap: '0.75rem',
                                marginTop: '0.75rem',
                                fontSize: '0.82rem',
                                color: isDark ? '#94a3b8' : '#64748b',
                            }}>
                                <div>
                                    Showing <strong>{startIdx}–{endIdx}</strong> of <strong>{tileAssets.length}</strong> tiles
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                    <select
                                        value={tilePageSize}
                                        onChange={(e) => {
                                            setTilePageSize(Number(e.target.value));
                                            setTilePage(1);
                                        }}
                                        style={{
                                            padding: '4px 8px',
                                            borderRadius: '6px',
                                            border: `1px solid ${isDark ? '#334155' : '#cbd5e1'}`,
                                            background: isDark ? '#0f172a' : '#fff',
                                            color: isDark ? '#f8fafc' : '#0f172a',
                                            fontSize: '0.8rem',
                                        }}
                                    >
                                        <option value={10}>10 / page</option>
                                        <option value={25}>25 / page</option>
                                        <option value={50}>50 / page</option>
                                    </select>
                                    <button
                                        type="button"
                                        className="btn-icon"
                                        disabled={safePage <= 1}
                                        onClick={() => setTilePage(safePage - 1)}
                                    >
                                        Prev
                                    </button>
                                    {Array.from({ length: totalPages }, (_, idx) => idx + 1)
                                        .filter((p) => p === 1 || p === totalPages || Math.abs(p - safePage) <= 1)
                                        .map((p, i, arr) => (
                                            <React.Fragment key={p}>
                                                {i > 0 && arr[i - 1] !== p - 1 && <span style={{ padding: '0 4px' }}>…</span>}
                                                <button
                                                    type="button"
                                                    className="btn-icon"
                                                    onClick={() => setTilePage(p)}
                                                    style={p === safePage ? {
                                                        background: '#0284c7',
                                                        color: '#fff',
                                                        borderColor: '#0284c7',
                                                        fontWeight: 700,
                                                    } : undefined}
                                                >
                                                    {p}
                                                </button>
                                            </React.Fragment>
                                        ))}
                                    <button
                                        type="button"
                                        className="btn-icon"
                                        disabled={safePage >= totalPages}
                                        onClick={() => setTilePage(safePage + 1)}
                                    >
                                        Next
                                    </button>
                                </div>
                            </div>
                        );
                    })()}
                </section>
            )}

            {activeModule === 'contact' && (
                <section className="admin-card">
                    <h2>Contact form submissions</h2>
                    <p className="admin-card__hint">View and reply to contact form entries. Use Reply to open your mail client with the sender&apos;s email and a subject line.</p>
                    <div className="admin-filter-row">
                        <input
                            type="text"
                            placeholder="Filter by name, email, or message…"
                            value={contactFilter}
                            onChange={(e) => setContactFilter(e.target.value)}
                            className="admin-filter-input"
                        />
                    </div>
                    {contactsLoading ? (
                        <div className="admin-loading"><Loader2 size={24} className="spin" /> Loading…</div>
                    ) : (
                        <div className="admin-table-wrap">
                            <table className="admin-table">
                                <thead>
                                    <tr>
                                        <th>Date</th>
                                        <th>Name</th>
                                        <th>Email</th>
                                        <th>Message</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredContacts.map((row) => (
                                        <tr key={row._id}>
                                            <td style={{ whiteSpace: 'nowrap' }}>{row.createdAt ? new Date(row.createdAt).toLocaleString() : '—'}</td>
                                            <td style={{ fontWeight: 600 }}>{[row.firstName, row.lastName].filter(Boolean).join(' ') || '—'}</td>
                                            <td>{row.email || '—'}</td>
                                            <td className="admin-msg-cell" title={row.message || ''}>{row.message || '—'}</td>
                                            <td>
                                                <button type="button" onClick={() => openReplyMail(row)} className="admin-btn-reply" title="Reply via email">
                                                    <Mail size={16} /> Reply
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                            {filteredContacts.length === 0 && <p className="admin-empty">{contactFilter.trim() ? 'No contacts match the filter.' : 'No contact submissions yet.'}</p>}
                        </div>
                    )}
                </section>
            )}

            {createModalOpen && (
                <div
                    className="admin-modal-overlay"
                    onClick={() => !createLoading && setCreateModalOpen(false)}
                >
                    <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
                        <h3>Create User</h3>

                        <form onSubmit={handleCreateUser}>
                            <div className="admin-form-group">
                                <label>Name</label>
                                <input
                                    type="text"
                                    value={createForm.name}
                                    onChange={(e) =>
                                        setCreateForm((f) => ({ ...f, name: e.target.value }))
                                    }
                                    placeholder="Full name"
                                    required
                                    autoFocus
                                />
                            </div>

                            <div className="admin-form-group">
                                <label>Email</label>
                                <input
                                    type="email"
                                    value={createForm.email}
                                    onChange={(e) =>
                                        setCreateForm((f) => ({ ...f, email: e.target.value }))
                                    }
                                    placeholder="email@example.com"
                                    required
                                />
                            </div>

                            <div className="admin-form-group">
                                <label>Password</label>
                                <input
                                    type="password"
                                    value={createForm.password}
                                    onChange={(e) =>
                                        setCreateForm((f) => ({ ...f, password: e.target.value }))
                                    }
                                    placeholder="••••••••"
                                    required
                                    minLength={6}
                                />
                            </div>

                            <div className="admin-form-group">
                                <label>Role</label>
                                <select
                                    value={createForm.role}
                                    onChange={(e) =>
                                        setCreateForm((f) => ({ ...f, role: e.target.value }))
                                    }
                                >
                                    <option value="user">User</option>
                                    {isSuperAdmin && <option value="admin">Admin</option>}
                                </select>
                            </div>

                            {/* CAPTCHA */}
                            <Captcha
                                key={captchaVersion}
                                captchaId={captchaId}
                                setCaptchaId={setCaptchaId}
                                captchaAnswer={captchaAnswer}
                                setCaptchaAnswer={setCaptchaAnswer}
                            />

                            {createError && (
                                <p className="admin-error">{createError}</p>
                            )}

                            <div className="admin-modal-actions">
                                <button
                                    type="button"
                                    onClick={() => setCreateModalOpen(false)}
                                    disabled={createLoading}
                                >
                                    Cancel
                                </button>

                                <button type="submit" disabled={createLoading}>
                                    {createLoading ? (
                                        <Loader2 size={18} className="spin" />
                                    ) : (
                                        "Create"
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {editModalOpen && (
                <div className="admin-modal-overlay" onClick={() => !editLoading && setEditModalOpen(false)}>
                    <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
                        <h3>Edit User</h3>
                        <form onSubmit={handleEditUser}>
                            <div className="admin-form-group">
                                <label>Name</label>
                                <input
                                    type="text"
                                    value={editForm.name}
                                    onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                                    placeholder="Full name"
                                    required
                                    autoFocus
                                />
                            </div>
                            <div className="admin-form-group">
                                <label>Email</label>
                                <input
                                    type="email"
                                    value={editForm.email}
                                    onChange={(e) => setEditForm((f) => ({ ...f, email: e.target.value }))}
                                    placeholder="email@example.com"
                                    required
                                />
                            </div>
                            <div className="admin-form-group">
                                <label>Password</label>
                                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                                    <input
                                        type={editPasswordVisible ? 'text' : 'password'}
                                        value={editForm.password}
                                        onChange={(e) => setEditForm((f) => ({ ...f, password: e.target.value }))}
                                        placeholder="Password"
                                        minLength={6}
                                        style={{ flex: 1 }}
                                    />
                                    <button
                                        type="button"
                                        className="btn-icon"
                                        title={editPasswordVisible ? 'Hide password' : 'Show password'}
                                        onClick={() => setEditPasswordVisible((v) => !v)}
                                        disabled={editLoading}
                                    >
                                        {editPasswordVisible ? <EyeOff size={16} /> : <Eye size={16} />}
                                    </button>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}>
                                    <button
                                        type="button"
                                        className="btn-icon"
                                        onClick={handleResetPassword}
                                        disabled={resetPasswordLoading || editLoading}
                                        title="Generate temporary password"
                                        style={{ border: '1px solid #e2e8f0', background: '#fff', color: '#0f172a', padding: '0.45rem 0.8rem' }}
                                    >
                                        {resetPasswordLoading ? 'Resetting…' : 'Reset Password'}
                                    </button>
                                </div>
                            </div>
                            <div className="admin-form-group">
                                <label>Role</label>
                                <select
                                    value={editForm.role}
                                    onChange={(e) => setEditForm((f) => ({ ...f, role: e.target.value }))}
                                >
                                    <option value="user">User</option>
                                    <option value="admin">Admin</option>
                                </select>
                            </div>
                            {editError && <p className="admin-error">{editError}</p>}
                            <div className="admin-modal-actions">
                                <button type="button" onClick={() => setEditModalOpen(false)} disabled={editLoading}>
                                    Cancel
                                </button>
                                <button type="submit" disabled={editLoading}>
                                    {editLoading ? <Loader2 size={18} className="spin" /> : 'Save'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {tileCropModalOpen && selectedTileFile && (
                <div className="admin-preview-overlay" onClick={() => setTileCropModalOpen(false)} role="dialog" aria-modal="true" aria-label="Auto crop tile image">
                    <div className="admin-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '820px', width: '95%', maxHeight: '90vh', overflowY: 'auto' }}>
                        <TileImageCropper
                            initialFile={selectedTileFile}
                            onApply={(croppedFile) => {
                                if (selectedTilePreviewUrl) URL.revokeObjectURL(selectedTilePreviewUrl);
                                setSelectedTileFile(croppedFile);
                                setSelectedTilePreviewUrl(URL.createObjectURL(croppedFile));
                                setTileCropModalOpen(false);
                                toastSuccess('Tile image cropped');
                            }}
                            onCancel={() => setTileCropModalOpen(false)}
                        />
                    </div>
                </div>
            )}

            {tilePreviewTile && (
                <div className="admin-preview-overlay" onClick={() => setTilePreviewTile(null)} role="dialog" aria-modal="true" aria-label="Tile image preview">
                    <div className="admin-preview-modal" onClick={(e) => e.stopPropagation()}>
                        <img src={tilePreviewTile.url} alt={tilePreviewTile.name} />
                        <div className="admin-preview-name">{tilePreviewTile.name}</div>
                        {tilePreviewTile.size && (
                            <div style={{ fontSize: '0.875rem', color: '#64748b' }}>
                                {tilePreviewTile.size.width} × {tilePreviewTile.size.height} {String(tilePreviewTile.size.unit || 'mm').toUpperCase()}
                            </div>
                        )}
                        <button type="button" className="admin-preview-close" onClick={() => setTilePreviewTile(null)}>Close</button>
                    </div>
                </div>
            )}

            <CreateOrganizationModal
                isOpen={createOrgModalOpen}
                onClose={() => setCreateOrgModalOpen(false)}
                onSuccess={() => {
                    loadAllOrganizations();
                }}
                isDark={isDark}
            />

            <EditOrganizationModal
                isOpen={editOrgModalOpen}
                organization={editOrgTarget}
                onClose={() => {
                    setEditOrgModalOpen(false);
                    setEditOrgTarget(null);
                }}
                onSuccess={() => {
                    loadAllOrganizations();
                    if (selectedOrgId && (editOrgTarget?._id === selectedOrgId || editOrgTarget?.id === selectedOrgId)) {
                        loadOrganizationDetails(selectedOrgId);
                    }
                }}
                isDark={isDark}
            />

            <RenewSubscriptionModal
                isOpen={renewModalOpen}
                organization={renewOrgTarget}
                subscription={renewSubTarget}
                onClose={() => {
                    setRenewModalOpen(false);
                    setRenewOrgTarget(null);
                    setRenewSubTarget(null);
                }}
                onSuccess={() => {
                    loadAllOrganizations();
                    const targetId = renewOrgTarget?._id || renewOrgTarget?.id || selectedOrgId;
                    if (targetId) {
                        loadOrganizationDetails(targetId);
                    }
                }}
                isDark={isDark}
            />

            <style>{`
                .admin-view {
                    padding: 1.5rem 2rem;
                    max-width: 100%;
                    width: 100%;
                    min-height: 100%;
                    box-sizing: border-box;
                }
                .admin-view__header { margin-bottom: 1.5rem; }
                .admin-view__header h1 { font-size: 1.75rem; margin: 0 0 0.25rem 0; color: #0f172a; }
                .admin-view__header p { margin: 0; color: #64748b; font-size: 0.9rem; }
                .admin-view__tabs {
                    display: inline-flex;
                    align-items: center;
                    gap: 6px;
                    padding: 6px;
                    background: #f1f5f9;
                    border: 1px solid #e2e8f0;
                    border-radius: 14px;
                    margin-bottom: 1.75rem;
                    max-width: 100%;
                    overflow-x: auto;
                    -webkit-overflow-scrolling: touch;
                    box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.03);
                }
                .admin-view__tabs button {
                    display: inline-flex;
                    align-items: center;
                    gap: 8px;
                    padding: 9px 18px;
                    border-radius: 10px;
                    border: 1px solid transparent;
                    background: transparent;
                    color: #64748b;
                    font-size: 0.88rem;
                    font-weight: 600;
                    font-family: inherit;
                    cursor: pointer;
                    white-space: nowrap;
                    transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
                    position: relative;
                    user-select: none;
                }
                .admin-view__tabs button .admin-tab-icon {
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    transition: transform 0.2s ease, color 0.2s ease;
                }
                .admin-view__tabs button:hover:not(.active) {
                    background: rgba(255, 255, 255, 0.85);
                    color: #0f172a;
                    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.04);
                }
                .admin-view__tabs button:hover:not(.active) .admin-tab-icon {
                    transform: translateY(-1px);
                    color: #0f172a;
                }
                .admin-view__tabs button.active {
                    background: #0f172a;
                    color: #ffffff;
                    border-color: #0f172a;
                    box-shadow: 0 4px 12px rgba(15, 23, 42, 0.2), 0 1px 2px rgba(15, 23, 42, 0.08);
                }
                .admin-view__tabs button.active .admin-tab-icon {
                    color: #38bdf8;
                }
                .admin-view__tabs button:active {
                    transform: scale(0.97);
                }
                .admin-tab-badge {
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    font-size: 0.72rem;
                    font-weight: 700;
                    padding: 1px 7px;
                    border-radius: 9999px;
                    background: rgba(0, 0, 0, 0.07);
                    color: #475569;
                    line-height: 1.4;
                    transition: all 0.2s ease;
                }
                .admin-view__tabs button.active .admin-tab-badge {
                    background: rgba(255, 255, 255, 0.2);
                    color: #ffffff;
                }
                .admin-card { background: #fff; border-radius: 1rem; border: 1px solid #e2e8f0; padding: 1.5rem; box-shadow: 0 1px 3px rgba(0,0,0,0.06); }
                .admin-card h2 { margin: 0 0 0.5rem 0; font-size: 1.25rem; color: #0f172a; }
                .admin-card__hint { margin: 0 0 1rem 0; font-size: 0.875rem; color: #64748b; }
                .admin-loading { display: flex; align-items: center; gap: 0.5rem; color: #64748b; padding: 1rem 0; }
                .spin { animation: spin 0.8s linear infinite; }
                @keyframes spin { to { transform: rotate(360deg); } }
                .admin-storage-btns { display: flex; gap: 0.75rem; flex-wrap: wrap; }
                .admin-storage-btns button { display: flex; align-items: center; gap: 0.5rem; padding: 0.75rem 1.25rem; border-radius: 0.5rem; border: 2px solid #e2e8f0; background: #f8fafc; color: #64748b; font-weight: 600; cursor: pointer; transition: all 0.2s; }
                .admin-storage-btns button:hover:not(:disabled) { border-color: #000F45; background: #eef2ff; color: #000F45; }
                .admin-storage-btns button.active { border-color: #000F45; background: #eef2ff; color: #000F45; }
                .admin-storage-btns button:disabled { opacity: 0.7; cursor: not-allowed; }
                .admin-error { margin: 0.5rem 0 0; color: #dc2626 ; font-size: 0.875rem; }
                .admin-success { margin: 0.5rem 0 0; color: #16a34a; font-size: 0.875rem; }
                .admin-table-wrap { overflow-x: auto; }
                .admin-table { width: 100%; border-collapse: collapse; }
                .admin-table th, .admin-table td { padding: 0.75rem 1rem; text-align: left; border-bottom: 1px solid #e2e8f0; }
                .admin-table th { background: #f8fafc; color: #475569; font-size: 0.75rem; text-transform: uppercase; font-weight: 700; }
                .admin-table td { color: #0f172a; font-size: 0.9rem; }
                .role-badge { display: inline-block; padding: 0.2rem 0.5rem; border-radius: 0.25rem; font-size: 0.75rem; font-weight: 600; }
                .role-admin { background: #dbeafe; color: #1d4ed8; }
                .role-user { background: #f3e8ff; color: #6b21a8; }
                .status-badge { display: inline-block; padding: 0.2rem 0.5rem; border-radius: 0.25rem; font-size: 0.75rem; font-weight: 600; }
                .status-badge.active { background: #dcfce7; color: #16a34a; }
                .status-badge.inactive { background: #fee2e2; color: #dc2626 ; }
                .admin-actions { display: flex; gap: 0.5rem; }
                .btn-icon { padding: 0.4rem; border: 1px solid #e2e8f0; background: #fff; border-radius: 0.375rem; color: #64748b; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; transition: all 0.2s; }
                .btn-icon:hover:not(:disabled) { background: #f1f5f9; color: #0f172a; }
                .btn-icon.danger:hover:not(:disabled) { background: #fef2f2; color: #dc2626 ; border-color: #fecaca; }
                .btn-icon:disabled { opacity: 0.6; cursor: not-allowed; }
                .admin-empty { padding: 2rem; text-align: center; color: #64748b; font-size: 0.9rem; margin: 0; }
                .admin-card__row { display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; flex-wrap: wrap; margin-bottom: 0.5rem; }
                .admin-btn-create { display: flex; align-items: center; gap: 0.5rem; padding: 0.6rem 1rem; background: #000F45; color: #fff; border: none; border-radius: 0.5rem; font-weight: 600; font-size: 0.9rem; cursor: pointer; transition: all 0.2s; }
                .admin-btn-create:hover { background: #001a6e; }
                .admin-modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.4); display: flex; align-items: center; justify-content: center; z-index: 1000; padding: 1rem; }
                .admin-modal { background: #fff; border-radius: 1rem; padding: 1.5rem; min-width: 340px; max-width: 100%; box-shadow: 0 20px 50px rgba(0,0,0,0.2); }
                .admin-modal h3 { margin: 0 0 1rem 0; font-size: 1.25rem; color: #0f172a; }
                .admin-form-group { margin-bottom: 1rem; }
                .admin-form-group label { display: block; font-size: 0.875rem; font-weight: 600; color: #374151; margin-bottom: 0.375rem; }
                .admin-form-group input, .admin-form-group select { width: 100%; padding: 0.6rem 0.75rem; border: 1px solid #e2e8f0; border-radius: 0.5rem; font-size: 0.9rem; }
                .admin-form-group input:focus, .admin-form-group select:focus { outline: none; border-color: #000F45; }
                .admin-modal-actions { display: flex; gap: 0.75rem; justify-content: flex-end; margin-top: 1.25rem; }
                .admin-modal-actions button { padding: 0.6rem 1.25rem; border-radius: 0.5rem; font-weight: 600; cursor: pointer; transition: all 0.2s; }
                .admin-modal-actions button[type="button"] { background: #f1f5f9; border: 1px solid #e2e8f0; color: #64748b; }
                .admin-modal-actions button[type="button"]:hover:not(:disabled) { background: #e2e8f0; color: #0f172a; }
                .admin-modal-actions button[type="submit"] { background: #000F45; color: #fff; border: none; display: inline-flex; align-items: center; gap: 0.5rem; }
                .admin-modal-actions button[type="submit"]:hover:not(:disabled) { background: #001a6e; }
                .admin-modal-actions button:disabled { opacity: 0.7; cursor: not-allowed; }
                .admin-assets-row { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; margin-bottom: 1rem; }
                .admin-select { padding: 0.6rem 0.75rem; border: 1px solid #e2e8f0; border-radius: 0.5rem; font-size: 0.9rem; }
                .admin-btn-upload { padding: 0.6rem 1rem; background: #f1f5f9; border: 1px solid #e2e8f0; border-radius: 0.5rem; font-weight: 600; font-size: 0.9rem; cursor: pointer; display: inline-flex; align-items: center; }
                .admin-btn-upload.primary { background: #000F45; color: #fff; border-color: #000F45; }
                .admin-btn-upload.primary:hover { background: #001a6e; }
                .admin-loading-text { font-size: 0.85rem; color: #64748b; }
                .admin-rooms-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 0.75rem; margin-bottom: 1.25rem; }
                .admin-room-card { border: 1px solid #e2e8f0; border-radius: 0.5rem; overflow: hidden; background: #f8fafc; }
                .admin-room-card img { width: 100%; height: 90px; object-fit: cover; }
                .admin-room-card-body { padding: 0.5rem; }
                .admin-room-filename { font-size: 0.75rem; color: #334155; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: block; }
                .admin-btn-small { margin-top: 0.4rem; border: 1px solid #fecaca; color: #dc2626 ; background: #fef2f2; border-radius: 0.25rem; padding: 0.2rem 0.5rem; font-size: 0.75rem; cursor: pointer; }
                .admin-empty-inline { font-size: 0.85rem; color: #94a3b8; grid-column: 1 / -1; }
                .admin-card-h3 { margin: 1rem 0 0.75rem; font-size: 1rem; color: #0f172a; }
                .admin-tile-form { display: flex; gap: 0.5rem; flex-wrap: wrap; margin-bottom: 0.75rem; align-items: center; }
                .admin-input { padding: 0.6rem; border: 1px solid #e2e8f0; border-radius: 0.5rem; font-size: 0.9rem; }
                .admin-input.num { width: 80px; }
                .admin-td-empty { padding: 0.75rem; color: #94a3b8; }
                .admin-filter-row { margin-bottom: 1rem; }
                .admin-filter-input { width: 100%; max-width: 400px; padding: 0.6rem 0.75rem; border: 1px solid #e2e8f0; border-radius: 0.5rem; font-size: 0.9rem; }
                .admin-filter-input:focus { outline: none; border-color: #000F45; }
                .admin-msg-cell { max-width: 500px; white-space: pre-wrap; word-break: break-word; line-height: 1.5; font-size: 0.875rem; color: #334155; }
                .admin-btn-reply { display: inline-flex; align-items: center; gap: 0.4rem; padding: 0.4rem 0.75rem; background: #000F45; color: #fff; border: none; border-radius: 0.375rem; font-size: 0.85rem; font-weight: 600; cursor: pointer; }
                .admin-btn-reply:hover { background: #001a6e; }
                .admin-tile-preview { display: flex; align-items: center; gap: 0.75rem; margin-bottom: 1rem; padding: 0.75rem; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 0.5rem; }
                .admin-tile-preview-label { font-size: 0.8rem; font-weight: 600; color: #64748b; }
                .admin-tile-preview-img { width: 80px; height: 80px; object-fit: cover; border-radius: 0.375rem; border: 1px solid #e2e8f0; }
                .admin-tile-thumb-btn { padding: 0; border: none; background: none; cursor: pointer; border-radius: 0.375rem; overflow: hidden; display: inline-block; }
                .admin-tile-thumb-btn .admin-tile-thumb-img { width: 40px; height: 40px; object-fit: cover; display: block; }
                .admin-tile-thumb-btn:hover { opacity: 0.9; outline: 2px solid #000F45; outline-offset: 2px; }
                .admin-preview-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; z-index: 1001; padding: 1.5rem; }
                .admin-preview-modal { background: #fff; border-radius: 1rem; padding: 1.25rem; max-width: 90vw; max-height: 90vh; box-shadow: 0 25px 60px rgba(0,0,0,0.2); display: flex; flex-direction: column; align-items: center; gap: 0.75rem; }
                .admin-preview-modal img { max-width: 100%; max-height: 70vh; width: auto; height: auto; object-fit: contain; border-radius: 0.5rem; }
                .admin-preview-modal .admin-preview-name { font-size: 1rem; font-weight: 700; color: #0f172a; }
                .admin-preview-modal .admin-preview-close { padding: 0.5rem 1rem; background: #f1f5f9; border: 1px solid #e2e8f0; border-radius: 0.5rem; font-weight: 600; cursor: pointer; color: #475569; }
                .admin-preview-modal .admin-preview-close:hover { background: #e2e8f0; color: #0f172a; }

                /* Dark mode component styles */
                [data-theme='dark'] .admin-view__tabs, .dark .admin-view__tabs {
                    background: #0f172a !important;
                    border-color: #1e293b !important;
                    box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.4) !important;
                }
                [data-theme='dark'] .admin-view__tabs button, .dark .admin-view__tabs button {
                    color: #94a3b8 !important;
                    background: transparent !important;
                    border-color: transparent !important;
                }
                [data-theme='dark'] .admin-view__tabs button:hover:not(.active), .dark .admin-view__tabs button:hover:not(.active) {
                    background: rgba(255, 255, 255, 0.08) !important;
                    color: #f8fafc !important;
                }
                [data-theme='dark'] .admin-view__tabs button:hover:not(.active) .admin-tab-icon, .dark .admin-view__tabs button:hover:not(.active) .admin-tab-icon {
                    color: #f8fafc !important;
                }
                [data-theme='dark'] .admin-view__tabs button.active, .dark .admin-view__tabs button.active {
                    background: #1e293b !important;
                    color: #ffffff !important;
                    border-color: #334155 !important;
                    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.1) !important;
                }
                [data-theme='dark'] .admin-view__tabs button.active .admin-tab-icon, .dark .admin-view__tabs button.active .admin-tab-icon {
                    color: #38bdf8 !important;
                }
                [data-theme='dark'] .admin-tab-badge, .dark .admin-tab-badge {
                    background: rgba(255, 255, 255, 0.1) !important;
                    color: #94a3b8 !important;
                }
                [data-theme='dark'] .admin-view__tabs button.active .admin-tab-badge, .dark .admin-view__tabs button.active .admin-tab-badge {
                    background: rgba(56, 189, 248, 0.2) !important;
                    color: #38bdf8 !important;
                }
                [data-theme='dark'] .admin-view__header h1, .dark .admin-view__header h1 { color: #f8fafc !important; }
                [data-theme='dark'] .admin-view__header p, .dark .admin-view__header p { color: #94a3b8 !important; }
                [data-theme='dark'] .admin-card, .dark .admin-card { background: #111827 !important; border-color: #1e293b !important; color: #f8fafc !important; }
                [data-theme='dark'] .admin-card h2, [data-theme='dark'] .admin-card-h3, .dark .admin-card h2, .dark .admin-card-h3 { color: #f8fafc !important; }
                [data-theme='dark'] .admin-card__hint, .dark .admin-card__hint { color: #94a3b8 !important; }
                [data-theme='dark'] .admin-btn-upload, .dark .admin-btn-upload { background: #1e293b !important; border-color: #334155 !important; color: #f8fafc !important; }
                [data-theme='dark'] .admin-btn-upload:hover, .dark .admin-btn-upload:hover { background: #334155 !important; color: #ffffff !important; }
                [data-theme='dark'] .admin-btn-upload.primary, .dark .admin-btn-upload.primary { background: #000F45 !important; border-color: #000F45 !important; color: #ffffff !important; }
                [data-theme='dark'] .admin-select, [data-theme='dark'] .admin-input, [data-theme='dark'] .admin-filter-input, .dark .admin-select, .dark .admin-input, .dark .admin-filter-input { background: #1e293b !important; border-color: #334155 !important; color: #f8fafc !important; }
                [data-theme='dark'] .admin-role-box, .dark .admin-role-box { background: #0f172a !important; border-color: #1e293b !important; color: #f8fafc !important; }
                [data-theme='dark'] .admin-role-box label, .dark .admin-role-box label { color: #f8fafc !important; }
                [data-theme='dark'] .admin-tile-visibility, .dark .admin-tile-visibility { background: #0f172a !important; border-color: #1e293b !important; color: #f8fafc !important; }
                [data-theme='dark'] .admin-tile-visibility label, .dark .admin-tile-visibility label { color: #f8fafc !important; }
                [data-theme='dark'] .admin-room-card, .dark .admin-room-card { background: #1e293b !important; border-color: #334155 !important; }
                [data-theme='dark'] .admin-room-filename, .dark .admin-room-filename { color: #f8fafc !important; }
                [data-theme='dark'] .admin-msg-cell, .dark .admin-msg-cell { color: #cbd5e1 !important; }
                [data-theme='dark'] .admin-table th, .dark .admin-table th { background: #1e293b !important; color: #94a3b8 !important; border-bottom: 1px solid #334155 !important; }
                [data-theme='dark'] .admin-table td, .dark .admin-table td { color: #f8fafc !important; border-bottom: 1px solid #1e293b !important; }
                [data-theme='dark'] .btn-icon, .dark .btn-icon { background: #1e293b !important; border-color: #334155 !important; color: #cbd5e1 !important; }
                [data-theme='dark'] .btn-icon:hover:not(:disabled), .dark .btn-icon:hover:not(:disabled) { background: #334155 !important; color: #ffffff !important; }
                [data-theme='dark'] .admin-preview-modal, .dark .admin-preview-modal { background: #111827 !important; border: 1px solid #1e293b !important; color: #f8fafc !important; }
                [data-theme='dark'] .admin-preview-modal .admin-preview-name, .dark .admin-preview-modal .admin-preview-name { color: #f8fafc !important; }
                [data-theme='dark'] .admin-preview-modal .admin-preview-close, .dark .admin-preview-modal .admin-preview-close { background: #1e293b !important; border-color: #334155 !important; color: #f8fafc !important; }
            `}</style>
        </div>
    );
}
