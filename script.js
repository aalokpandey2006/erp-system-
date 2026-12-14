// ===========================
// FIREBASE CONFIGURATION & OFFLINE TESTING MODE
// ===========================
// Set FIREBASE_CONNECTED = true to connect to live Firebase Firestore
const FIREBASE_CONNECTED = true;
const OFFLINE_DB_STORAGE_KEY = 'worksync_offline_db_v1';

const firebaseConfig = {
    apiKey: "AIzaSyAwq2CmeWz3dyQhsKQ6dmDldqOKWaRUBQ0",
    authDomain: "inventoryapp-395f6.firebaseapp.com",
    projectId: "inventoryapp-395f6",
    storageBucket: "inventoryapp-395f6.firebasestorage.app",
    messagingSenderId: "699684934125",
    appId: "1:699684934125:web:88c1463979739fd57f17e4",
    measurementId: "G-PSC8MSEHFL"
};

let db = null;

function isUsingLiveFirestore() {
    return FIREBASE_CONNECTED && typeof firebase !== 'undefined' && typeof firebase.firestore === 'function';
}

function fsIncrement(n) {
    if (isUsingLiveFirestore() || (typeof firebase !== 'undefined' && firebase.firestore && firebase.firestore.__isVerifyHarnessMock)) {
        return firebase.firestore.FieldValue.increment(n);
    }
    return { __fsOp: 'increment', value: Number(n) || 0 };
}

function fsServerTimestamp() {
    if (isUsingLiveFirestore() || (typeof firebase !== 'undefined' && firebase.firestore && firebase.firestore.__isVerifyHarnessMock)) {
        return firebase.firestore.FieldValue.serverTimestamp();
    }
    return { __fsOp: 'serverTimestamp' };
}

function fsTimestampFromDate(pickedDate) {
    if (isUsingLiveFirestore() || (typeof firebase !== 'undefined' && firebase.firestore && firebase.firestore.__isVerifyHarnessMock)) {
        return firebase.firestore.Timestamp.fromDate(pickedDate);
    }
    const ms = pickedDate instanceof Date ? pickedDate.getTime() : Date.now();
    return { __fsType: 'timestamp', ms };
}

// ===========================
// CONSTANTS
// ===========================
const WAREHOUSE_CATEGORIES = [
    { id: 'floor_cleaner',          name: 'Floor Cleaner',              icon: '' },
    { id: 'bathroom_cleaner',       name: 'Bathroom Cleaner',           icon: '' },
    { id: 'dishwasher',             name: 'Dishwasher',                 icon: '' },
    { id: 'phenyl',                 name: 'Phenyl',                     icon: '' },
    { id: 'glass_cleaner',          name: 'Glass Cleaner',              icon: '' },
    { id: 'handwash',               name: 'Handwash',                   icon: '' },
];

const DEFAULT_WAREHOUSE_DOC = {
    rawMaterialsOrdered:     0,
    rawMaterialsInInventory: 0,
    productionRatePerDay:    0,
    estimatedClearanceDate:  null,
    stockRemaining:  0,
    minimumStock:    10,
    outForDelivery:  0,
    lastBatchDate:   null,
    lastUpdated:     null,
    lastUpdatedBy:   '',
};

/**
 * LocalStorage-backed Firestore adapter so UI, auth, Task Tracker, Wages,
 * and Member Payments run cleanly offline with zero live Firebase network calls.
 */
function createOfflineFirestoreSandbox(storageKey = OFFLINE_DB_STORAGE_KEY) {
    const colListeners = {};
    const dayLabels = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

    function buildSeedStore(existingUsers = null) {
        const now = new Date();
        const yyyy = now.getFullYear();
        const mm = now.getMonth();
        const dd = now.getDate();
        const pad2 = n => String(n).padStart(2, '0');
        const todayIso = `${yyyy}-${pad2(mm + 1)}-${pad2(dd)}`;
        const todayLabel = `${dayLabels[now.getDay()]} ${dd}`;
        const nowMs = now.getTime();

        const users = existingUsers && Object.keys(existingUsers).length > 0
            ? existingUsers
            : {
                aalok: { username: 'aalok', password: 'password123', role: 'super_admin', receivesNotifications: true, createdAt: { __fsType: 'timestamp', ms: nowMs } },
                admin: { username: 'admin', password: 'password123', role: 'admin', receivesNotifications: true, createdAt: { __fsType: 'timestamp', ms: nowMs - 60000 } },
                worker: { username: 'worker', password: 'password123', role: 'user', receivesNotifications: true, createdAt: { __fsType: 'timestamp', ms: nowMs - 120000 } }
            };

        const warehouse = {};
        WAREHOUSE_CATEGORIES.forEach(cat => {
            warehouse[cat.id] = {
                ...DEFAULT_WAREHOUSE_DOC,
                stockRemaining: 45,
                rawMaterialsInInventory: 25,
                productionRatePerDay: 20,
                outForDelivery: cat.id === 'dishwasher' ? 5 : 0
            };
        });

        return {
            nextId: 100,
            seededApp: true,
            collections: {
                users,
                warehouse,
                inventory: {
                    inv_sample_1: {
                        category: 'Dishwasher',
                        productName: 'Dishwasher 5L Can',
                        quantity: 5,
                        clientName: 'Sample Client',
                        phone: '9800000001',
                        address: 'Local Sandbox Address',
                        assignedDelivery: 'Diya Shah',
                        priority: 'Normal',
                        status: 'Pending',
                        addedBy: 'aalok',
                        order: 1,
                        createdAt: nowMs - 50000
                    }
                },
                settings: {
                    notifications: { adminEmail: 'admin@worksync.local', enabled: true },
                    design: { content: '# WorkSync Design Notes (Offline Test Mode)\n' }
                },
                tracker_members: {
                    'EMP-001': { name: 'Aarav Shah', role: 'Production', createdAt: nowMs - 500000 },
                    'EMP-002': { name: 'Diya Shah', role: 'Delivery', createdAt: nowMs - 400000 },
                    'EMP-003': { name: 'Ishaan Shah', role: 'Production', createdAt: nowMs - 300000 },
                    'EMP-004': { name: 'Meera Shah', role: 'Packaging', createdAt: nowMs - 200000 },
                    'EMP-005': { name: 'Kabir Shah', role: 'Driver', createdAt: nowMs - 100000 }
                },
                tracker_tasks: {
                    task_aarav_1: {
                        memberId: 'EMP-001', memberName: 'Aarav Shah', name: 'Batch Production Shift',
                        status: 'Completed', wageCategory: 'production', hours: 16, hasVehicle: false,
                        commissionAmount: 0, calculatedCost: 5000, paymentStatus: 'pending',
                        dateStr: todayLabel, dayNum: dd, month: mm, year: yyyy, isoDate: todayIso,
                        createdAt: nowMs - 90000, updatedAt: nowMs - 90000
                    },
                    task_diya_1: {
                        memberId: 'EMP-002', memberName: 'Diya Shah', name: 'Local Route Delivery',
                        status: 'Completed', wageCategory: 'delivery', hasVehicle: false, hours: 5,
                        commissionAmount: 0, calculatedCost: 750, paymentStatus: 'pending',
                        dateStr: todayLabel, dayNum: dd, month: mm, year: yyyy, isoDate: todayIso,
                        createdAt: nowMs - 80000, updatedAt: nowMs - 80000
                    },
                    task_ishaan_1: {
                        memberId: 'EMP-003', memberName: 'Ishaan Shah', name: 'Bottle Filling Shift',
                        status: 'Completed', wageCategory: 'production', hours: 8, hasVehicle: false,
                        commissionAmount: 0, calculatedCost: 2400, paymentStatus: 'pending',
                        dateStr: todayLabel, dayNum: dd, month: mm, year: yyyy, isoDate: todayIso,
                        createdAt: nowMs - 70000, updatedAt: nowMs - 70000
                    }
                },
                member_payment_totals: {
                    'EMP-001': { memberId: 'EMP-001', wagesPaise: 0, expensesPaise: 12000, loansPaise: 100000 }
                },
                member_transactions: {}
            }
        };
    }

    function readStore() {
        let parsed = null;
        try {
            const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(storageKey) : null;
            if (raw) parsed = JSON.parse(raw);
        } catch (e) {
            parsed = null;
        }
        if (!parsed || !parsed.collections || !parsed.seededApp) {
            const existingUsers = parsed && parsed.collections && parsed.collections.users ? parsed.collections.users : null;
            const seeded = buildSeedStore(existingUsers);
            writeStore(seeded);
            return seeded;
        }
        return parsed;
    }

    function writeStore(store) {
        try {
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem(storageKey, JSON.stringify(store));
            }
        } catch (e) {
            console.warn('Offline sandbox persistence error:', e);
        }
    }

    function hydrateValue(val) {
        if (val && typeof val === 'object') {
            if (val.__fsType === 'timestamp') {
                const ms = Number(val.ms) || Date.now();
                return { toDate: () => new Date(ms), toMillis: () => ms, valueOf: () => ms };
            }
            if (Array.isArray(val)) return val.map(hydrateValue);
            const out = {};
            Object.keys(val).forEach(k => { out[k] = hydrateValue(val[k]); });
            return out;
        }
        return val;
    }

    function applyFieldOps(existingObj, patchObj) {
        const next = existingObj ? JSON.parse(JSON.stringify(existingObj)) : {};
        Object.keys(patchObj || {}).forEach(k => {
            const v = patchObj[k];
            if (v && typeof v === 'object' && v.__fsOp === 'increment') {
                next[k] = (Number(next[k]) || 0) + (Number(v.value) || 0);
            } else if (v && typeof v === 'object' && v.__fsOp === 'serverTimestamp') {
                next[k] = { __fsType: 'timestamp', ms: Date.now() };
            } else if (v && typeof v === 'object' && typeof v.toDate === 'function' && v.__fsType === undefined) {
                next[k] = { __fsType: 'timestamp', ms: v.toDate().getTime() };
            } else if (v !== undefined) {
                next[k] = JSON.parse(JSON.stringify(v));
            }
        });
        return next;
    }

    function sortComparatorVal(v) {
        if (v === undefined || v === null) return '';
        if (typeof v === 'object' && v.__fsType === 'timestamp') return Number(v.ms) || 0;
        if (typeof v === 'object' && typeof v.toMillis === 'function') return v.toMillis();
        return v;
    }

    function buildQuerySnapshot(colName, filters, orderByCfg, limitCount, store) {
        const col = store.collections[colName] || {};
        let entries = Object.entries(col);
        filters.forEach(({ field, op, val }) => {
            entries = entries.filter(([, data]) => (op === '==' ? data && data[field] === val : true));
        });
        if (orderByCfg && orderByCfg.field) {
            const dir = orderByCfg.dir === 'desc' ? -1 : 1;
            entries.sort(([, a], [, b]) => {
                const av = sortComparatorVal(a ? a[orderByCfg.field] : null);
                const bv = sortComparatorVal(b ? b[orderByCfg.field] : null);
                if (av < bv) return -1 * dir;
                if (av > bv) return 1 * dir;
                return 0;
            });
        }
        if (typeof limitCount === 'number') {
            entries = entries.slice(0, limitCount);
        }
        const docs = entries.map(([id, rawData]) => ({
            id,
            exists: true,
            ref: makeDocRef(colName, id),
            data: () => hydrateValue(rawData)
        }));
        return {
            empty: docs.length === 0,
            size: docs.length,
            docs,
            forEach: (fn) => docs.forEach(fn)
        };
    }

    function emitCollection(colName) {
        const subs = colListeners[colName] || [];
        if (subs.length === 0) return;
        const store = readStore();
        subs.forEach(sub => {
            try {
                sub.cb(buildQuerySnapshot(colName, sub.filters, sub.orderByCfg, sub.limitCount, store));
            } catch (e) {
                if (typeof sub.errCb === 'function') sub.errCb(e);
            }
        });
    }

    function makeDocRef(colName, docId) {
        const resolvedId = docId || (() => {
            const store = readStore();
            store.nextId = (store.nextId || 100) + 1;
            writeStore(store);
            return `local_${colName}_${store.nextId}`;
        })();
        const ref = {
            __col: colName,
            id: resolvedId,
            get: async () => {
                const store = readStore();
                const col = store.collections[colName] || {};
                const raw = col[resolvedId];
                return raw
                    ? { exists: true, id: resolvedId, ref, data: () => hydrateValue(raw) }
                    : { exists: false, id: resolvedId, ref, data: () => undefined };
            },
            set: async (data, opts = {}) => {
                const store = readStore();
                if (!store.collections[colName]) store.collections[colName] = {};
                const prev = opts && opts.merge ? store.collections[colName][resolvedId] : null;
                store.collections[colName][resolvedId] = applyFieldOps(prev, data);
                writeStore(store);
                emitCollection(colName);
            },
            update: async (data) => {
                const store = readStore();
                if (!store.collections[colName] || !store.collections[colName][resolvedId]) {
                    throw new Error(`Offline document ${colName}/${resolvedId} not found.`);
                }
                store.collections[colName][resolvedId] = applyFieldOps(store.collections[colName][resolvedId], data);
                writeStore(store);
                emitCollection(colName);
            },
            delete: async () => {
                const store = readStore();
                if (store.collections[colName]) {
                    delete store.collections[colName][resolvedId];
                    writeStore(store);
                    emitCollection(colName);
                }
            }
        };
        return ref;
    }

    function makeQuery(colName, filters = [], orderByCfg = null, limitCount = null) {
        return {
            doc: (id) => makeDocRef(colName, id),
            add: async (data) => {
                const ref = makeDocRef(colName, null);
                await ref.set(data);
                return ref;
            },
            where: (field, op, val) => makeQuery(colName, [...filters, { field, op, val }], orderByCfg, limitCount),
            orderBy: (field, dir = 'asc') => makeQuery(colName, filters, { field, dir }, limitCount),
            limit: (n) => makeQuery(colName, filters, orderByCfg, n),
            get: async () => {
                const store = readStore();
                return buildQuerySnapshot(colName, filters, orderByCfg, limitCount, store);
            },
            onSnapshot: (cb, errCb) => {
                if (!colListeners[colName]) colListeners[colName] = [];
                const entry = { cb, errCb, filters, orderByCfg, limitCount };
                colListeners[colName].push(entry);
                Promise.resolve().then(() => {
                    const store = readStore();
                    cb(buildQuerySnapshot(colName, filters, orderByCfg, limitCount, store));
                }).catch(e => {
                    if (typeof errCb === 'function') errCb(e);
                });
                return () => {
                    colListeners[colName] = (colListeners[colName] || []).filter(item => item !== entry);
                };
            }
        };
    }

    function commitOperations(ops) {
        const store = readStore();
        const touchedCols = new Set();
        ops.forEach(({ op, ref, data, opts }) => {
            const colName = ref.__col;
            if (!store.collections[colName]) store.collections[colName] = {};
            if (op === 'set') {
                const prev = opts && opts.merge ? store.collections[colName][ref.id] : null;
                store.collections[colName][ref.id] = applyFieldOps(prev, data);
            } else if (op === 'update') {
                if (!store.collections[colName][ref.id]) {
                    throw new Error(`Offline document ${colName}/${ref.id} not found.`);
                }
                store.collections[colName][ref.id] = applyFieldOps(store.collections[colName][ref.id], data);
            } else if (op === 'delete') {
                delete store.collections[colName][ref.id];
            }
            touchedCols.add(colName);
        });
        writeStore(store);
        touchedCols.forEach(emitCollection);
    }

    return {
        isOfflineSandbox: true,
        collection: (colName) => makeQuery(colName),
        batch: () => {
            const ops = [];
            return {
                set: (ref, data, opts) => ops.push({ op: 'set', ref, data, opts }),
                update: (ref, data) => ops.push({ op: 'update', ref, data }),
                delete: (ref) => ops.push({ op: 'delete', ref }),
                commit: async () => commitOperations(ops)
            };
        },
        runTransaction: async (fn) => {
            const store = readStore();
            const staged = [];
            const tx = {
                get: async (ref) => {
                    const raw = (store.collections[ref.__col] || {})[ref.id];
                    return raw
                        ? { exists: true, id: ref.id, ref, data: () => hydrateValue(raw) }
                        : { exists: false, id: ref.id, ref, data: () => undefined };
                },
                set: (ref, data, opts) => staged.push({ op: 'set', ref, data, opts }),
                update: (ref, data) => staged.push({ op: 'update', ref, data }),
                delete: (ref) => staged.push({ op: 'delete', ref })
            };
            const result = await fn(tx);
            if (staged.length > 0) {
                commitOperations(staged);
            }
            return result;
        },
        resetSeedData: () => {
            const existing = (() => {
                try {
                    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(storageKey) : null;
                    return raw ? JSON.parse(raw)?.collections?.users : null;
                } catch (e) { return null; }
            })();
            const fresh = buildSeedStore(existing);
            writeStore(fresh);
            Object.keys(colListeners).forEach(emitCollection);
        }
    };
}

const isVerifyHarnessEnv = typeof firebase !== 'undefined' && firebase.firestore && firebase.firestore.__isVerifyHarnessMock === true;
if (isUsingLiveFirestore() || isVerifyHarnessEnv) {
    if (typeof firebase !== 'undefined') {
        if (!firebase.apps || firebase.apps.length === 0) firebase.initializeApp(firebaseConfig);
        db = firebase.firestore();
    }
}
if (!db) {
    db = createOfflineFirestoreSandbox(OFFLINE_DB_STORAGE_KEY);
}

window.WorkSyncOfflineDb = {
    connected: isUsingLiveFirestore() && !isVerifyHarnessEnv,
    storageKey: OFFLINE_DB_STORAGE_KEY,
    createSandboxDb: createOfflineFirestoreSandbox,
    reset: () => (typeof db.resetSeedData === 'function' ? db.resetSeedData() : null)
};

// ===========================
// MAIN APP
// ===========================
document.addEventListener('DOMContentLoaded', () => {

    // ----- AUTH CHECK & SPA ROUTING -----
    let currentUser = localStorage.getItem('currentUser');

    function escapeHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function isSafeImageSrc(src) {
        if (!src || typeof src !== 'string') return false;
        const trimmed = src.trim();
        if (typeof placeholderImg === 'string' && trimmed === placeholderImg) return true;
        if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) return true;
        if (/^https:\/\/[a-z0-9.-]+\//i.test(trimmed)) return true;
        if (/^[a-z0-9_.-]+\.(png|jpe?g|webp|svg)$/i.test(trimmed)) return true;
        return false;
    }

    function clearSensitiveSessionKeys() {
        localStorage.removeItem('currentUser');
        localStorage.removeItem('worksync_worker');
        localStorage.removeItem('worksync_pin');
        localStorage.removeItem('worksync_sandbox_role_preview');
        localStorage.removeItem('worksync_gemini_api_key');
        if (typeof sessionStorage !== 'undefined') {
            sessionStorage.removeItem('worksync_gemini_api_key');
        }
    }
    
    window.showLogin = function() {
        document.getElementById('register-section').style.display = 'none';
        document.getElementById('login-section').style.display = 'block';
    };
    window.showRegister = function() {
        document.getElementById('login-section').style.display = 'none';
        document.getElementById('register-section').style.display = 'block';
    };
    
    window.togglePasswordVisibility = function(id, btn) {
        const input = document.getElementById(id);
        if (!input) return;
        if (input.type === 'password') {
            input.type = 'text';
            btn.textContent = 'Hide';
        } else {
            input.type = 'password';
            btn.textContent = 'Show';
        }
    };

    window.receivesNotifications = true;
    window.isSuperAdmin = false;

    async function loadDesignSettings() {
        try {
            const doc = await db.collection('settings').doc('design').get();
            const editor = document.getElementById('designEditor');
            if (!editor) return;
            if (doc.exists && doc.data().content) {
                editor.value = doc.data().content;
            } else {
                const res = await fetch('../DESIGN.md');
                if (res.ok) editor.value = await res.text();
            }
        } catch (e) { console.error("Error loading design", e); }
    }

    function applyEffectiveRoleUI(userData) {
        const rawRole = String((userData && userData.role) || 'user').trim().toLowerCase();
        window.realIsSuperAdmin = rawRole === 'super_admin';
        window.realIsAdmin = rawRole === 'admin';
        window.realUserRole = window.realIsSuperAdmin ? 'super_admin' : (window.realIsAdmin ? 'admin' : 'user');

        const previewRole = window.realIsSuperAdmin
            ? String(localStorage.getItem('worksync_sandbox_role_preview') || 'actual').trim().toLowerCase()
            : 'actual';
        const effectiveRole = (window.realIsSuperAdmin && (previewRole === 'super_admin' || previewRole === 'admin' || previewRole === 'user'))
            ? previewRole
            : window.realUserRole;

        window.isSuperAdmin = effectiveRole === 'super_admin';
        window.isAdmin = effectiveRole === 'admin';

        const navLabel = document.getElementById('nav-admin-label');
        const sectionTitle = document.getElementById('admin-section-title');
        const sectionSubtitle = document.getElementById('admin-section-subtitle');

        const navWarehouse = document.getElementById('nav-warehouse');
        const stockStrip = document.getElementById('stockStrip');
        const navDesign = document.getElementById('nav-design');
        const navTasks = document.getElementById('nav-tasks');
        const navWages = document.getElementById('nav-wages');
        const navMemberPayments = document.getElementById('nav-member-payments');
        const sidebarCreateTaskBtn = document.getElementById('sidebarCreateTaskBtn');

        if (window.isSuperAdmin || window.isAdmin) {
            if (navLabel) navLabel.textContent = window.isSuperAdmin ? 'Admin Panel' : 'Users';
            if (sectionTitle) sectionTitle.innerHTML = window.isSuperAdmin ? 'Admin Panel' : 'User Directory';
            if (sectionSubtitle) sectionSubtitle.textContent = window.isSuperAdmin ? 'Manage system users, adjust access roles, and route notifications.' : 'View registered users and their access roles.';
            if (typeof SECTION_LABELS !== 'undefined') SECTION_LABELS.admin = window.isSuperAdmin ? 'Admin Panel' : 'Users';

            if (navWarehouse) navWarehouse.style.display = 'flex';
            if (stockStrip) stockStrip.style.display = 'flex';
            if (navDesign) navDesign.style.display = 'flex';
            if (navTasks) navTasks.style.display = 'flex';
            if (navWages) navWages.style.display = 'flex';
            if (navMemberPayments) navMemberPayments.style.display = 'flex';
            if (sidebarCreateTaskBtn) sidebarCreateTaskBtn.style.display = '';

            // Specific restrictions for regular Admin vs Super Admin
            const trackerLogHoursBtn = document.getElementById('trackerLogHoursBtn');
            const addDateRowBtn = document.getElementById('addDateRowBtn');
            const addMemberBtn = document.getElementById('addMemberBtn');
            const designEditor = document.getElementById('designEditor');
            const saveDesignBtn = document.getElementById('saveDesignBtn');

            if (trackerLogHoursBtn) trackerLogHoursBtn.style.display = window.isSuperAdmin ? 'block' : 'none';
            if (addDateRowBtn) addDateRowBtn.style.display = window.isSuperAdmin ? 'inline-block' : 'none';
            if (addMemberBtn) addMemberBtn.style.display = window.isSuperAdmin ? 'inline-block' : 'none';
            if (designEditor) designEditor.disabled = !window.isSuperAdmin;
            if (saveDesignBtn) saveDesignBtn.style.display = window.isSuperAdmin ? 'block' : 'none';

            loadDesignSettings();
        } else {
            if (navLabel) navLabel.textContent = 'Users';
            if (sectionTitle) sectionTitle.innerHTML = 'User Directory';
            if (sectionSubtitle) sectionSubtitle.textContent = 'View registered users and their access roles.';
            if (typeof SECTION_LABELS !== 'undefined') SECTION_LABELS.admin = 'Users';

            if (navWarehouse) navWarehouse.style.display = 'none';
            if (stockStrip) stockStrip.style.display = 'flex';
            if (navDesign) navDesign.style.display = 'none';
            if (navTasks) navTasks.style.display = 'flex';
            if (navWages) navWages.style.display = 'none';
            if (navMemberPayments) navMemberPayments.style.display = 'none';
            if (sidebarCreateTaskBtn) sidebarCreateTaskBtn.style.display = 'none';

            // Safeguard: Redirect if the current nav tab is restricted
            const activeNavItem = document.querySelector('.nav-item.active');
            if (activeNavItem) {
                const activeSection = activeNavItem.dataset.section;
                if (activeSection === 'warehouse' || activeSection === 'design' || activeSection === 'wages' || activeSection === 'member-payments') {
                    navItems.forEach(n => n.classList.remove('active'));
                    pageSections.forEach(s => s.classList.remove('active'));

                    const tasksNav = document.getElementById('nav-tasks');
                    const tasksSection = document.getElementById('tasks-section');
                    if (tasksNav) tasksNav.classList.add('active');
                    if (tasksSection) tasksSection.classList.add('active');
                    if (headerSectionLabel) headerSectionLabel.textContent = SECTION_LABELS.tasks || 'Overview';
                }
            }
        }

        if (typeof updateMemberPaymentsAccessUI === 'function') updateMemberPaymentsAccessUI();
        if (typeof renderWagesTable === 'function') renderWagesTable();
        if (typeof renderMemberPaymentsSection === 'function') renderMemberPaymentsSection();

        const profileAvatar = document.getElementById('profileAvatar');
        if (profileAvatar && currentUser) {
            profileAvatar.textContent = currentUser.trim().substring(0, 2).toUpperCase();
        }
        const profileUserRole = document.getElementById('profileUserRole');
        if (profileUserRole) {
            profileUserRole.textContent = window.isSuperAdmin ? 'Super Admin' : (window.isAdmin ? 'Admin' : 'Operations Manager');
        }

        if (typeof window.syncQrGeofenceRoleAccess === 'function') {
            window.syncQrGeofenceRoleAccess();
        }
    }

    window.applySandboxRolePreview = (roleValue) => {
        if (!window.realIsSuperAdmin) return;
        const normalized = String(roleValue || 'actual').trim().toLowerCase();
        localStorage.setItem('worksync_sandbox_role_preview', normalized);
        applyEffectiveRoleUI({ role: window.realUserRole || 'super_admin' });
    };

    async function checkUserRole() {
        try {
            const userDoc = await db.collection('users').doc(currentUser.toLowerCase()).get();
            if (userDoc.exists) {
                const userData = userDoc.data();
                window.receivesNotifications = userData.receivesNotifications !== false;
                applyEffectiveRoleUI(userData);
                initAdminPanel();
            } else {
                applyEffectiveRoleUI({ role: 'user' });
                initAdminPanel();
            }
        } catch (err) {
            console.error('Error fetching user role:', err);
            applyEffectiveRoleUI({ role: 'user' });
            initAdminPanel();
        }
    }

    window.checkAuth = function() {
        currentUser = localStorage.getItem('currentUser');

        if (!currentUser) {
            window.location.href = 'login.html';
        } else {
            document.getElementById('app-wrapper').style.display = 'grid';
            
            const sidebarUser = document.getElementById('sidebarUser');
            if (sidebarUser) sidebarUser.textContent = currentUser;
            
            checkUserRole();
        }
    }
    
    checkAuth();

    // ===========================
    // ADMIN PANEL USER MANAGEMENT
    // ===========================
    let usersListener = null;

    function initAdminPanel() {
        if (usersListener) return;
        const usersBody = document.getElementById('usersBody');
        if (!usersBody) return;

        const tableHeader = document.getElementById('usersTable')?.querySelector('thead tr');
        if (tableHeader) {
            if (window.isSuperAdmin) {
                tableHeader.innerHTML = `
                    <th>Username</th>
                    <th>Role</th>
                    <th>Alerts Routing</th>
                    <th>Registered At</th>
                `;
            } else {
                tableHeader.innerHTML = `
                    <th>Username</th>
                    <th>Role</th>
                    <th>Registered At</th>
                `;
            }
        }

        usersBody.innerHTML = `<tr><td colspan="${window.isSuperAdmin ? 4 : 3}" style="text-align:center;color:var(--text-secondary);">Loading users...</td></tr>`;

        usersListener = db.collection('users').orderBy('createdAt', 'desc').onSnapshot(snapshot => {
            usersBody.innerHTML = '';
            if (snapshot.empty) {
                usersBody.innerHTML = `<tr><td colspan="${window.isSuperAdmin ? 4 : 3}" style="text-align:center;color:var(--text-secondary);">No registered users found.</td></tr>`;
                return;
            }

            snapshot.forEach(doc => {
                const user = doc.data();
                const uId = doc.id;
                const isSelf = uId === currentUser.toLowerCase();

                const dateStr = user.createdAt
                    ? (user.createdAt.toDate ? user.createdAt.toDate() : new Date(user.createdAt)).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
                    : 'N/A';

                const tr = document.createElement('tr');

                const normalizedDocRole = String(user.role || 'user').trim().toLowerCase();

                if (window.isSuperAdmin) {
                    const roleSelectHtml = `
                        <select class="priority-badge js-user-role-select ${normalizedDocRole === 'super_admin' ? 'priority-high' : (normalizedDocRole === 'admin' ? 'priority-medium' : 'priority-low')}" 
                                data-user-id="${escapeHtml(uId)}"
                                ${isSelf ? 'disabled' : ''}
                                style="cursor:${isSelf ? 'not-allowed' : 'pointer'};border:1px solid rgba(255,255,255,0.1);outline:none;border-radius:4px;padding:0.25rem 0.5rem;font-family:inherit;">
                            <option value="user" ${normalizedDocRole !== 'super_admin' && normalizedDocRole !== 'admin' ? 'selected' : ''}>User</option>
                            <option value="admin" ${normalizedDocRole === 'admin' ? 'selected' : ''}>Admin</option>
                            <option value="super_admin" ${normalizedDocRole === 'super_admin' ? 'selected' : ''}>Super Admin</option>
                        </select>
                    `;

                    const notifEnabled = user.receivesNotifications !== false;
                    const notifSelectHtml = `
                        <select class="priority-badge js-user-notif-select ${notifEnabled ? 'priority-medium' : 'priority-low'}" 
                                data-user-id="${escapeHtml(uId)}"
                                style="cursor:pointer;border:1px solid rgba(255,255,255,0.1);outline:none;border-radius:4px;padding:0.25rem 0.5rem;font-family:inherit;">
                            <option value="true" ${notifEnabled ? 'selected' : ''}>Receive Alerts</option>
                            <option value="false" ${!notifEnabled ? 'selected' : ''}>Muted</option>
                        </select>
                    `;

                    tr.innerHTML = `
                        <td data-label="Username" style="font-weight:600;color:var(--text-primary);">${escapeHtml(user.username || uId)} ${isSelf ? ' <span style="font-size:0.75rem;opacity:0.65;font-weight:normal;">(You)</span>' : ''}</td>
                        <td data-label="Role">${roleSelectHtml}</td>
                        <td data-label="Alerts">${notifSelectHtml}</td>
                        <td data-label="Registered">${escapeHtml(dateStr)}</td>
                    `;
                } else {
                    let roleBadgeStr = `<span class="priority-badge priority-low">User</span>`;
                    if (normalizedDocRole === 'super_admin') roleBadgeStr = `<span class="priority-badge priority-high">Super Admin</span>`;
                    else if (normalizedDocRole === 'admin') roleBadgeStr = `<span class="priority-badge priority-medium">Admin</span>`;
                    const roleBadge = roleBadgeStr;

                    tr.innerHTML = `
                        <td data-label="Username" style="font-weight:600;color:var(--text-primary);">${escapeHtml(user.username || uId)} ${isSelf ? ' <span style="font-size:0.75rem;opacity:0.65;font-weight:normal;">(You)</span>' : ''}</td>
                        <td data-label="Role">${roleBadge}</td>
                        <td data-label="Registered">${escapeHtml(dateStr)}</td>
                    `;
                }

                usersBody.appendChild(tr);
            });
        }, err => {
            console.error('Users snapshot error:', err);
            usersBody.innerHTML = `<tr><td colspan="${window.isSuperAdmin ? 4 : 3}" style="text-align:center;color:var(--danger-color);">Error loading users. Access Denied.</td></tr>`;
        });
        if (!usersBody.dataset.boundDelegation) {
            usersBody.dataset.boundDelegation = 'true';
            usersBody.addEventListener('change', (e) => {
                const roleSel = e.target.closest('.js-user-role-select');
                if (roleSel && roleSel.dataset.userId) {
                    window.updateUserRole(roleSel.dataset.userId, roleSel.value);
                    return;
                }
                const notifSel = e.target.closest('.js-user-notif-select');
                if (notifSel && notifSel.dataset.userId) {
                    window.updateUserNotif(notifSel.dataset.userId, notifSel.value === 'true');
                }
            });
        }
    }

    window.updateUserRole = async (userId, newRole) => {
        try {
            if (!currentUser) {
                showToast('Unauthorized', 'Please sign in first.', 'danger');
                return;
            }
            // Security verification: Check Firestore directly for active user role
            const activeUserDoc = await db.collection('users').doc(currentUser.toLowerCase()).get();
            const activeRole = activeUserDoc.exists ? String(activeUserDoc.data().role || '').trim().toLowerCase() : '';
            if (activeRole !== 'super_admin') {
                showToast('Unauthorized', 'Only Super Admins can modify roles.', 'danger');
                return;
            }

            if (userId === currentUser.toLowerCase()) {
                showToast('Action Denied', 'You cannot modify your own role.', 'danger');
                return;
            }

            const allowedRoles = ['user', 'admin', 'super_admin'];
            const safeRole = String(newRole || '').trim().toLowerCase();
            if (!allowedRoles.includes(safeRole)) {
                showToast('Invalid Role', 'Unsupported role selection.', 'danger');
                return;
            }

            await db.collection('users').doc(userId).update({ role: safeRole });
            showToast('Role Updated', `User role updated to ${safeRole}. Reloading...`, 'success');
            setTimeout(() => {
                window.location.reload();
            }, 1000);
        } catch (err) {
            console.error('Role update error:', err);
            showToast('Update Failed', 'Failed to update user role.', 'danger');
        }
    };

    window.updateUserNotif = async (userId, receivesNotif) => {
        try {
            if (!currentUser) {
                showToast('Unauthorized', 'Please sign in first.', 'danger');
                return;
            }
            // Security verification: Check Firestore directly for active user role
            const activeUserDoc = await db.collection('users').doc(currentUser.toLowerCase()).get();
            const activeRole = activeUserDoc.exists ? String(activeUserDoc.data().role || '').trim().toLowerCase() : '';
            if (activeRole !== 'super_admin') {
                showToast('Unauthorized', 'Only Super Admins can update notification routing.', 'danger');
                return;
            }

            await db.collection('users').doc(userId).update({ receivesNotifications: receivesNotif });
            showToast('Alerts Updated', `Alert setting updated.`, 'success');
        } catch (err) {
            console.error('Alert config update error:', err);
            showToast('Update Failed', 'Failed to update alert routing.', 'danger');
        }
    };

    // ===========================
    // NOTIFICATION BELL SYSTEM
    // ===========================
    const notifStore = [];
    let unreadCount  = 0;

    function addNotification(type, title, message) {
        if (window.receivesNotifications === false) return;
        notifStore.unshift({ id: Date.now(), type, title, message, time: new Date(), read: false });
        unreadCount++;
        updateBellBadge();
        showToast(title, message, type);
    }

    function updateBellBadge() {
        const badge = document.getElementById('notifBadge');
        if (!badge) return;
        if (unreadCount > 0) {
            badge.textContent = unreadCount > 99 ? '99+' : unreadCount;
            badge.style.display = 'inline-block';
        } else {
            badge.style.display = 'none';
        }
    }

    function renderNotifPanel() {
        const list = document.getElementById('notifList');
        if (!list) return;
        list.innerHTML = '';
        if (notifStore.length === 0) {
            list.innerHTML = '<div class="notif-empty">No alerts yet</div>';
            return;
        }

        notifStore.forEach(n => {
            const safeType = ['info', 'warn', 'danger', 'success'].includes(n.type) ? n.type : 'info';
            const timeStr = n.time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            const item = document.createElement('div');
            item.className = `notif-item notif-type-${safeType}`;
            item.innerHTML = `
                <div class="notif-item-header">
                    <span class="notif-item-title">${escapeHtml(n.title)}</span>
                    <span class="notif-item-time">${escapeHtml(timeStr)}</span>
                </div>
                <div class="notif-item-body">${escapeHtml(n.message)}</div>
            `;
            list.appendChild(item);
        });
    }

    window.toggleNotifPanel = function() {
        const panel = document.getElementById('notifPanel');
        if (!panel) return;
        const isOpen = panel.classList.toggle('open');
        if (isOpen) {
            notifStore.forEach(n => { n.read = true; });
            unreadCount = 0;
            updateBellBadge();
            renderNotifPanel();
        }
    };

    window.clearAllNotifications = function() {
        notifStore.length = 0;
        unreadCount = 0;
        updateBellBadge();
        renderNotifPanel();
    };

    document.addEventListener('click', (e) => {
        const panel = document.getElementById('notifPanel');
        const bell  = document.getElementById('notifBellBtn');
        if (panel && panel.classList.contains('open') &&
            !panel.contains(e.target) && e.target !== bell && !bell?.contains(e.target)) {
            panel.classList.remove('open');
        }
    });

    document.getElementById('notifBellBtn')?.addEventListener('click', () => window.toggleNotifPanel());
    document.querySelector('.notif-clear-btn')?.addEventListener('click', () => window.clearAllNotifications());

    // ----- LOGOUT -----
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            clearSensitiveSessionKeys();
            checkAuth();
        });
    }

    // ===========================
    // SIDEBAR LOGIC
    // ===========================
    const hamburgerBtn     = document.getElementById('hamburgerBtn');
    const sidebar          = document.getElementById('sidebar');
    const sidebarOverlay   = document.getElementById('sidebarOverlay');
    const appWrapper       = document.getElementById('app-wrapper');
    const sidebarCollapseBtn = document.getElementById('sidebarCollapseBtn');

    function setSidebarState(isOpen) {
        if (!sidebar) return;
        sidebar.classList.toggle('open', isOpen);
        if (sidebarOverlay) {
            sidebarOverlay.classList.toggle('active', isOpen);
        }
        if (sidebarCollapseBtn) {
            sidebarCollapseBtn.innerHTML = isOpen ? '&#8249;' : '&#8250;';
            sidebarCollapseBtn.title = isOpen ? 'Close sidebar' : 'Open sidebar';
        }
        if (hamburgerBtn) {
            hamburgerBtn.setAttribute('aria-expanded', String(isOpen));
        }
        document.body.style.overflow = (isOpen && window.innerWidth < 768) ? 'hidden' : '';
    }

    function toggleSidebar() {
        if (!sidebar) return;
        const isOpen = !sidebar.classList.contains('open');
        setSidebarState(isOpen);
    }

    if (hamburgerBtn) hamburgerBtn.addEventListener('click', toggleSidebar);
    if (sidebarCollapseBtn) sidebarCollapseBtn.addEventListener('click', toggleSidebar);
    
    function closeSidebar() {
        setSidebarState(false);
    }

    if (sidebarOverlay) sidebarOverlay.addEventListener('click', closeSidebar);


    // ===========================
    // SECTION SWITCHING
    // ===========================
    const navItems            = document.querySelectorAll('.nav-item');
    const pageSections        = document.querySelectorAll('.page-section');
    const headerSectionLabel  = document.getElementById('headerSectionLabel');

    const SECTION_LABELS = {
        delivery:  'Tasks',
        warehouse: 'Reports',
        admin:     'Team',
        design:    'Design System',
        tasks:     'Overview',
        wages:     'Payroll',
        'member-payments': 'Member Payments'
    };

    navItems.forEach(item => {
        item.addEventListener('click', () => {
            const target = item.dataset.section;

            navItems.forEach(n => n.classList.remove('active'));
            pageSections.forEach(s => s.classList.remove('active'));

            item.classList.add('active');
            const targetSection = document.getElementById(target + '-section');
            if (targetSection) targetSection.classList.add('active');

            if (headerSectionLabel) headerSectionLabel.textContent = SECTION_LABELS[target] || '';

            const mainHeader = document.querySelector('.main-header');
            if (mainHeader) {
                mainHeader.style.display = (target === 'tasks') ? 'none' : 'flex';
            }

            // User explicitly requested: "the side panel must be open the user must close it"
            // So we do not automatically close the sidebar on navigation.
        });
    });

    // ===========================
    // TOAST NOTIFICATION SYSTEM
    // ===========================
    function showToast(title, msg, type = 'info') {
        const container = document.getElementById('toastContainer');
        if (!container) return;

        const safeType = ['info', 'warn', 'warning', 'danger', 'success'].includes(type) ? type : 'info';
        const toast = document.createElement('div');
        toast.className = `toast toast-${safeType}`;
        toast.innerHTML = `
            <div class="toast-body">
                <div class="toast-title">${escapeHtml(title)}</div>
                <div class="toast-msg">${escapeHtml(msg)}</div>
            </div>
        `;
        container.appendChild(toast);

        setTimeout(() => {
            toast.style.animation = 'toastOut 0.3s ease forwards';
            setTimeout(() => { if (toast.parentNode) toast.remove(); }, 300);
        }, 6000);
    }

    // ===========================
    // WAREHOUSE CONTROLLER & ALERTS
    // ===========================
    let warehouseData = {};
    const notifCheckedOnce = new Set();

    db.collection('warehouse').onSnapshot(snapshot => {
        snapshot.forEach(doc => {
            warehouseData[doc.id] = doc.data();
        });
        renderWarehouseGrid();
        checkWarehouseAlerts();
    });

    function getCategoryId(catName) {
        const match = WAREHOUSE_CATEGORIES.find(c => c.name === catName);
        return match ? match.id : null;
    }

    function checkWarehouseAlerts() {
        WAREHOUSE_CATEGORIES.forEach(cat => {
            const data = warehouseData[cat.id];
            if (!data) return;

            if (data.stockRemaining <= data.minimumStock) {
                if (!notifCheckedOnce.has(cat.id)) {
                    addNotification('warn', 'Low Stock Warning', `${cat.name} is down to ${data.stockRemaining} units! (Threshold: ${data.minimumStock})`);
                    notifCheckedOnce.add(cat.id);
                }
            }
        });
    }

    // ===========================
    // INVENTORY LIST CONTROLLER
    // ===========================
    let inventory = [];
    const addRowBtn = document.getElementById('addRowBtn');
    const addModal = document.getElementById('addModal');
    const closeBtn = document.querySelector('.close-btn');
    const addItemForm = document.getElementById('addItemForm');
    const inventoryBody = document.getElementById('inventoryBody');

    if (addRowBtn && addModal) {
        addRowBtn.addEventListener('click', () => { addModal.style.display = 'flex'; });
    }
    if (closeBtn && addModal) {
        closeBtn.addEventListener('click', () => { addModal.style.display = 'none'; });
    }
    window.addEventListener('click', e => {
        if (e.target === addModal) addModal.style.display = 'none';
    });

    db.collection('inventory').orderBy('order').onSnapshot(snapshot => {
        inventory = [];
        snapshot.forEach(doc => {
            inventory.push({ id: doc.id, ...doc.data() });
        });
        renderTable();
        updateStockStrip();
    });

    function updateStockStrip() {
        const indicators = document.getElementById('stripIndicators');
        if (!indicators) return;
        indicators.innerHTML = '';

        WAREHOUSE_CATEGORIES.forEach(cat => {
            const data = warehouseData[cat.id];
            const stock = data ? data.stockRemaining : 0;
            const minStock = data ? data.minimumStock : 10;
            const isLow = stock <= minStock;

            const div = document.createElement('div');
            div.className = `indicator-item ${isLow ? 'low-stock' : ''}`;
            div.innerHTML = `
                <span class="indicator-dot ${isLow ? 'low' : 'good'}"></span>
                <span class="indicator-name">${escapeHtml(cat.name)}:</span>
                <span class="indicator-val">${escapeHtml(stock)} units</span>
            `;
            indicators.appendChild(div);
        });
    }

    const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
    const MAX_IMAGE_UPLOAD_BYTES = 5 * 1024 * 1024;

    async function resizeImage(file, maxSide) {
        if (!file || !ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
            throw new Error('Only JPEG, PNG, or WebP images are allowed.');
        }
        if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
            throw new Error('Image size must be 5 MB or less.');
        }
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = event => {
                const img = new Image();
                img.src = event.target.result;
                img.onerror = () => reject(new Error('Invalid or corrupted image file.'));
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    let width = img.width;
                    let height = img.height;
                    if (width > height) {
                        if (width > maxSide) {
                            height *= maxSide / width;
                            width = maxSide;
                        }
                    } else {
                        if (height > maxSide) {
                            width *= maxSide / height;
                            height = maxSide;
                        }
                    }
                    canvas.width = width;
                    canvas.height = height;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, width, height);
                    resolve(canvas.toDataURL('image/jpeg', 0.7));
                };
            };
            reader.onerror = () => reject(new Error('Failed to read uploaded image file.'));
        });
    }

    if (addItemForm) {
        let keepModalOpen = false;
        
        const saveAndAddAnotherBtn = document.getElementById('saveAndAddAnotherBtn');
        if (saveAndAddAnotherBtn) {
            saveAndAddAnotherBtn.addEventListener('click', () => {
                keepModalOpen = true;
                if (addItemForm.reportValidity()) {
                    addItemForm.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
                }
            });
        }

        addItemForm.addEventListener('submit', async e => {
            e.preventDefault();
            const submitBtn = addItemForm.querySelector('button[type="submit"]');
            submitBtn.textContent = 'Adding Task...';
            submitBtn.disabled = true;
            if (saveAndAddAnotherBtn) saveAndAddAnotherBtn.disabled = true;

            const category = document.getElementById('category').value;
            const productName = document.getElementById('productName').value;
            const clientName = document.getElementById('clientName').value;
            const broughtBy = document.getElementById('broughtBy').value;
            const purchaser = document.getElementById('purchaser').value;
            const assignedDelivery = document.getElementById('assignedDelivery').value;
            const priority        = document.getElementById('priority').value;
            const imageUpload     = document.getElementById('imageUpload');

            let imageBase64 = null;
            if (imageUpload.files && imageUpload.files[0]) {
                try {
                    imageBase64 = await resizeImage(imageUpload.files[0], 400);
                } catch (imgErr) {
                    showToast('Invalid Image', imgErr.message || 'Image rejected.', 'danger');
                    submitBtn.textContent = 'Add New Task';
                    submitBtn.disabled = false;
                    if (saveAndAddAnotherBtn) saveAndAddAnotherBtn.disabled = false;
                    keepModalOpen = false;
                    return;
                }
            }

            const order = inventory.length > 0 ? inventory[inventory.length - 1].order + 100 : 100;

            const newItem = {
                category, productName, purchaser, quantity: parseFloat(document.getElementById('quantity').value) || 0,
                clientName, broughtBy, assignedDelivery, priority,
                status: 'Undelivered',
                addedBy: currentUser,
                image: imageBase64,
                order,
                createdAt: Date.now(),
            };

            try {
                await db.collection('inventory').add(newItem);
                const catId = getCategoryId(category);
                if (catId) {
                    const qty = parseFloat(document.getElementById('quantity').value) || 0;
                    await db.collection('warehouse').doc(catId).update({
                        outForDelivery: fsIncrement(qty),
                        lastUpdated: fsServerTimestamp(),
                        lastUpdatedBy: currentUser
                    });
                }

                if (!keepModalOpen) {
                    addModal.style.display = 'none';
                }
                
                // Reset fields but keep category and some other potentially recurring fields if desired. 
                // For now, full reset as requested by 'Add Another' pattern, except maybe priority.
                const lastCategory = document.getElementById('category').value;
                const lastAssigned = document.getElementById('assignedDelivery').value;
                addItemForm.reset();
                if (keepModalOpen) {
                    document.getElementById('category').value = lastCategory;
                    document.getElementById('assignedDelivery').value = lastAssigned;
                }
                
                showToast('Task Added', `Added delivery task for ${productName}.`, 'success');
            } catch (err) {
                console.error(err);
                showToast('Error', 'Failed to add task.', 'danger');
            } finally {
                submitBtn.textContent = 'Add New Task';
                submitBtn.disabled = false;
                if (saveAndAddAnotherBtn) saveAndAddAnotherBtn.disabled = false;
                keepModalOpen = false;
            }
        });
    }

    window.markDelivered = async id => {
        try {
            const doc = await db.collection('inventory').doc(id).get();
            if (!doc.exists) return;
            const item = doc.data();
            if (item.status === 'Completed') return;

            await db.collection('inventory').doc(id).update({ status: 'Completed' });

            const catId = getCategoryId(item.category);
            if (catId) {
                const qty = parseFloat(item.quantity) || 0;
                await db.collection('warehouse').doc(catId).update({
                    stockRemaining: fsIncrement(-qty),
                    outForDelivery: fsIncrement(-qty),
                    lastUpdated: fsServerTimestamp(),
                    lastUpdatedBy: currentUser
                });
                notifCheckedOnce.delete(catId);
            }
            showToast('Delivery Done', 'Warehouse stock and pipeline updated.', 'success');
        } catch (err) {
            console.error(err);
            showToast('Error', 'Failed to complete delivery.', 'danger');
        }
    };

    window.updatePriority = async (id, newPriority) => {
        await db.collection('inventory').doc(id).update({ priority: newPriority });
    };

    window.deleteItem = async id => {
        if (confirm('Are you sure you want to delete this task?')) {
            try {
                const doc = await db.collection('inventory').doc(id).get();
                if (!doc.exists) return;
                const item = doc.data();
                
                await db.collection('inventory').doc(id).delete();

                if (item.status !== 'Completed') {
                    const catId = getCategoryId(item.category);
                    if (catId) {
                        const qty = parseFloat(item.quantity) || 0;
                        await db.collection('warehouse').doc(catId).update({
                            outForDelivery: fsIncrement(-qty),
                            lastUpdated: fsServerTimestamp(),
                            lastUpdatedBy: currentUser
                        });
                    }
                }
                showToast('Task Deleted', 'Task removed successfully.', 'success');
            } catch (err) {
                console.error(err);
                showToast('Error', 'Failed to delete task.', 'danger');
            }
        }
    };

    window.moveUp = async id => {
        const index = inventory.findIndex(i => i.id === id);
        if (index > 0) {
            const cur = inventory[index], prev = inventory[index - 1];
            const batch = db.batch();
            batch.update(db.collection('inventory').doc(cur.id),  { order: prev.order });
            batch.update(db.collection('inventory').doc(prev.id), { order: cur.order });
            await batch.commit();
        }
    };

    window.moveDown = async id => {
        const index = inventory.findIndex(i => i.id === id);
        if (index > -1 && index < inventory.length - 1) {
            const cur = inventory[index], next = inventory[index + 1];
            const batch = db.batch();
            batch.update(db.collection('inventory').doc(cur.id),  { order: next.order });
            batch.update(db.collection('inventory').doc(next.id), { order: cur.order });
            await batch.commit();
        }
    };

    function renderTable() {
        if (!inventoryBody) return;
        inventoryBody.innerHTML = '';

        // Calculate Dishwasher Qty Out For Delivery
        const dishwashQtyEl = document.getElementById('dishwashDeliveryQty');
        if (dishwashQtyEl) {
            let totalDishwash = 0;
            inventory.forEach(item => {
                if (item.category === 'Dishwasher' && item.status !== 'Completed') {
                    totalDishwash += parseFloat(item.quantity) || 0;
                }
            });
            dishwashQtyEl.textContent = totalDishwash + ' units';
        }

        if (inventory.length === 0) {
            inventoryBody.innerHTML = `
                <tr>
                    <td colspan="9" style="text-align:center;color:var(--text-secondary);padding:2rem;">
                        No items found. Click + Add New Task to get started.
                    </td>
                </tr>`;
            return;
        }

        inventory.forEach((item, index) => {
            const tr = document.createElement('tr');
            const safeImage = isSafeImageSrc(item.image) ? escapeHtml(item.image) : '';
            const safeId = escapeHtml(item.id);
            const priorityClass = ['low', 'medium', 'high'].includes((item.priority || 'medium').toLowerCase())
                ? (item.priority || 'medium').toLowerCase()
                : 'medium';
            const imageHtml = safeImage
                ? `<img src="${safeImage}" alt="${escapeHtml(item.productName)}" style="width:100%;height:100%;object-fit:cover;">`
                : `<span class="no-image">No Img</span>`;

            tr.innerHTML = `
                <td data-label="Category">
                    <span style="background:rgba(45,212,191,0.1);color:var(--accent-color);padding:0.25rem 0.5rem;border-radius:4px;font-weight:700;font-size:0.8rem;">${escapeHtml(item.category)}</span>
                </td>
                <td data-label="Image">
                    <div class="product-image-container">${imageHtml}</div>
                </td>
                <td data-label="Product">
                    <div style="font-weight:600;color:var(--text-primary);">${escapeHtml(item.productName)}</div>
                    <div style="color:var(--accent-color);font-size:0.82rem;">${escapeHtml(item.quantity)} units</div>
                </td>
                <td data-label="Client Info">
                    <div style="font-weight:600;color:var(--text-primary);">${escapeHtml(item.clientName || 'N/A')}</div>
                    <div style="color:var(--text-secondary);font-size:0.82rem;">By: ${escapeHtml(item.broughtBy || 'N/A')}</div>
                </td>
                <td data-label="Delivery">
                    <div style="color:var(--text-primary);font-size:0.85rem;">From: ${escapeHtml(item.purchaser)}</div>
                    <div style="color:var(--text-secondary);font-size:0.82rem;">Delivery: ${escapeHtml(item.assignedDelivery || 'N/A')}</div>
                </td>
                <td data-label="Priority">
                    <select
                        class="priority-badge priority-${priorityClass} js-priority-select"
                        data-id="${safeId}"
                        style="cursor:pointer;border:1px solid rgba(255,255,255,0.1);outline:none;"
                    >
                        <option value="Low"    ${item.priority === 'Low'    ? 'selected' : ''}>Low</option>
                        <option value="Medium" ${item.priority === 'Medium' || !item.priority ? 'selected' : ''}>Medium</option>
                        <option value="High"   ${item.priority === 'High'   ? 'selected' : ''}>High</option>
                    </select>
                </td>
                <td data-label="Status">
                    ${item.status === 'Completed'
                        ? `<div class="status-indicator status-completed"><span class="status-dot"></span>Completed</div>`
                        : `<div class="status-indicator status-undelivered"><span class="status-dot"></span>LIVE</div>`
                    }
                </td>
                <td data-label="Added By" style="color:var(--text-secondary);font-size:0.82rem;">
                    <i style="opacity:0.65">by</i> ${escapeHtml(item.addedBy || 'System')}
                </td>
                <td data-label="Actions" style="white-space:nowrap;">
                    <button type="button" class="btn-icon js-move-up" data-id="${safeId}" ${index === 0 ? 'disabled' : ''}>▲</button>
                    <button type="button" class="btn-icon js-move-down" data-id="${safeId}" ${index === inventory.length - 1 ? 'disabled' : ''}>▼</button>
                    ${item.status !== 'Completed'
                        ? `<button type="button" class="btn-success js-mark-delivered" data-id="${safeId}">✓ Done</button>`
                        : ''}
                    <button type="button" class="btn-danger js-delete-item" data-id="${safeId}">Delete</button>
                </td>
            `;
            inventoryBody.appendChild(tr);
        });

        if (!inventoryBody.dataset.boundDelegation) {
            inventoryBody.dataset.boundDelegation = 'true';
            inventoryBody.addEventListener('change', (e) => {
                const prioSel = e.target.closest('.js-priority-select');
                if (prioSel && prioSel.dataset.id) {
                    window.updatePriority(prioSel.dataset.id, prioSel.value);
                }
            });
            inventoryBody.addEventListener('click', (e) => {
                const btn = e.target.closest('button[data-id]');
                if (!btn) return;
                const id = btn.dataset.id;
                if (btn.classList.contains('js-move-up')) window.moveUp(id);
                else if (btn.classList.contains('js-move-down')) window.moveDown(id);
                else if (btn.classList.contains('js-mark-delivered')) window.markDelivered(id);
                else if (btn.classList.contains('js-delete-item')) window.deleteItem(id);
            });
        }
    }

    // ----- WAREHOUSE GRID RENDERER -----
    // Dark-theme friendly placeholder (simple box with icon outline)
    const placeholderImg = `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Crect width='160' height='160' rx='8' fill='%231e2633'/%3E%3Crect x='48' y='38' width='64' height='84' rx='6' fill='none' stroke='%232dd4bf' stroke-width='2' opacity='0.4'/%3E%3Ccircle cx='80' cy='64' r='14' fill='none' stroke='%232dd4bf' stroke-width='2' opacity='0.4'/%3E%3Cpath d='M56 122 q24-30 48 0' fill='none' stroke='%232dd4bf' stroke-width='2' opacity='0.35'/%3E%3C/svg%3E`;
    const categoryMetadata = {
        'floor_cleaner': {
            img: 'floor_cleaner.jpg',
            sku: 'CHM-F102',
            subtitle: 'Industrial Grade',
            tags: ['Chemical', 'Liquid']
        },
        'bathroom_cleaner': {
            img: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBC7Syp5Bjy482dtMHwmqzfRqlYCErJBrcacBJ7BvkGC4VfA2J1F3spM6TK7qud_mR41QXgiIheqsTSKwypr1uTtgwKbmrLCHqUzmsONCePIVCsa0tZWiirAKrDVP_0n-A0_Cz04gZ4GtpsZTPU6o9OG2nCi7JiLHsaFYtZRREg0VsImaywDylVPojLDQaOIF0h7dK9SEn3F_ZhhBhHURWP5vVzkuZZUThuUZMC1NABMMdWmWCvSAMmKYN_CeydP1PkJujYcyJ8y00K',
            sku: 'CHM-B205',
            subtitle: 'Acidic Compound',
            tags: ['Chemical', 'Acidic']
        },
        'dishwasher': {
            img: 'https://lh3.googleusercontent.com/aida-public/AB6AXuD0TPom27EWnQkbNv5dzF818TC_1MILillqfrW6strLRBNz3jwSQUcg8S4mmdswrSyqxNKKxG3jrC2Qq6hgZllbpk7ABaNAyNRBAhGgMA6kxDri1SkyNBmdlqFS5na95yDxtP017m5htV_3OkqOajl-LTfHR11kjrarOVjp_HNuxKH36Z3QKHAlEbhvVoB6_I6HzmKaXOgbjv9TniVTgDp_bJYgXd__UBxPyHdsP0FOww-WhSaTEIJY_0GcwSYEMkfMrtHg73_nsT3b',
            sku: 'CHM-D301',
            subtitle: 'Standard Base',
            tags: ['Chemical', 'Base']
        },
        'phenyl': {
            img: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCUxbPevEWvsDnC2-tNBLaVRQ0M50p1Qi4dtZUZyGwmQXZ4ALFVDK5VtNf67kakb4nhp27PqMIg6EOWJyV-4O0oMJLQB7tdYitSS7_lGXFoN4PPYb6rEtG6jXrHvD601lXiwRKi-XSVA1VJpIlx87yqEEFtXfojhC_9J32Xm5M2mrp5KkyYYRDb-0Io9RhgVXTGMpHwIoAlT-8YV6u-JaGfJsLIPk1QwtNX2_RLJXeKRmPtdevEMGBwRD4CTMPQKS950NQ7QQwta2cY',
            sku: 'CHM-P5590',
            subtitle: 'Concentrated Disinfectant',
            tags: ['Chemical', 'Disinfectant']
        },
        'glass_cleaner': {
            img: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCu-rrcZs-q5UOWYs-x5jJVSjob4f7v6cZ9pqE-D6n1DSFyNtqUw9hwGoTZofqm2OBfttJBTRJmOY0lQxintLqVI9hJr7OfOiWz76upkct0iHKpQDupT4ammugE8OgsGoNjovvqGJu7M8oWdS1hwzjEJUsuplwfOmv0qgwD2Q0dCHZYSurFUUqW5iSgGK1qvFKOD8CxXOi6lnw9dsFEp0nGflOGT12K4oDgp9r6mQiHf9G4BdmiWwPsu0KCWpJVApyjVgRczu5mtieu',
            sku: 'CHM-G442',
            subtitle: 'Ammonia Solution',
            tags: ['Chemical', 'Ammonia']
        },
        'handwash': {
            img: placeholderImg,
            sku: 'CHM-H550',
            subtitle: 'Hygiene Grade',
            tags: ['Chemical', 'Hygiene']
        }
    };

    function renderWarehouseGrid() {
        const grid = document.getElementById('warehouseGrid');
        if (!grid) return;
        grid.innerHTML = '';
        
        // Remove old CSS grid logic to rely entirely on flex/grid from CSS classes we injected
        grid.style.display = 'grid';
        grid.style.gridTemplateColumns = 'repeat(2, 1fr)';
        grid.style.gap = '1.5rem';

        WAREHOUSE_CATEGORIES.forEach(cat => {
            const data = warehouseData[cat.id] || { ...DEFAULT_WAREHOUSE_DOC };
            const stock = data.stockRemaining || 0;
            const minStock = data.minimumStock || 0;
            const isLow = stock <= minStock;
            const outDel = data.outForDelivery || 0;
            const rawOrd = data.rawMaterialsOrdered || 0;
            const rawInv = data.rawMaterialsInInventory || 0;
            const prodRate = data.productionRatePerDay || 0;
            const lastDate = data.lastBatchDate;

            let batchDateDisplay = 'N/A';
            if (lastDate) {
                batchDateDisplay = (lastDate.toDate ? lastDate.toDate() : new Date(lastDate)).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
            }

            const meta = categoryMetadata[cat.id] || { img: '', sku: 'UNKNOWN', subtitle: '', tags: [] };
            const safeMetaImg = isSafeImageSrc(meta.img) ? escapeHtml(meta.img) : escapeHtml(placeholderImg);
            const tagsHtml = meta.tags.map(t => `<span class="wh-tag">${escapeHtml(t)}</span>`).join('');

            const card = document.createElement('div');
            card.className = `wh-product-card group`;
            card.innerHTML = `
                <div class="wh-product-img-box">
                    <img src="${safeMetaImg}" alt="${escapeHtml(cat.name)}" class="wh-product-img">
                </div>
                
                <div class="wh-product-details">
                    <div>
                        <div class="wh-sku-wrap">
                            <span class="wh-sku-dot ${isLow ? 'low' : 'good'}"></span>
                        </div>
                        <h3 class="wh-product-title">${escapeHtml(cat.name)}</h3>
                        <p class="wh-product-subtitle">${escapeHtml(meta.subtitle)} &bull; Batch: <span class="js-wh-edit-trigger" data-cat-id="${escapeHtml(cat.id)}" data-field="lastBatchDate" data-type="date" style="color:var(--text-primary);cursor:pointer;" id="val-${escapeHtml(cat.id)}-lastBatchDate">${escapeHtml(batchDateDisplay)}</span></p>
                        <div id="wrap-${escapeHtml(cat.id)}-lastBatchDate" style="display:none;"></div> <!-- Placeholder for date edit -->
                    </div>
                    <div class="wh-product-tags">${tagsHtml}</div>
                </div>

                <div class="wh-metrics-grid">
                    ${buildMetricBox(cat.id, 'stockRemaining', 'Available', stock)}
                    ${buildMetricBox(cat.id, 'minimumStock', 'Threshold', minStock)}
                    ${buildMetricBox(cat.id, 'rawMaterialsInInventory', 'Raw Stock', rawInv)}
                    ${buildMetricBox(cat.id, 'rawMaterialsOrdered', 'Ordered', rawOrd)}
                    ${buildMetricBox(cat.id, 'productionRatePerDay', 'Daily Prod', prodRate)}
                    ${buildMetricBox(cat.id, 'outForDelivery', 'Delivered', outDel)}
                </div>
            `;
            grid.appendChild(card);
        });

        if (!grid.dataset.boundDelegation) {
            grid.dataset.boundDelegation = 'true';
            grid.addEventListener('click', (e) => {
                const saveBtn = e.target.closest('.js-wh-save-btn');
                if (saveBtn) {
                    e.stopPropagation();
                    window.saveEditFieldNew(saveBtn.dataset.catId, saveBtn.dataset.field, saveBtn.dataset.type);
                    return;
                }
                if (e.target.closest('.field-input')) {
                    e.stopPropagation();
                    return;
                }
                const editTrigger = e.target.closest('.js-wh-edit-trigger');
                if (editTrigger) {
                    window.startEditFieldNew(editTrigger.dataset.catId, editTrigger.dataset.field, editTrigger.dataset.type);
                }
            });
        }
    }

    function buildMetricBox(catId, field, label, val) {
        return `
            <div class="wh-metric-box js-wh-edit-trigger" data-cat-id="${escapeHtml(catId)}" data-field="${escapeHtml(field)}" data-type="number" id="wrap-${escapeHtml(catId)}-${escapeHtml(field)}">
                <p class="wh-metric-label">${escapeHtml(label)}</p>
                <p class="wh-metric-value" id="val-${escapeHtml(catId)}-${escapeHtml(field)}">${escapeHtml(val)}</p>
            </div>
        `;
    }

    window.startEditFieldNew = (catId, field, type) => {
        const wrap = document.getElementById(`wrap-${catId}-${field}`);
        if (!wrap) return;
        
        // Prevent double clicking
        if (wrap.querySelector('input')) return;

        const valSpan = document.getElementById(`val-${catId}-${field}`);
        const currentText = valSpan.textContent.trim();

        let inputHtml = '';
        if (type === 'date') {
            // For date, we hide the text and show input inside the placeholder
            wrap.style.display = 'flex';
            wrap.style.marginTop = '4px';
            inputHtml = `<input type="date" id="input-${escapeHtml(catId)}-${escapeHtml(field)}" class="field-input" style="color-scheme:dark; width: 110px;">`;
        } else {
            inputHtml = `<input type="number" id="input-${escapeHtml(catId)}-${escapeHtml(field)}" value="${escapeHtml(currentText)}" class="field-input" step="any">`;
        }

        wrap.innerHTML = `
            ${inputHtml}
            <button type="button" class="btn-save-field js-wh-save-btn" data-cat-id="${escapeHtml(catId)}" data-field="${escapeHtml(field)}" data-type="${escapeHtml(type)}">SAVE</button>
        `;
    };

    window.saveEditFieldNew = async (catId, field, type) => {
        const input = document.getElementById(`input-${catId}-${field}`);
        if (!input) return;
        
        let newVal = input.value;

        if (type === 'number') {
            newVal = parseFloat(newVal) || 0;
        } else if (type === 'date') {
            newVal = newVal ? fsServerTimestamp() : null;
            if (newVal) {
                const pickedDate = new Date(input.value);
                newVal = fsTimestampFromDate(pickedDate);
            }
        }

        try {
            await db.collection('warehouse').doc(catId).set({
                [field]: newVal,
                lastUpdated: fsServerTimestamp(),
                lastUpdatedBy: currentUser
            }, { merge: true });
            showToast('Warehouse Updated', 'Field saved successfully.', 'success');
        } catch (e) {
            console.error(e);
            showToast('Error', 'Failed to update field.', 'danger');
        }
    };

    // ----- NOTIFICATIONS CONFIG -----
    const notifSettingsBtn = document.getElementById('notifSettingsBtn');
    const notifModal = document.getElementById('notifModal');
    const closeNotifBtn = document.querySelector('.close-notif-btn');
    const notifForm = document.getElementById('notifForm');

    if (notifSettingsBtn && notifModal) {
        notifSettingsBtn.addEventListener('click', () => {
            notifModal.style.display = 'flex';
            loadNotifSettings();
        });
    }
    if (closeNotifBtn && notifModal) {
        closeNotifBtn.addEventListener('click', () => { notifModal.style.display = 'none'; });
    }
    window.addEventListener('click', e => {
        if (e.target === notifModal) notifModal.style.display = 'none';
    });

    async function loadNotifSettings() {
        try {
            const doc = await db.collection('settings').doc('notifications').get();
            if (doc.exists) {
                const data = doc.data();
                document.getElementById('notifEmail').value = data.email || '';
                document.getElementById('notifPhone').value = data.phone || '';
                document.getElementById('browserNotifToggle').checked = data.browserNotifications === true;
            }
        } catch (e) { console.error("Error loading alert settings", e); }
    }

    if (notifForm) {
        notifForm.addEventListener('submit', async e => {
            e.preventDefault();
            const email = document.getElementById('notifEmail').value;
            const phone = document.getElementById('notifPhone').value;
            const browserNotifications = document.getElementById('browserNotifToggle').checked;

            try {
                await db.collection('settings').doc('notifications').set({
                    email, phone, browserNotifications, updatedBy: currentUser
                });
                notifModal.style.display = 'none';
                showToast('Settings Saved', 'Alert configurations updated successfully.', 'success');
            } catch (err) {
                console.error(err);
                showToast('Error', 'Failed to save settings.', 'danger');
            }
        });
    }

    const saveDesignBtn = document.getElementById('saveDesignBtn');
    if (saveDesignBtn) {
        saveDesignBtn.addEventListener('click', async () => {
            try {
                const content = document.getElementById('designEditor').value;
                await db.collection('settings').doc('design').set({ content, updatedBy: currentUser });
                showToast('Design Saved', 'Design system updated successfully.', 'success');
            } catch (e) {
                console.error(e);
                showToast('Error', 'Failed to save design.', 'danger');
            }
        });
    }

    // =========================================================================
    // =========================== CALENDAR WORK TRACKER ========================
    // =========================================================================
    let trackerMembers = [];
    let trackerDates = [];
    let trackerTasks = [];
    let memberPaymentTotalsById = {};
    let memberTransactions = [];
    let selectedPaymentMemberId = '';
    let draftMemberTransactionId = '';
    let selectedDayFilter = 'all';
    let selectedMemberFilter = 'all';
    let selectedWagePeriodFilter = 'all';
    let selectedComparisonPeriodFilter = 'all';
    let selectedWagesDashboardMemberFilter = 'all';
    let selectedWagesDashboardPeriodFilter = 'all';

    const DAYS_SHORT = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
    const VALID_TRANSACTION_KINDS = ['wagePayment', 'loan', 'loanPayment', 'expense', 'expensePayment', 'adjustment'];

    function buildFourWaySnapshots(wagesAdjPaise, expensesDuePaise, loansDuePaise, wageStats) {
        const wagesDuePaise = (wageStats.earnedPaise || 0) - (wageStats.historicalPaidPaise || 0) + (Number(wagesAdjPaise) || 0);
        const expensesDue = Number(expensesDuePaise) || 0;
        const loansDue = Number(loansDuePaise) || 0;
        return {
            wagesDuePaise,
            expensesDuePaise: expensesDue,
            loansDuePaise: loansDue,
            totalOutstandingPaise: wagesDuePaise + expensesDue + loansDue
        };
    }

    function rupeesToPaise(val) {
        const num = parseFloat(val);
        if (!Number.isFinite(num)) return 0;
        return Math.round(num * 100);
    }

    function formatRupeesFromPaise(paise) {
        const val = Number(paise) || 0;
        const absStr = (Math.abs(val) / 100).toFixed(2);
        return val < 0 ? `-₹${absStr}` : `₹${absStr}`;
    }

    function formatSettlementDisplayRupees(paise) {
        const val = Math.round(Number(paise) || 0);
        const absPaise = Math.abs(val);
        const whole = Math.floor(absPaise / 100);
        const rem = absPaise % 100;
        const formattedWhole = whole.toLocaleString('en-IN');
        const numStr = rem === 0 ? formattedWhole : `${formattedWhole}.${String(rem).padStart(2, '0')}`;
        return val < 0 ? `-₹${numStr}` : `₹${numStr}`;
    }

    function formatEmployeeChipLabel(member, membersList = trackerMembers) {
        const name = (member && member.name ? member.name : 'Member').trim();
        const normName = name.toLowerCase();
        const dupCount = membersList.filter(m => (m.name || '').trim().toLowerCase() === normName).length;
        if (dupCount > 1) {
            return `${name} (${String(member.id || '').slice(0, 6)})`;
        }
        return name;
    }

    // Disambiguate display label when multiple tracker_members share a display name
    function formatMemberOptionLabel(member, membersList = trackerMembers) {
        const normName = (member.name || '').trim().toLowerCase();
        const dupCount = membersList.filter(m => (m.name || '').trim().toLowerCase() === normName).length;
        const rolePart = member.role ? ` (${member.role})` : '';
        if (dupCount > 1) {
            return `${member.name}${rolePart} [${String(member.id || '').slice(0, 6)}]`;
        }
        return `${member.name}${rolePart}`;
    }

    // Resolve a task's owner strictly by memberId, or by unique exact name match only (never guess ambiguous names)
    function resolveTaskMemberId(task, membersList = trackerMembers) {
        if (task && typeof task.memberId === 'string' && task.memberId.trim()) {
            return { status: 'matched', memberId: task.memberId.trim() };
        }
        const taskName = (task && task.memberName ? task.memberName : '').trim().toLowerCase();
        if (!taskName) return { status: 'unmatched', memberId: null };
        const matches = membersList.filter(m => (m.name || '').trim().toLowerCase() === taskName);
        if (matches.length === 1) {
            return { status: 'matched', memberId: matches[0].id };
        }
        if (matches.length > 1) {
            return { status: 'ambiguous', memberId: null, candidates: matches };
        }
        return { status: 'unmatched', memberId: null };
    }

    function getMemberDisplayNameById(memberId, membersList = trackerMembers, fallbackName = '') {
        const member = membersList.find(m => m.id === memberId);
        if (!member) return fallbackName || 'Unknown Member';
        const normName = (member.name || '').trim().toLowerCase();
        const dupCount = membersList.filter(m => (m.name || '').trim().toLowerCase() === normName).length;
        return dupCount > 1 ? formatMemberOptionLabel(member, membersList) : member.name;
    }

    // Helper: Format local YYYY-MM-DD without UTC timezone shift
    function formatLocalIsoDate(year, monthZeroBased, day) {
        return `${year}-${String(monthZeroBased + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }

    // Helper: Safely calculate cost for older tasks missing calculatedCost
    function getTaskCalculatedCost(task) {
        let cost = parseFloat(task.calculatedCost);
        if (isNaN(cost)) {
            if (task.wageCategory === 'production') cost = task.hours <= 4 ? 100 : 200;
            else if (task.wageCategory === 'delivery') cost = task.hasVehicle ? 150 : 50;
            else if (task.wageCategory === 'meeting') cost = parseFloat(task.commissionAmount) || 0;
            else cost = 0;
        }
        return cost;
    }

    // Helper: Convert task date ("MON 29", ISO "2026-11-28", or DD/MM/YYYY) to local midnight timestamp
    function getTaskLogicalDate(task) {
        const dateStr = (task.dateStr || '').trim();

        // 1. Explicit year & month stored on the document
        if (typeof task.year === 'number' && typeof task.month === 'number') {
            const match = dateStr.match(/\d+/);
            const day = match ? parseInt(match[0], 10) : (task.isoDate ? parseInt(task.isoDate.split('-')[2], 10) : 1);
            return new Date(task.year, task.month, day).getTime();
        }

        // 2. Explicit local YYYY-MM-DD isoDate
        const isoMatch = typeof task.isoDate === 'string' && task.isoDate.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
        if (isoMatch) {
            return new Date(parseInt(isoMatch[1], 10), parseInt(isoMatch[2], 10) - 1, parseInt(isoMatch[3], 10)).getTime();
        }

        // 3. dateStr stored as YYYY-MM-DD
        const strIsoMatch = dateStr.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
        if (strIsoMatch) {
            return new Date(parseInt(strIsoMatch[1], 10), parseInt(strIsoMatch[2], 10) - 1, parseInt(strIsoMatch[3], 10)).getTime();
        }

        // 4. dateStr stored as DD/MM/YYYY
        const dmyMatch = dateStr.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
        if (dmyMatch) {
            return new Date(parseInt(dmyMatch[3], 10), parseInt(dmyMatch[2], 10) - 1, parseInt(dmyMatch[1], 10)).getTime();
        }

        // 5. Legacy "THU 5" / "SAT 28" format resolved relative to createdAt + weekday check
        const match = dateStr.match(/\d+/);
        if (!match) return task.createdAt || 0;
        const day = parseInt(match[0], 10);
        const weekdayMatch = dateStr.toUpperCase().match(/^(SUN|MON|TUE|WED|THU|FRI|SAT)\b/);
        const weekdayPrefix = weekdayMatch ? weekdayMatch[1] : null;

        const createdDate = (task.createdAt && typeof task.createdAt.toDate === 'function')
            ? task.createdAt.toDate()
            : new Date(task.createdAt || Date.now());
        const now = new Date();
        const year = createdDate.getFullYear();
        const month = createdDate.getMonth();

        const weekdayMatches = (y, m, d) => {
            const candidate = new Date(y, m, d);
            if (candidate.getMonth() !== m || candidate.getDate() !== d) return false;
            return !weekdayPrefix || DAYS_SHORT[candidate.getDay()] === weekdayPrefix;
        };

        // Prefer createdDate's own month whenever the weekday matches (prevents Nov 5 logged on Nov 28 from rolling to Dec)
        if (weekdayPrefix && weekdayMatches(year, month, day)) {
            return new Date(year, month, day).getTime();
        }

        // Logged early in month (1-7) for late-month day (24-31) -> previous month
        if (createdDate.getDate() <= 7 && day >= 24) {
            let py = year, pm = month - 1;
            if (pm < 0) { pm = 11; py -= 1; }
            if (weekdayMatches(py, pm, day)) {
                return new Date(py, pm, day).getTime();
            }
        }

        // Logged late in month (24-31) for early-month day (1-7) -> only roll forward if weekday proves next month
        // and that month has already started (never prematurely create future months like Dec before Dec 1)
        if (createdDate.getDate() >= 24 && day <= 7 && weekdayPrefix) {
            let ny = year, nm = month + 1;
            if (nm > 11) { nm = 0; ny += 1; }
            const isNotFutureMonth = ny < now.getFullYear() || (ny === now.getFullYear() && nm <= now.getMonth());
            if (isNotFutureMonth && weekdayMatches(ny, nm, day)) {
                return new Date(ny, nm, day).getTime();
            }
        }

        return new Date(year, month, day).getTime();
    }

    // Helper: Get local YYYY-MM-DD key for a task
    function getTaskLocalDateKey(task) {
        const ts = task._logicalDate || getTaskLogicalDate(task);
        if (!ts) return '';
        const d = new Date(ts);
        return formatLocalIsoDate(d.getFullYear(), d.getMonth(), d.getDate());
    }

    // Helper: Preserve all saved tracker_tasks without collapsing or hiding entries
    function deduplicateTrackerTasks(tasks) {
        return Array.isArray(tasks) ? [...tasks] : [];
    }

    // Helper: Build 1-to-1 wage entries per task using each task's calculated wage (no collapsing)
    function buildWageEntries(tasks, membersList = trackerMembers) {
        const entries = [];

        (tasks || []).forEach(task => {
            const cat = (task.wageCategory || '').trim().toLowerCase();
            const resolved = resolveTaskMemberId(task, membersList);
            const displayMemberName = resolved.status === 'matched'
                ? getMemberDisplayNameById(resolved.memberId, membersList, task.memberName)
                : task.memberName;

            const cost = getTaskCalculatedCost(task);
            const costPaise = rupeesToPaise(cost);
            const isHistoricalPaid = task.paymentStatus === 'paid';
            let breakdown = '';
            if (cat === 'production') {
                breakdown = `${task.hours || 0}h logged (${(parseFloat(task.hours) || 0) <= 4 ? '₹100 flat ≤4h' : '₹200 flat >4h'})`;
            } else if (cat === 'delivery') {
                breakdown = `Delivery (${task.hasVehicle ? 'With Vehicle ₹150' : 'No Vehicle ₹50'})`;
            } else if (cat === 'meeting') {
                breakdown = `Meeting / Client (Commission ₹${task.commissionAmount || 0})`;
            } else {
                breakdown = `Other work — ${task.name || ''}`.trim();
            }

            entries.push({
                taskIds: [task.id],
                resolvedMemberId: resolved.status === 'matched' ? resolved.memberId : null,
                resolutionStatus: resolved.status,
                dateStr: task.dateStr,
                localDateKey: getTaskLocalDateKey(task),
                _logicalDate: task._logicalDate,
                memberName: displayMemberName,
                rawMemberName: task.memberName,
                wageCategory: cat || 'others',
                hours: parseFloat(task.hours) || 0,
                effectiveCost: cost,
                effectiveCostPaise: costPaise,
                historicalPaidPaise: isHistoricalPaid ? costPaise : 0,
                paymentStatus: task.paymentStatus || 'pending',
                breakdown
            });
        });

        return entries;
    }

    // Compute all-time earned wages, historical paid flag totals, and historical history items for a single memberId
    function computeMemberAllTimeWageStats(memberId, tasks = trackerTasks, membersList = trackerMembers) {
        const VALID_CATEGORIES = ['production', 'delivery', 'meeting', 'others'];
        const memberTasks = (tasks || []).filter(t => {
            if (!VALID_CATEGORIES.includes((t.wageCategory || '').toLowerCase())) return false;
            const res = resolveTaskMemberId(t, membersList);
            return res.status === 'matched' && res.memberId === memberId;
        });

        const entries = buildWageEntries(memberTasks, membersList);
        let earnedPaise = 0;
        let historicalPaidPaise = 0;
        const historicalPaidItems = [];

        entries.forEach(entry => {
            earnedPaise += entry.effectiveCostPaise || 0;
            if ((entry.historicalPaidPaise || 0) > 0) {
                historicalPaidPaise += entry.historicalPaidPaise;
                historicalPaidItems.push({
                    id: `hist_${entry.taskIds.join('_')}`,
                    memberId,
                    kind: 'historicalWagePaid',
                    amountPaise: entry.historicalPaidPaise,
                    date: entry.localDateKey || formatLocalIsoDate(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()),
                    method: 'Historical Task Flag',
                    note: `${entry.breakdown} (original payment date/amount not recorded)`,
                    createdAt: entry._logicalDate || 0,
                    isHistorical: true
                });
            }
        });

        return { earnedPaise, historicalPaidPaise, historicalPaidItems };
    }

    // Compute all three category balances + total owed (in paise) for a specific memberId
    function computeMemberBalancesPaise(memberId, tasks = trackerTasks, membersList = trackerMembers, totalsById = memberPaymentTotalsById) {
        const wageStats = computeMemberAllTimeWageStats(memberId, tasks, membersList);
        const totals = (totalsById && totalsById[memberId]) || {};
        const wagesAdjPaise = Number(totals.wagesPaise) || 0; // negative cumulative adjustment from wagePayment
        const loansDuePaise = Number(totals.loansPaise) || 0;
        const expensesDuePaise = Number(totals.expensesPaise) || 0;
        const newWagePaymentsPaise = -wagesAdjPaise;
        const totalWagesPaidPaise = wageStats.historicalPaidPaise + newWagePaymentsPaise;
        const wagesDuePaise = wageStats.earnedPaise - wageStats.historicalPaidPaise + wagesAdjPaise;
        const totalOwedPaise = wagesDuePaise + loansDuePaise + expensesDuePaise;

        return {
            earnedPaise: wageStats.earnedPaise,
            historicalPaidPaise: wageStats.historicalPaidPaise,
            newWagePaymentsPaise,
            totalWagesPaidPaise,
            wagesDuePaise,
            loansDuePaise,
            expensesDuePaise,
            totalOwedPaise,
            historicalPaidItems: wageStats.historicalPaidItems
        };
    }

    const MAX_ITEMS_PER_SETTLEMENT = 50;
    const VALID_EXPENSE_CATEGORIES = ['rickshaw', 'fuel', 'water', 'materials', 'other'];
    const VALID_EXPENSE_PAYERS = ['member', 'business_cash', 'existing_loan', 'mixed'];

    // Build open payable items for a member & category ('wage', 'expense', 'loan'), ordered oldest effective date first with stable ID tie-break
    function computeOpenSettlementItems(memberId, category, tasks = trackerTasks, membersList = trackerMembers, transactions = memberTransactions) {
        if (!memberId) return [];
        const activeTxs = (transactions || []).filter(tx => tx.memberId === memberId && !tx.reversedByEventId && tx.kind !== 'reversal');

        // Sum allocated amounts per itemId from active settlement receipts
        const allocatedByItem = {};
        activeTxs.forEach(tx => {
            if (Array.isArray(tx.allocations)) {
                tx.allocations.forEach(a => {
                    if (a && a.itemId) {
                        allocatedByItem[a.itemId] = (allocatedByItem[a.itemId] || 0) + (Number(a.amountPaise) || 0);
                    }
                });
            }
        });

        const items = [];
        if (category === 'wage') {
            const VALID_CATEGORIES = ['production', 'delivery', 'meeting', 'others'];
            const memberTasks = (tasks || []).filter(t => {
                if (!VALID_CATEGORIES.includes((t.wageCategory || '').toLowerCase())) return false;
                const res = resolveTaskMemberId(t, membersList);
                return res.status === 'matched' && res.memberId === memberId;
            });
            const entries = buildWageEntries(memberTasks, membersList);
            entries.forEach(entry => {
                const earnedPaise = entry.effectiveCostPaise || 0;
                const histPaidPaise = entry.historicalPaidPaise || 0;
                if (earnedPaise <= 0) return;
                const itemId = entry.wageCategory === 'production'
                    ? `wage_prod_${memberId}_${entry.localDateKey}`
                    : `wage_task_${entry.taskIds[0]}`;
                const allocatedPaise = histPaidPaise + (allocatedByItem[itemId] || 0);
                const remainingPaise = Math.max(0, earnedPaise - allocatedPaise);
                if (remainingPaise > 0) {
                    items.push({
                        itemId,
                        kind: 'wage',
                        sourceKey: entry.taskIds.join(','),
                        workDate: entry.localDateKey || '',
                        dateLabel: entry.dateStr || entry.localDateKey || '',
                        description: entry.breakdown || entry.wageCategory,
                        earnedPaise,
                        allocatedPaise,
                        remainingPaise
                    });
                }
            });
        } else if (category === 'expense') {
            activeTxs.filter(tx => tx.kind === 'expense' || (tx.kind === 'adjustment' && Number(tx.expenseDeltaPaise) > 0)).forEach(tx => {
                const payablePaise = tx.kind === 'adjustment'
                    ? Number(tx.expenseDeltaPaise) || 0
                    : (tx.payablePaise !== undefined
                        ? Number(tx.payablePaise) || 0
                        : (tx.payer === 'business_cash' || tx.payer === 'existing_loan' ? 0 : (Number(tx.amountPaise) || 0)));
                if (payablePaise <= 0) return;
                const itemId = `exp_${tx.id}`;
                const allocatedPaise = allocatedByItem[itemId] || 0;
                const remainingPaise = Math.max(0, payablePaise - allocatedPaise);
                if (remainingPaise > 0) {
                    items.push({
                        itemId,
                        kind: 'expense',
                        sourceKey: tx.id,
                        workDate: tx.date || '',
                        dateLabel: tx.date || '',
                        description: tx.kind === 'adjustment'
                            ? (tx.note || 'Approved reimbursement adjustment')
                            : `${tx.category || 'expense'}${tx.note ? ` — ${tx.note}` : ''}`,
                        earnedPaise: payablePaise,
                        allocatedPaise,
                        remainingPaise
                    });
                }
            });
        } else if (category === 'loan') {
            activeTxs.filter(tx => tx.kind === 'loan' || (tx.kind === 'adjustment' && Number(tx.loanDeltaPaise) > 0)).forEach(tx => {
                const loanPaise = tx.kind === 'adjustment' ? (Number(tx.loanDeltaPaise) || 0) : (Number(tx.amountPaise) || 0);
                if (loanPaise <= 0) return;
                const itemId = `loan_${tx.id}`;
                const allocatedPaise = allocatedByItem[itemId] || 0;
                const remainingPaise = Math.max(0, loanPaise - allocatedPaise);
                if (remainingPaise > 0) {
                    items.push({
                        itemId,
                        kind: 'loan',
                        sourceKey: tx.id,
                        workDate: tx.date || '',
                        dateLabel: tx.date || '',
                        description: tx.note || 'Member loan',
                        earnedPaise: loanPaise,
                        allocatedPaise,
                        remainingPaise
                    });
                }
            });
        }

        // Oldest work/expense date first with stable itemId tie-break
        items.sort((a, b) => {
            const dCmp = String(a.workDate || '').localeCompare(String(b.workDate || ''));
            if (dCmp !== 0) return dCmp;
            return String(a.itemId).localeCompare(String(b.itemId));
        });
        return items;
    }

    // Allocate a payment amount oldest-first across open items (or against one specific targetItemId)
    function allocatePaymentOldestFirst(openItems, amountPaise, targetItemId = '') {
        if (!Number.isInteger(amountPaise) || amountPaise <= 0) {
            return { allocations: [], remainingUnallocatedPaise: 0 };
        }
        const candidates = targetItemId
            ? openItems.filter(it => it.itemId === targetItemId)
            : openItems;

        const allocations = [];
        let left = amountPaise;

        for (let i = 0; i < candidates.length && left > 0; i++) {
            const item = candidates[i];
            if (item.remainingPaise <= 0) continue;
            if (allocations.length >= MAX_ITEMS_PER_SETTLEMENT) {
                throw new Error(`Payment spans more than ${MAX_ITEMS_PER_SETTLEMENT} open items. Please settle in smaller batches or select a specific item.`);
            }
            const take = Math.min(left, item.remainingPaise);
            allocations.push({
                itemId: item.itemId,
                sourceKey: item.sourceKey,
                workDate: item.workDate,
                description: item.description,
                amountPaise: take
            });
            left -= take;
        }

        return { allocations, remainingUnallocatedPaise: left };
    }

    // Atomically write a member_transactions receipt + update member_payment_totals/{memberId} with item allocation, snapshots & idempotency
    async function recordMemberTransaction({
        memberId,
        kind,
        amountPaise,
        date,
        method,
        note = '',
        draftId,
        category = 'other',
        payer = 'member',
        businessPaidPaise = 0,
        taskId = '',
        targetItemId = '',
        operatorUid = '',
        firestore = db,
        tasksSnapshot = trackerTasks,
        membersSnapshot = trackerMembers,
        transactionsSnapshot = memberTransactions
    }) {
        if (!memberId) throw new Error('Please select a member.');
        if (!VALID_TRANSACTION_KINDS.includes(kind)) throw new Error('Invalid transaction type.');
        if (!Number.isInteger(amountPaise) || amountPaise <= 0) {
            throw new Error('Enter a valid amount greater than ₹0.');
        }
        if (!date) throw new Error('Please select a transaction date.');
        if (!method) throw new Error('Please select a payment method.');

        const safeCategory = VALID_EXPENSE_CATEGORIES.includes(category) ? category : 'other';
        const safePayer = VALID_EXPENSE_PAYERS.includes(payer) ? payer : 'member';
        const safeBusinessPaise = Number.isInteger(businessPaidPaise) && businessPaidPaise > 0 ? businessPaidPaise : 0;

        const txCol = firestore.collection('member_transactions');
        const totalsRef = firestore.collection('member_payment_totals').doc(memberId);
        const txId = draftId || txCol.doc().id;
        const txRef = txCol.doc(txId);

        const wageStats = computeMemberAllTimeWageStats(memberId, tasksSnapshot, membersSnapshot);

        return firestore.runTransaction(async (tx) => {
            // Read receipt first for idempotency & conflict check
            const existingTxSnap = await tx.get(txRef);
            if (existingTxSnap && existingTxSnap.exists) {
                const prev = existingTxSnap.data() || {};
                if (prev.memberId === memberId && prev.kind === kind && Number(prev.amountPaise) === amountPaise && String(prev.date || '') === String(date || '')) {
                    return { status: 'duplicate', id: txId, receipt: prev };
                }
                throw new Error('Conflicting reuse of transaction request ID. Please refresh and retry.');
            }

            const totalsSnap = await tx.get(totalsRef);
            const cur = (totalsSnap && totalsSnap.exists && totalsSnap.data()) ? totalsSnap.data() : {};
            const curWagesAdj = Number(cur.wagesPaise) || 0;
            const curLoans = Number(cur.loansPaise) || 0;
            const curExpenses = Number(cur.expensesPaise) || 0;
            const beforeSnapshots = buildFourWaySnapshots(curWagesAdj, curExpenses, curLoans, wageStats);

            let nextWagesAdj = curWagesAdj;
            let nextLoans = curLoans;
            let nextExpenses = curExpenses;
            let wageDeltaPaise = 0;
            let expenseDeltaPaise = 0;
            let loanDeltaPaise = 0;
            let beforePaise = 0;
            let afterPaise = 0;
            let allocations = [];
            let payablePaise = amountPaise;
            let totalCostPaise = amountPaise;

            if (kind === 'wagePayment') {
                const curWagesDue = beforeSnapshots.wagesDuePaise;
                if (amountPaise > curWagesDue) {
                    throw new Error(`Wage payment (${formatRupeesFromPaise(amountPaise)}) exceeds wages due (${formatRupeesFromPaise(Math.max(0, curWagesDue))}). Refresh if tasks changed.`);
                }
                const openWageItems = computeOpenSettlementItems(memberId, 'wage', tasksSnapshot, membersSnapshot, transactionsSnapshot);
                const openTotal = openWageItems.reduce((s, it) => s + it.remainingPaise, 0);
                if (openTotal >= amountPaise) {
                    const allocRes = allocatePaymentOldestFirst(openWageItems, amountPaise, targetItemId);
                    if (targetItemId && allocRes.remainingUnallocatedPaise > 0) {
                        throw new Error('Selected wage item has less remaining balance than entered. Refresh and try again.');
                    }
                    allocations = allocRes.allocations;
                }
                beforePaise = curWagesDue;
                afterPaise = curWagesDue - amountPaise;
                wageDeltaPaise = -amountPaise;
                nextWagesAdj = curWagesAdj - amountPaise;
            } else if (kind === 'loan') {
                beforePaise = curLoans;
                afterPaise = curLoans + amountPaise;
                loanDeltaPaise = amountPaise;
                nextLoans = curLoans + amountPaise;
            } else if (kind === 'loanPayment') {
                if (amountPaise > curLoans) {
                    throw new Error(`Loan repayment (${formatRupeesFromPaise(amountPaise)}) exceeds loan due (${formatRupeesFromPaise(Math.max(0, curLoans))}).`);
                }
                const openLoanItems = computeOpenSettlementItems(memberId, 'loan', tasksSnapshot, membersSnapshot, transactionsSnapshot);
                const openTotal = openLoanItems.reduce((s, it) => s + it.remainingPaise, 0);
                if (openTotal >= amountPaise) {
                    const allocRes = allocatePaymentOldestFirst(openLoanItems, amountPaise, targetItemId);
                    if (targetItemId && allocRes.remainingUnallocatedPaise > 0) {
                        throw new Error('Selected loan item has less remaining balance than entered.');
                    }
                    allocations = allocRes.allocations;
                }
                beforePaise = curLoans;
                afterPaise = curLoans - amountPaise;
                loanDeltaPaise = -amountPaise;
                nextLoans = curLoans - amountPaise;
            } else if (kind === 'expense') {
                if (safePayer === 'business_cash' || safePayer === 'existing_loan') {
                    payablePaise = 0;
                    totalCostPaise = amountPaise;
                    expenseDeltaPaise = 0;
                    beforePaise = curExpenses;
                    afterPaise = curExpenses;
                } else if (safePayer === 'mixed') {
                    payablePaise = amountPaise;
                    totalCostPaise = amountPaise + safeBusinessPaise;
                    expenseDeltaPaise = amountPaise;
                    beforePaise = curExpenses;
                    afterPaise = curExpenses + amountPaise;
                    nextExpenses = curExpenses + amountPaise;
                } else {
                    payablePaise = amountPaise;
                    totalCostPaise = amountPaise;
                    expenseDeltaPaise = amountPaise;
                    beforePaise = curExpenses;
                    afterPaise = curExpenses + amountPaise;
                    nextExpenses = curExpenses + amountPaise;
                }
            } else if (kind === 'expensePayment') {
                if (amountPaise > curExpenses) {
                    throw new Error(`Expense reimbursement (${formatRupeesFromPaise(amountPaise)}) exceeds expenses due (${formatRupeesFromPaise(Math.max(0, curExpenses))}).`);
                }
                const openExpItems = computeOpenSettlementItems(memberId, 'expense', tasksSnapshot, membersSnapshot, transactionsSnapshot);
                const openTotal = openExpItems.reduce((s, it) => s + it.remainingPaise, 0);
                if (openTotal >= amountPaise) {
                    const allocRes = allocatePaymentOldestFirst(openExpItems, amountPaise, targetItemId);
                    if (targetItemId && allocRes.remainingUnallocatedPaise > 0) {
                        throw new Error('Selected expense item has less remaining balance than entered.');
                    }
                    allocations = allocRes.allocations;
                }
                beforePaise = curExpenses;
                afterPaise = curExpenses - amountPaise;
                expenseDeltaPaise = -amountPaise;
                nextExpenses = curExpenses - amountPaise;
            }

            const afterSnapshots = buildFourWaySnapshots(nextWagesAdj, nextExpenses, nextLoans, wageStats);
            const settlementCatMap = {
                wagePayment: 'Wages',
                expensePayment: 'Approved reimbursement',
                loanPayment: 'Loan repayment',
                expense: 'Expense',
                loan: 'Loan'
            };
            const targetDueAfter = kind === 'wagePayment'
                ? afterSnapshots.wagesDuePaise
                : (kind === 'expensePayment' ? afterSnapshots.expensesDuePaise : afterSnapshots.loansDuePaise);
            const wageStatus = afterSnapshots.wagesDuePaise <= 0
                ? 'Cleared'
                : (kind === 'wagePayment' || targetDueAfter > 0 ? 'Partly paid' : 'Unpaid');

            const nowTs = Date.now();
            const cleanRef = String(note || '').trim();
            const receipt = {
                memberId,
                requestId: txId,
                kind,
                settlementCategory: settlementCatMap[kind] || kind,
                amountPaise,
                payablePaise,
                totalCostPaise,
                wageDeltaPaise,
                expenseDeltaPaise,
                loanDeltaPaise,
                beforePaise,
                afterPaise,
                beforeSnapshots,
                afterSnapshots,
                wageStatus,
                allocations,
                date,
                paymentDate: date,
                method,
                note: cleanRef,
                reference: cleanRef,
                operatorUid: operatorUid || (typeof currentUser === 'string' ? currentUser : '') || 'operator',
                createdAt: nowTs
            };
            if (kind === 'expense') {
                receipt.category = safeCategory;
                receipt.payer = safePayer;
                receipt.memberPaidPaise = payablePaise;
                receipt.businessPaidPaise = safePayer === 'business_cash' || safePayer === 'existing_loan' ? totalCostPaise : safeBusinessPaise;
                if (taskId) receipt.taskId = taskId;
            }

            tx.set(txRef, receipt);
            const totalsUpdate = {
                memberId,
                wagesPaise: nextWagesAdj,
                loansPaise: nextLoans,
                expensesPaise: nextExpenses,
                updatedAt: nowTs
            };
            if (kind === 'wagePayment' || kind === 'loanPayment' || kind === 'expensePayment') {
                totalsUpdate.lastPaymentDate = date;
                totalsUpdate.lastPaymentAmountPaise = amountPaise;
            }
            tx.set(totalsRef, totalsUpdate, { merge: true });

            return {
                status: 'created',
                id: txId,
                receipt: { id: txId, ...receipt },
                totals: { wagesPaise: nextWagesAdj, loansPaise: nextLoans, expensesPaise: nextExpenses }
            };
        });
    }

    // Inline balance edit saved as an immutable adjustment event with full before/after snapshots
    async function recordMemberBalanceAdjustment({
        memberId,
        targetCategory,
        targetBalancePaise,
        date,
        note = '',
        draftId,
        operatorUid = '',
        firestore = db,
        tasksSnapshot = trackerTasks,
        membersSnapshot = trackerMembers
    }) {
        if (!memberId) throw new Error('Please select an employee.');
        if (!['wage', 'expense', 'loan'].includes(targetCategory)) {
            throw new Error('Invalid adjustment category.');
        }
        if (!Number.isInteger(targetBalancePaise) || targetBalancePaise < 0) {
            throw new Error('Adjusted balance must be ₹0 or greater.');
        }
        const adjDate = date || (() => {
            const t = new Date();
            return formatLocalIsoDate(t.getFullYear(), t.getMonth(), t.getDate());
        })();
        const txCol = firestore.collection('member_transactions');
        const totalsRef = firestore.collection('member_payment_totals').doc(memberId);
        const txId = draftId || txCol.doc().id;
        const txRef = txCol.doc(txId);
        const wageStats = computeMemberAllTimeWageStats(memberId, tasksSnapshot, membersSnapshot);

        return firestore.runTransaction(async (tx) => {
            const existingSnap = await tx.get(txRef);
            if (existingSnap && existingSnap.exists) {
                const prev = existingSnap.data() || {};
                if (prev.memberId === memberId && prev.kind === 'adjustment' && prev.targetCategory === targetCategory) {
                    return { status: 'duplicate', id: txId, receipt: { id: txId, ...prev } };
                }
                throw new Error('Conflicting reuse of adjustment request ID.');
            }

            const totalsSnap = await tx.get(totalsRef);
            const cur = (totalsSnap && totalsSnap.exists && totalsSnap.data()) ? totalsSnap.data() : {};
            const curWagesAdj = Number(cur.wagesPaise) || 0;
            const curLoans = Number(cur.loansPaise) || 0;
            const curExpenses = Number(cur.expensesPaise) || 0;
            const beforeSnapshots = buildFourWaySnapshots(curWagesAdj, curExpenses, curLoans, wageStats);

            const curCatBalance = targetCategory === 'wage'
                ? beforeSnapshots.wagesDuePaise
                : (targetCategory === 'expense' ? beforeSnapshots.expensesDuePaise : beforeSnapshots.loansDuePaise);
            const deltaPaise = targetBalancePaise - curCatBalance;
            if (deltaPaise === 0) {
                return { status: 'noop', id: null };
            }

            let nextWagesAdj = curWagesAdj;
            let nextExpenses = curExpenses;
            let nextLoans = curLoans;
            let wageDeltaPaise = 0;
            let expenseDeltaPaise = 0;
            let loanDeltaPaise = 0;

            if (targetCategory === 'wage') {
                wageDeltaPaise = deltaPaise;
                nextWagesAdj = curWagesAdj + deltaPaise;
            } else if (targetCategory === 'expense') {
                expenseDeltaPaise = deltaPaise;
                nextExpenses = curExpenses + deltaPaise;
            } else {
                loanDeltaPaise = deltaPaise;
                nextLoans = curLoans + deltaPaise;
            }

            const afterSnapshots = buildFourWaySnapshots(nextWagesAdj, nextExpenses, nextLoans, wageStats);
            const catLabel = targetCategory === 'wage'
                ? 'Wages due'
                : (targetCategory === 'expense' ? 'Reimbursements due' : 'Loan due');
            const nowTs = Date.now();
            const cleanRef = String(note || `Inline ${catLabel} adjustment`).trim();
            const receipt = {
                memberId,
                requestId: txId,
                kind: 'adjustment',
                targetCategory,
                settlementCategory: `${catLabel} Adjustment`,
                amountPaise: Math.abs(deltaPaise),
                wageDeltaPaise,
                expenseDeltaPaise,
                loanDeltaPaise,
                beforePaise: curCatBalance,
                afterPaise: targetBalancePaise,
                beforeSnapshots,
                afterSnapshots,
                wageStatus: afterSnapshots.wagesDuePaise <= 0 ? 'Cleared' : 'Partly paid',
                allocations: [],
                date: adjDate,
                paymentDate: adjDate,
                method: 'Adjustment',
                note: cleanRef,
                reference: cleanRef,
                operatorUid: operatorUid || (typeof currentUser === 'string' ? currentUser : '') || 'operator',
                createdAt: nowTs
            };

            tx.set(txRef, receipt);
            tx.set(totalsRef, {
                memberId,
                wagesPaise: nextWagesAdj,
                loansPaise: nextLoans,
                expensesPaise: nextExpenses,
                updatedAt: nowTs
            }, { merge: true });

            return {
                status: 'created',
                id: txId,
                receipt: { id: txId, ...receipt },
                totals: { wagesPaise: nextWagesAdj, loansPaise: nextLoans, expensesPaise: nextExpenses }
            };
        });
    }

    // Linked reversal for correcting a posted receipt without erasing original history
    async function reverseMemberTransaction({
        memberId,
        originalTxId,
        reason = 'Linked reversal correction',
        draftReversalId,
        operatorUid = '',
        firestore = db,
        tasksSnapshot = trackerTasks,
        membersSnapshot = trackerMembers
    }) {
        if (!memberId || !originalTxId) throw new Error('Missing receipt to reverse.');
        const txCol = firestore.collection('member_transactions');
        const originalRef = txCol.doc(originalTxId);
        const revId = draftReversalId || `rev_${originalTxId}`;
        const reversalRef = txCol.doc(revId);
        const totalsRef = firestore.collection('member_payment_totals').doc(memberId);
        const wageStats = computeMemberAllTimeWageStats(memberId, tasksSnapshot, membersSnapshot);

        return firestore.runTransaction(async (tx) => {
            const existingRevSnap = await tx.get(reversalRef);
            if (existingRevSnap && existingRevSnap.exists) {
                return { status: 'duplicate', id: revId };
            }

            const origSnap = await tx.get(originalRef);
            if (!origSnap || !origSnap.exists) throw new Error('Original receipt not found.');
            const orig = origSnap.data() || {};
            if (orig.memberId !== memberId) throw new Error('Receipt does not belong to selected member.');
            if (orig.kind === 'reversal' || orig.reversesEventId) throw new Error('Cannot reverse a reversal entry.');
            if (orig.reversedByEventId) throw new Error('Receipt has already been reversed.');

            const totalsSnap = await tx.get(totalsRef);
            const cur = (totalsSnap && totalsSnap.exists && totalsSnap.data()) ? totalsSnap.data() : {};
            const curWagesAdj = Number(cur.wagesPaise) || 0;
            const curLoans = Number(cur.loansPaise) || 0;
            const curExpenses = Number(cur.expensesPaise) || 0;
            const beforeSnapshots = buildFourWaySnapshots(curWagesAdj, curExpenses, curLoans, wageStats);

            // Compute inverse deltas from the original receipt
            const origWageDelta = orig.wageDeltaPaise !== undefined
                ? Number(orig.wageDeltaPaise) || 0
                : (orig.kind === 'wagePayment' ? -(Number(orig.amountPaise) || 0) : 0);
            const origLoanDelta = orig.loanDeltaPaise !== undefined
                ? Number(orig.loanDeltaPaise) || 0
                : (orig.kind === 'loan' ? (Number(orig.amountPaise) || 0) : (orig.kind === 'loanPayment' ? -(Number(orig.amountPaise) || 0) : 0));
            const origExpDelta = orig.expenseDeltaPaise !== undefined
                ? Number(orig.expenseDeltaPaise) || 0
                : (orig.kind === 'expense'
                    ? (orig.payer === 'business_cash' || orig.payer === 'existing_loan' ? 0 : (Number(orig.amountPaise) || 0))
                    : (orig.kind === 'expensePayment' ? -(Number(orig.amountPaise) || 0) : 0));

            const nextWagesAdj = curWagesAdj - origWageDelta;
            const nextLoans = curLoans - origLoanDelta;
            const nextExpenses = curExpenses - origExpDelta;
            const afterSnapshots = buildFourWaySnapshots(nextWagesAdj, nextExpenses, nextLoans, wageStats);

            const today = new Date();
            const revDate = formatLocalIsoDate(today.getFullYear(), today.getMonth(), today.getDate());
            const nowTs = Date.now();
            const cleanReason = `${String(reason || 'Linked reversal').trim()} (reverses ${orig.date || originalTxId})`;

            const revReceipt = {
                memberId,
                requestId: revId,
                kind: 'reversal',
                settlementCategory: 'Linked Reversal',
                reversesEventId: originalTxId,
                reversedKind: orig.kind,
                amountPaise: Number(orig.amountPaise) || 0,
                wageDeltaPaise: -origWageDelta,
                expenseDeltaPaise: -origExpDelta,
                loanDeltaPaise: -origLoanDelta,
                beforeSnapshots,
                afterSnapshots,
                wageStatus: afterSnapshots.wagesDuePaise <= 0 ? 'Cleared' : 'Partly paid',
                allocations: [],
                date: revDate,
                paymentDate: revDate,
                method: orig.method || 'Adjustment',
                note: cleanReason,
                reference: cleanReason,
                operatorUid: operatorUid || (typeof currentUser === 'string' ? currentUser : '') || 'operator',
                createdAt: nowTs
            };

            tx.set(reversalRef, revReceipt);
            tx.update(originalRef, { reversedByEventId: revId });
            tx.set(totalsRef, {
                memberId,
                wagesPaise: nextWagesAdj,
                loansPaise: nextLoans,
                expensesPaise: nextExpenses,
                updatedAt: nowTs
            }, { merge: true });

            return {
                status: 'reversed',
                id: revId,
                receipt: { id: revId, ...revReceipt },
                totals: { wagesPaise: nextWagesAdj, loansPaise: nextLoans, expensesPaise: nextExpenses }
            };
        });
    }

    // Helper: Filter tasks by period key ('all', 'this_year', 'upcoming', or 'YYYY-M')
    function filterTasksByPeriod(tasks, periodKey) {
        if (!periodKey || periodKey === 'all') return tasks;
        const today = new Date();
        if (periodKey === 'this_year') {
            const startOfYear = new Date(today.getFullYear(), 0, 1).getTime();
            const endOfYear = new Date(today.getFullYear(), 11, 31, 23, 59, 59, 999).getTime();
            return tasks.filter(t => {
                const ts = t._logicalDate || getTaskLogicalDate(t);
                return ts >= startOfYear && ts <= endOfYear;
            });
        }
        if (periodKey === 'upcoming') {
            const endOfCurrentMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0, 23, 59, 59, 999).getTime();
            return tasks.filter(t => (t._logicalDate || getTaskLogicalDate(t)) > endOfCurrentMonth);
        }
        const [yearStr, monthStr] = periodKey.split('-');
        const y = parseInt(yearStr, 10);
        const m = parseInt(monthStr, 10);
        const startOfMonth = new Date(y, m, 1).getTime();
        const endOfMonth = new Date(y, m + 1, 0, 23, 59, 59, 999).getTime();
        return tasks.filter(t => {
            const ts = t._logicalDate || getTaskLogicalDate(t);
            return ts >= startOfMonth && ts <= endOfMonth;
        });
    }

    // Removed seedDefaultDates logic since dates are now auto-generated by month.
    const _now = new Date();
    let viewYear = _now.getFullYear();
    let viewMonth = _now.getMonth(); // 0-indexed

    const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December'];

    function generateMonthDates() {
        trackerDates = [];
        const daysOfWeek = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
        const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

        for (let day = 1; day <= daysInMonth; day++) {
            const targetDate = new Date(viewYear, viewMonth, day);
            const dateStr = `${daysOfWeek[targetDate.getDay()]} ${day}`;
            trackerDates.push({
                id: `date_${viewYear}_${viewMonth}_${day}`,
                dateStr: dateStr,
                order: day,
                timestamp: targetDate.getTime()
            });
        }

        // Update the label, tracker title, and disable Next Month button when at current month
        const label = document.getElementById('dateRangeLabel');
        if (label) {
            label.textContent = `${MONTH_NAMES[viewMonth]} ${viewYear}`;
        }
        const monthTitle = document.getElementById('trackerMonthTitle');
        if (monthTitle) {
            monthTitle.textContent = MONTH_NAMES[viewMonth];
        }
        const nextBtn = document.getElementById('nextMonthBtn');
        if (nextBtn) {
            const today = new Date();
            const isAtOrAfterCurrentMonth = viewYear > today.getFullYear() || (viewYear === today.getFullYear() && viewMonth >= today.getMonth());
            nextBtn.disabled = isAtOrAfterCurrentMonth;
            nextBtn.style.opacity = isAtOrAfterCurrentMonth ? '0.4' : '';
            nextBtn.style.cursor = isAtOrAfterCurrentMonth ? 'not-allowed' : '';
            nextBtn.title = isAtOrAfterCurrentMonth ? 'Cannot navigate to future months' : 'Next Month';
        }

        // Reset day filter when month changes so no stale day stays selected
        selectedDayFilter = 'all';
        const dayFilterEl = document.getElementById('dayFilter');
        if (dayFilterEl) dayFilterEl.value = 'all';

        updateTrackerDropdowns();
        updateDayFilterDropdown();
        renderCalendarGrid();
    }

    generateMonthDates();

    // Listen to Database
    db.collection('tracker_members').orderBy('createdAt', 'asc').onSnapshot(snap => {
        trackerMembers = [];
        snap.forEach(doc => {
            trackerMembers.push({ id: doc.id, ...doc.data() });
        });
        updateTrackerDropdowns();
        updateMemberFilterDropdown();
        renderCalendarGrid();
        renderTrackerSummaryMetrics();
        renderComparisonChart();
        renderRecentLogs();
        renderWagesTable();
        renderMemberPaymentsSection();
    });

    // No tracker_dates listener; dates are generated in memory based on month selection

    db.collection('tracker_tasks').orderBy('createdAt', 'desc').onSnapshot(snap => {
        trackerTasks = [];
        snap.forEach(doc => {
            const data = doc.data();
            const t = { id: doc.id, ...data };
            t._logicalDate = getTaskLogicalDate(t);
            t._calculatedCost = getTaskCalculatedCost(t);
            trackerTasks.push(t);
        });
        populateMonthFilters();
        renderCalendarGrid();
        renderTrackerSummaryMetrics();
        renderComparisonChart();
        renderRecentLogs();
        renderWagesTable();
        renderMemberPaymentsSection();
    });

    db.collection('member_payment_totals').onSnapshot(snap => {
        memberPaymentTotalsById = {};
        snap.forEach(doc => {
            memberPaymentTotalsById[doc.id] = doc.data();
        });
        renderWagesTable();
        renderMemberPaymentsSection();
    }, err => {
        console.warn('member_payment_totals listener notice:', err);
    });

    db.collection('member_transactions').orderBy('createdAt', 'desc').onSnapshot(snap => {
        memberTransactions = [];
        snap.forEach(doc => {
            memberTransactions.push({ id: doc.id, ...doc.data() });
        });
        renderMemberPaymentsSection();
    }, err => {
        console.warn('member_transactions listener notice:', err);
    });

    // Populate dropdown fields
    function updateTrackerDropdowns() {
        const memberSelect = document.getElementById('taskMemberSelect');
        const dateSelect = document.getElementById('taskDateSelect');
        const paymentMemberSelect = document.getElementById('memberPaymentMemberSelect');
        if (memberSelect) {
            const prevVal = memberSelect.value;
            memberSelect.innerHTML = '<option value="">Select Member...</option>';
            trackerMembers.forEach(m => {
                const label = formatMemberOptionLabel(m, trackerMembers);
                memberSelect.innerHTML += `<option value="${escapeHtml(m.id)}" data-member-name="${escapeHtml(m.name)}">${escapeHtml(label)}</option>`;
            });
            if (prevVal && trackerMembers.some(m => m.id === prevVal)) {
                memberSelect.value = prevVal;
            }
        }
        if (dateSelect) {
            dateSelect.innerHTML = '<option value="">Select Date Row...</option>';
            trackerDates.forEach(d => {
                dateSelect.innerHTML += `<option value="${escapeHtml(d.dateStr)}">${escapeHtml(d.dateStr)}</option>`;
            });
        }
        if (paymentMemberSelect) {
            const prevPayId = selectedPaymentMemberId || paymentMemberSelect.value;
            paymentMemberSelect.innerHTML = '<option value="">Select Member...</option>';
            trackerMembers.forEach(m => {
                const label = formatMemberOptionLabel(m, trackerMembers);
                paymentMemberSelect.innerHTML += `<option value="${escapeHtml(m.id)}">${escapeHtml(label)}</option>`;
            });
            if (prevPayId && trackerMembers.some(m => m.id === prevPayId)) {
                paymentMemberSelect.value = prevPayId;
                selectedPaymentMemberId = prevPayId;
            } else if (trackerMembers.length > 0) {
                paymentMemberSelect.value = trackerMembers[0].id;
                selectedPaymentMemberId = trackerMembers[0].id;
            } else {
                selectedPaymentMemberId = '';
            }
        }
    }

    function updateDayFilterDropdown() {
        const filter = document.getElementById('dayFilter');
        if (!filter) return;
        
        const currentValue = filter.value;
        filter.innerHTML = '<option value="all">All Days</option>';
        trackerDates.forEach(d => {
            filter.innerHTML += `<option value="${d.dateStr}">${d.dateStr}</option>`;
        });
        
        filter.value = Array.from(filter.options).some(o => o.value === currentValue) ? currentValue : 'all';
        updateMemberFilterDropdown();
    }

    // Filter Triggers (state variables declared above generateMonthDates)

    function populateMonthFilters() {
        const wageFilter = document.getElementById('wagePeriodFilter');
        const wagesFilter = document.getElementById('wagesPeriodFilter');
        const compFilter = document.getElementById('comparisonPeriodFilter');
        
        const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const today = new Date();
        const currentYear = today.getFullYear();
        const currentMonth = today.getMonth();
        
        let optionsHtml = '<option value="all">All Time</option>';
        optionsHtml += `<option value="this_year">This Year (${currentYear})</option>`;
        
        // Collect unique months up to the current month (never render future month tabs prematurely)
        const loggedMonthsMap = new Map();
        let hasUpcomingTasks = false;
        trackerTasks.forEach(t => {
            if (t._logicalDate) {
                const dateObj = new Date(t._logicalDate);
                const y = dateObj.getFullYear();
                const m = dateObj.getMonth();
                if (y > currentYear || (y === currentYear && m > currentMonth)) {
                    hasUpcomingTasks = true;
                    return;
                }
                const key = `${y}-${m}`;
                if (!loggedMonthsMap.has(key)) {
                    loggedMonthsMap.set(key, { y, m, key, label: `${monthNames[m]} ${y}` });
                }
            }
        });

        // Convert map values to array and sort ascending chronologically (oldest to newest)
        const sortedLoggedMonths = Array.from(loggedMonthsMap.values()).sort((a, b) => {
            if (a.y !== b.y) return a.y - b.y;
            return a.m - b.m;
        });

        sortedLoggedMonths.forEach(item => {
            optionsHtml += `<option value="${item.key}">${item.label}</option>`;
        });

        if (hasUpcomingTasks) {
            optionsHtml += '<option value="upcoming">Upcoming / Scheduled</option>';
        }
        
        const prevWageVal = wageFilter ? wageFilter.value : selectedWagePeriodFilter;
        const prevWagesVal = wagesFilter ? wagesFilter.value : selectedWagesDashboardPeriodFilter;
        const prevCompVal = compFilter ? compFilter.value : selectedComparisonPeriodFilter;

        if (wageFilter) wageFilter.innerHTML = optionsHtml;
        if (wagesFilter) wagesFilter.innerHTML = optionsHtml;
        if (compFilter) compFilter.innerHTML = optionsHtml;
        
        const currentMonthKey = `${currentYear}-${currentMonth}`;
        const hasCurrentMonthInLogged = loggedMonthsMap.has(currentMonthKey);
        const validKeys = ['all', 'this_year', ...sortedLoggedMonths.map(i => i.key), ...(hasUpcomingTasks ? ['upcoming'] : [])];

        if (wageFilter) {
            if (validKeys.includes(prevWageVal)) {
                wageFilter.value = prevWageVal;
            } else if (hasCurrentMonthInLogged) {
                wageFilter.value = currentMonthKey;
            } else if (sortedLoggedMonths.length > 0) {
                wageFilter.value = sortedLoggedMonths[sortedLoggedMonths.length - 1].key;
            } else {
                wageFilter.value = 'all';
            }
            selectedWagePeriodFilter = wageFilter.value;
        }

        if (wagesFilter) {
            if (validKeys.includes(prevWagesVal)) {
                wagesFilter.value = prevWagesVal;
            } else if (hasCurrentMonthInLogged) {
                wagesFilter.value = currentMonthKey;
            } else if (sortedLoggedMonths.length > 0) {
                wagesFilter.value = sortedLoggedMonths[sortedLoggedMonths.length - 1].key;
            } else {
                wagesFilter.value = 'all';
            }
            selectedWagesDashboardPeriodFilter = wagesFilter.value;
        }

        if (compFilter) {
            if (validKeys.includes(prevCompVal)) {
                compFilter.value = prevCompVal;
            } else if (hasCurrentMonthInLogged) {
                compFilter.value = currentMonthKey;
            } else if (sortedLoggedMonths.length > 0) {
                compFilter.value = sortedLoggedMonths[sortedLoggedMonths.length - 1].key;
            } else {
                compFilter.value = 'all';
            }
            selectedComparisonPeriodFilter = compFilter.value;
        }
    }
    populateMonthFilters();

    function updateMemberFilterDropdown() {
        const filter = document.getElementById('memberFilter');
        const wagesMemberFilter = document.getElementById('wagesMemberFilter');
        
        let optionsHtml = '<option value="all">All Members</option>';
        trackerMembers.forEach(m => {
            const label = formatMemberOptionLabel(m, trackerMembers);
            optionsHtml += `<option value="${escapeHtml(m.id)}">${escapeHtml(label)}</option>`;
        });

        if (filter) {
            const currentValue = filter.value;
            filter.innerHTML = optionsHtml;
            filter.value = Array.from(filter.options).some(o => o.value === currentValue) ? currentValue : 'all';
            selectedMemberFilter = filter.value;
        }

        if (wagesMemberFilter) {
            const currentValue = wagesMemberFilter.value;
            wagesMemberFilter.innerHTML = optionsHtml;
            wagesMemberFilter.value = Array.from(wagesMemberFilter.options).some(o => o.value === currentValue) ? currentValue : 'all';
            selectedWagesDashboardMemberFilter = wagesMemberFilter.value;
        }
    }

    const dayFilter = document.getElementById('dayFilter');
    if (dayFilter) {
        dayFilter.addEventListener('change', (e) => {
            selectedDayFilter = e.target.value;
            renderCalendarGrid();
            renderTrackerSummaryMetrics();
            renderComparisonChart();
            renderRecentLogs();
        });
    }

    const memberFilter = document.getElementById('memberFilter');
    if (memberFilter) {
        memberFilter.addEventListener('change', (e) => {
            selectedMemberFilter = e.target.value;
            renderCalendarGrid();
            renderTrackerSummaryMetrics();
            renderComparisonChart();
            renderRecentLogs();
        });
    }

    const wagePeriodFilter = document.getElementById('wagePeriodFilter');
    if (wagePeriodFilter) {
        wagePeriodFilter.addEventListener('change', (e) => {
            selectedWagePeriodFilter = e.target.value;
            renderTrackerSummaryMetrics();
            renderRecentLogs();
        });
    }

    const comparisonPeriodFilter = document.getElementById('comparisonPeriodFilter');
    if (comparisonPeriodFilter) {
        comparisonPeriodFilter.addEventListener('change', (e) => {
            selectedComparisonPeriodFilter = e.target.value;
            renderComparisonChart();
        });
    }

    const wagesMemberFilter = document.getElementById('wagesMemberFilter');
    if (wagesMemberFilter) {
        wagesMemberFilter.addEventListener('change', (e) => {
            selectedWagesDashboardMemberFilter = e.target.value;
            renderWagesTable();
        });
    }

    const wagesPeriodFilter = document.getElementById('wagesPeriodFilter');
    if (wagesPeriodFilter) {
        wagesPeriodFilter.addEventListener('change', (e) => {
            selectedWagesDashboardPeriodFilter = e.target.value;
            renderWagesTable();
        });
    }

    const wagesHideZeroToggle = document.getElementById('wagesHideZeroToggle');
    if (wagesHideZeroToggle) {
        wagesHideZeroToggle.addEventListener('change', () => {
            renderWagesTable();
        });
    }

    // Month Navigation Buttons
    const prevMonthBtn = document.getElementById('prevMonthBtn');
    if (prevMonthBtn) {
        prevMonthBtn.addEventListener('click', () => {
            viewMonth -= 1;
            if (viewMonth < 0) { viewMonth = 11; viewYear -= 1; }
            generateMonthDates();
        });
    }

    const nextMonthBtn = document.getElementById('nextMonthBtn');
    if (nextMonthBtn) {
        nextMonthBtn.addEventListener('click', () => {
            const today = new Date();
            let nextM = viewMonth + 1;
            let nextY = viewYear;
            if (nextM > 11) { nextM = 0; nextY += 1; }
            if (nextY > today.getFullYear() || (nextY === today.getFullYear() && nextM > today.getMonth())) {
                return;
            }
            viewMonth = nextM;
            viewYear = nextY;
            generateMonthDates();
        });
    }

    const currentMonthBtn = document.getElementById('currentMonthBtn');
    if (currentMonthBtn) {
        currentMonthBtn.addEventListener('click', () => {
            const today = new Date();
            viewYear = today.getFullYear();
            viewMonth = today.getMonth();
            generateMonthDates();
        });
    }

    // Render Grid (NeatCrew Two-Axis Pinned Member/Date Matrix)
    const PASTEL_AVATAR_PALETTE = [
        { bg: '#E4D5F7', text: '#5D3594' }, // Lilac
        { bg: '#CFE3F7', text: '#1E588A' }, // Soft Blue
        { bg: '#C4EBE1', text: '#146E56' }, // Mint
        { bg: '#FDE4C3', text: '#8D5613' }, // Warm Peach
        { bg: '#FCD7E2', text: '#9B264E' }, // Soft Pink
        { bg: '#D3EBD7', text: '#21683E' }, // Sage Green
        { bg: '#E8E2D8', text: '#5C5144' }, // Warm Stone
        { bg: '#DFE7FB', text: '#2E4C94' }  // Periwinkle
    ];

    function renderCalendarGrid() {
        const headerRow = document.getElementById('gridHeaderRow');
        const gridBody = document.getElementById('gridBody');
        if (!headerRow || !gridBody) return;

        // Pinned DATE corner header
        headerRow.innerHTML = '<th>DATE</th>';

        const visibleMembers = selectedMemberFilter === 'all'
            ? trackerMembers
            : trackerMembers.filter(m => m.id === selectedMemberFilter || m.name === selectedMemberFilter);
        
        // Member header columns (using worksync-theme.css .member-header-card styling)
        visibleMembers.forEach((m) => {
            const displayLabel = getMemberDisplayNameById(m.id, trackerMembers, m.name);

            headerRow.innerHTML += `
                <th data-member-id="${escapeHtml(m.id)}">
                    <div class="member-header-card">
                        <div style="font-weight: 600; color: var(--text-primary); font-size: 0.85rem;" title="${escapeHtml(displayLabel)}">${escapeHtml(displayLabel)}</div>
                        ${m.role ? `<div style="font-size: 0.7rem; color: var(--text-muted); text-transform: uppercase;">${escapeHtml(m.role)}</div>` : ''}
                        ${window.isSuperAdmin ? `
                            <button type="button" class="btn-delete-member js-delete-member" data-member-id="${escapeHtml(m.id)}" data-member-name="${escapeHtml(m.name)}" title="Delete Member" aria-label="Delete ${escapeHtml(m.name)}">&times;</button>
                        ` : ''}
                    </div>
                </th>
            `;
        });

        // Rows
        gridBody.innerHTML = '';
        const filteredDates = selectedDayFilter === 'all' 
            ? trackerDates 
            : trackerDates.filter(d => d.dateStr === selectedDayFilter);

        if (filteredDates.length === 0) {
            gridBody.innerHTML = `<tr><td colspan="${visibleMembers.length + 1}" style="text-align:center;padding:3rem;color:var(--text-secondary);">No dates match the current filter.</td></tr>`;
            return;
        }

        const gridFragment = document.createDocumentFragment();
        const searchQuery = (window.trackerSearchQuery || '').trim().toLowerCase();

        filteredDates.forEach(date => {
            const tr = document.createElement('tr');
            
            // Pinned Date Rail Cell (Weekday on top, Day number underneath)
            const parts = (date.dateStr || '').split(' ');
            const weekday = parts[0] || '';
            const dayNum = parts[1] || '';

            tr.innerHTML = `
                <td class="date-row-header">
                    ${escapeHtml(weekday)}
                    <span>${escapeHtml(dayNum)}</span>
                </td>
            `;

            // Cells for each team member
            visibleMembers.forEach(member => {
                const td = document.createElement('td');
                const matchingTasks = trackerTasks.filter(t => {
                    const res = resolveTaskMemberId(t, trackerMembers);
                    if (res.status !== 'matched' || res.memberId !== member.id) return false;

                    if (t._logicalDate) {
                        const ld = new Date(t._logicalDate);
                        return ld.getFullYear() === viewYear && ld.getMonth() === viewMonth && ld.getDate() === date.order;
                    }

                    const tDate = (t.dateStr || '').trim().toLowerCase();
                    const gDate = (date.dateStr || '').trim().toLowerCase();
                    return tDate === gDate;
                });

                let cellContentHtml = '<div class="task-cell-inner">';
                
                // Render Stacked Task Cards (row naturally expands to fit them)
                if (matchingTasks.length > 0) {
                    matchingTasks.forEach(task => {
                        const normStatus = (task.status || 'completed').toLowerCase();
                        const isHighlighted = searchQuery && (
                            (task.name || '').toLowerCase().includes(searchQuery) ||
                            (task.memberName || '').toLowerCase().includes(searchQuery)
                        );
                        cellContentHtml += `
                            <div class="task-card-item ${normStatus}${isHighlighted ? ' highlighted-search' : ''}" 
                                 data-task-id="${escapeHtml(task.id)}"
                                 tabindex="0"
                                 role="button"
                                 aria-label="${escapeHtml(task.name)}, ${task.hours || 0} hours, ${normStatus}">
                                <div class="task-card-title">${escapeHtml(task.name)}</div>
                                <div class="task-card-meta">
                                    <span>${task.hours || 0}h</span>
                                    <span class="task-status-badge ${normStatus}">${normStatus.replace('-', ' ')}</span>
                                </div>
                            </div>
                        `;
                    });
                }
                
                // Subtle centered '+' control matching worksync-theme.css
                cellContentHtml += `
                    <button type="button" class="btn-add-task-cell"
                            data-member-name="${escapeHtml(member.name)}"
                            data-date-str="${escapeHtml(date.dateStr)}"
                            data-member-id="${escapeHtml(member.id)}"
                            aria-label="Add task for ${escapeHtml(member.name)} on ${escapeHtml(date.dateStr)}"
                            title="Log task">+</button>
                `;

                cellContentHtml += '</div>';

                td.innerHTML = cellContentHtml;
                tr.appendChild(td);
            });

            gridFragment.appendChild(tr);
        });

        if (gridBody) gridBody.appendChild(gridFragment);

        if (headerRow && !headerRow.dataset.boundDelegation) {
            headerRow.dataset.boundDelegation = 'true';
            headerRow.addEventListener('click', (e) => {
                const delBtn = e.target.closest('.js-delete-member');
                if (delBtn && delBtn.dataset.memberId) {
                    window.deleteMember(delBtn.dataset.memberId, delBtn.dataset.memberName || '');
                }
            });
        }

        if (gridBody && !gridBody.dataset.boundDelegation) {
            gridBody.dataset.boundDelegation = 'true';
            gridBody.addEventListener('click', (e) => {
                const taskCard = e.target.closest('.task-card-item[data-task-id]');
                if (taskCard) {
                    window.startEditTask(taskCard.dataset.taskId);
                    return;
                }
                const addBtn = e.target.closest('.btn-add-task-cell');
                if (addBtn) {
                    window.openAddTaskPopup(addBtn.dataset.memberName || '', addBtn.dataset.dateStr || '', addBtn.dataset.memberId || '');
                }
            });
            gridBody.addEventListener('keydown', (e) => {
                if (e.key !== 'Enter' && e.key !== ' ') return;
                const taskCard = e.target.closest('.task-card-item[data-task-id]');
                if (taskCard) {
                    e.preventDefault();
                    window.startEditTask(taskCard.dataset.taskId);
                }
            });
        }
        
        // Sync scroll indicators
        if (typeof updateHorizontalScrollIndicator === 'function') {
            updateHorizontalScrollIndicator();
        }
    }

    // Member updaters
    window.updateMemberName = async (id, newName) => {
        if (!newName.trim()) return;
        try {
            await db.collection('tracker_members').doc(id).update({ name: newName.trim() });
            showToast('Member Updated', 'Name saved successfully.', 'success');
        } catch (e) {
            showToast('Error', 'Failed to update member name.', 'danger');
        }
    };

    window.updateMemberRole = async (id, newRole) => {
        if (!newRole.trim()) return;
        try {
            await db.collection('tracker_members').doc(id).update({ role: newRole.trim() });
            showToast('Member Updated', 'Role saved successfully.', 'success');
        } catch (e) {
            showToast('Error', 'Failed to update member role.', 'danger');
        }
    };

    // Render Top Summary Metrics in Task Tracker (driven by Wage Period, Day, and Member filters)
    function renderTrackerSummaryMetrics() {
        let filteredTasks = trackerTasks;

        if (selectedDayFilter !== 'all') {
            const dayMatch = selectedDayFilter.match(/\d+/);
            if (dayMatch) {
                const targetKey = formatLocalIsoDate(viewYear, viewMonth, parseInt(dayMatch[0], 10));
                filteredTasks = filteredTasks.filter(t => getTaskLocalDateKey(t) === targetKey);
            }
        }
        if (selectedMemberFilter !== 'all') {
            filteredTasks = filteredTasks.filter(t => {
                const res = resolveTaskMemberId(t, trackerMembers);
                return (res.status === 'matched' && res.memberId === selectedMemberFilter) || t.memberName === selectedMemberFilter;
            });
        }
        filteredTasks = filterTasksByPeriod(filteredTasks, selectedWagePeriodFilter);

        const dedupedTasks = deduplicateTrackerTasks(filteredTasks);
        const wageEntries = buildWageEntries(dedupedTasks);

        let sumHours = 0;
        let sumWages = 0;
        const doneCount = dedupedTasks.length;
        dedupedTasks.forEach(t => {
            sumHours += parseFloat(t.hours) || 0;
        });
        wageEntries.forEach(entry => {
            sumWages += entry.effectiveCost;
        });

        const totalHoursVal = document.getElementById('trackerTotalHours');
        const totalWagesVal = document.getElementById('trackerTotalWages');
        const tasksDoneVal = document.getElementById('trackerTasksDone');
        const headerTotalHours = document.getElementById('headerTotalHours');
        const headerTasksDone = document.getElementById('headerTasksDone');

        if (totalHoursVal) totalHoursVal.textContent = sumHours.toFixed(1);
        if (totalWagesVal) totalWagesVal.textContent = sumWages;
        if (tasksDoneVal) tasksDoneVal.textContent = doneCount;
        if (headerTotalHours) headerTotalHours.textContent = sumHours.toFixed(1);
        if (headerTasksDone) headerTasksDone.textContent = doneCount;
    }

    // Render Workload Comparison
    function renderComparisonChart() {
        const list = document.getElementById('comparisonList');
        if (!list) return;
        list.innerHTML = '';

        // Calculate hours and wages keyed by tracker_members doc ID
        const totals = {};
        const wageTotals = {};
        trackerMembers.forEach(m => { 
            totals[m.id] = 0; 
            wageTotals[m.id] = 0;
        });

        let filteredTasks = trackerTasks;

        if (selectedDayFilter !== 'all') {
            const dayMatch = selectedDayFilter.match(/\d+/);
            if (dayMatch) {
                const targetKey = formatLocalIsoDate(viewYear, viewMonth, parseInt(dayMatch[0], 10));
                filteredTasks = filteredTasks.filter(t => getTaskLocalDateKey(t) === targetKey);
            }
        }
        if (selectedMemberFilter !== 'all') {
            filteredTasks = filteredTasks.filter(t => {
                const res = resolveTaskMemberId(t, trackerMembers);
                return (res.status === 'matched' && res.memberId === selectedMemberFilter) || t.memberName === selectedMemberFilter;
            });
        }
        filteredTasks = filterTasksByPeriod(filteredTasks, selectedComparisonPeriodFilter);

        const dedupedTasks = deduplicateTrackerTasks(filteredTasks);
        const wageEntries = buildWageEntries(dedupedTasks);

        dedupedTasks.forEach(task => {
            const res = resolveTaskMemberId(task, trackerMembers);
            if (res.status === 'matched' && totals[res.memberId] !== undefined) {
                totals[res.memberId] += parseFloat(task.hours) || 0;
            }
        });

        wageEntries.forEach(entry => {
            if (entry.resolvedMemberId && wageTotals[entry.resolvedMemberId] !== undefined) {
                wageTotals[entry.resolvedMemberId] += entry.effectiveCost;
            }
        });

        // Sort members
        const sorted = trackerMembers.map(m => ({
            id: m.id,
            name: getMemberDisplayNameById(m.id, trackerMembers, m.name),
            hours: totals[m.id] || 0,
            wages: wageTotals[m.id] || 0
        })).sort((a, b) => b.hours - a.hours);

        const maxHours = Math.max(...sorted.map(s => s.hours), 1);

        if (sorted.length === 0 || maxHours === 0) {
            list.innerHTML = '<div style="font-size:0.85rem;color:var(--text-secondary);text-align:center;">No logs recorded to compute comparison.</div>';
            return;
        }

        sorted.forEach(item => {
            const pct = Math.round((item.hours / maxHours) * 100);
            const row = document.createElement('div');
            row.className = 'comparison-row';
            row.innerHTML = `
                <div class="comparison-name">${escapeHtml(item.name)}</div>
                <div class="comparison-bar-wrapper">
                    <div class="comparison-bar-fill" style="width: ${pct}%;"></div>
                </div>
                <div class="comparison-value">${item.hours.toFixed(1)}h</div>
            `;
            list.appendChild(row);
        });
    }

    // Render Recent Logs table
    function renderRecentLogs() {
        const body = document.getElementById('recentLogsBody');
        if (!body) return;
        body.innerHTML = '';

        let filteredTasks = trackerTasks;

        if (selectedDayFilter !== 'all') {
            const dayMatch = selectedDayFilter.match(/\d+/);
            if (dayMatch) {
                const targetKey = formatLocalIsoDate(viewYear, viewMonth, parseInt(dayMatch[0], 10));
                filteredTasks = filteredTasks.filter(t => getTaskLocalDateKey(t) === targetKey);
            }
        }
        if (selectedMemberFilter !== 'all') {
            filteredTasks = filteredTasks.filter(t => {
                const res = resolveTaskMemberId(t, trackerMembers);
                return (res.status === 'matched' && res.memberId === selectedMemberFilter) || t.memberName === selectedMemberFilter;
            });
        }
        filteredTasks = filterTasksByPeriod(filteredTasks, selectedWagePeriodFilter);
        filteredTasks = deduplicateTrackerTasks(filteredTasks);

        // Sort chronologically (newest first for recent logs)
        filteredTasks.sort((a, b) => b._logicalDate - a._logicalDate);

        if (filteredTasks.length === 0) {
            body.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--text-secondary);padding:1rem;">No task logs saved.</td></tr>';
            return;
        }

        // Limit to 5 logs
        filteredTasks.slice(0, 5).forEach(task => {
            const tr = document.createElement('tr');
            const statusText = (task.status || 'completed').toLowerCase();
            const res = resolveTaskMemberId(task, trackerMembers);
            const displayMember = res.status === 'matched'
                ? getMemberDisplayNameById(res.memberId, trackerMembers, task.memberName)
                : task.memberName;
            tr.innerHTML = `
                <td data-label="Date">${escapeHtml(task.dateStr)}</td>
                <td data-label="Task" style="font-weight:600;">${escapeHtml(task.name)}</td>
                <td data-label="Member">${escapeHtml(displayMember)}</td>
                <td data-label="Status"><span class="task-status-badge ${statusText}">${statusText.replace('-', ' ')}</span></td>
                <td data-label="Hours" style="font-weight:700;color:var(--primary-color);">${task.hours || 0}h</td>
                <td data-label="Wages" style="font-weight:700;color:var(--accent-color);">₹${task._calculatedCost}</td>
            `;
            body.appendChild(tr);
        });
    }

    // Assign an ambiguous name-only task to a specific tracker_members document ID (never bulk-guess)
    window.assignAmbiguousTaskMember = async (taskId, memberId) => {
        if (!window.isSuperAdmin) {
            showToast('Permission Denied', 'Only Super Admins can assign ambiguous work records.', 'danger');
            return;
        }
        const member = trackerMembers.find(m => m.id === memberId);
        if (!taskId || !member) {
            showToast('Select Owner', 'Please choose a specific team member.', 'danger');
            return;
        }
        try {
            await db.collection('tracker_tasks').doc(taskId).update({
                memberId: member.id,
                memberName: member.name,
                updatedAt: Date.now()
            });
            showToast('Owner Assigned', `Assigned record to ${formatMemberOptionLabel(member, trackerMembers)}.`, 'success');
        } catch (err) {
            console.error(err);
            showToast('Error', 'Failed to assign work record.', 'danger');
        }
    };

    // Render Dedicated Wages Table
    function renderWagesTable() {
        const body = document.getElementById('wagesBody');
        const allTimeBody = document.getElementById('wagesAllTimeBody');
        const ambiguousNotice = document.getElementById('wagesAmbiguousNotice');
        const detailsBody = document.getElementById('wagesDetailsBody');
        const totalDisplay = document.getElementById('wagesTotalDisplay');
        const period1Display = document.getElementById('period1-salary');
        const period2Display = document.getElementById('period2-salary');
        const prodDisplay = document.getElementById('wagesProductionDisplay');
        const delDisplay = document.getElementById('wagesDeliveryDisplay');
        const meetDisplay = document.getElementById('wagesMeetingDisplay');
        const tasksDisplay = document.getElementById('wagesTasksDisplay');
        const hoursDisplay = document.getElementById('wagesHoursDisplay');
        const hideZeroToggle = document.getElementById('wagesHideZeroToggle');
        const hideZeroEntries = hideZeroToggle ? hideZeroToggle.checked : false;

        if (!body) return;
        body.innerHTML = '';
        if (allTimeBody) allTimeBody.innerHTML = '';
        if (detailsBody) detailsBody.innerHTML = '';

        // Valid wage categories (includes 'others' - shown with ₹0 wage when Hide ₹0 entries is unchecked)
        const VALID_CATEGORIES = ['production', 'delivery', 'meeting', 'others'];

        // Render All-Time Earned, Paid & Due table (keyed by tracker_members document ID)
        if (allTimeBody) {
            if (trackerMembers.length === 0) {
                allTimeBody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--text-secondary);padding:1rem;">No team members found.</td></tr>';
            } else {
                const allTimeRows = trackerMembers.map(m => {
                    const stats = computeMemberBalancesPaise(m.id, trackerTasks, trackerMembers, memberPaymentTotalsById);
                    return {
                        id: m.id,
                        name: getMemberDisplayNameById(m.id, trackerMembers, m.name),
                        ...stats
                    };
                }).sort((a, b) => b.wagesDuePaise - a.wagesDuePaise);

                const allTimeFrag = document.createDocumentFragment();
                allTimeRows.forEach(row => {
                    const tr = document.createElement('tr');
                    const isCredit = row.wagesDuePaise < 0;
                    const dueColor = isCredit ? '#38bdf8' : (row.wagesDuePaise > 0 ? 'var(--accent-color)' : 'var(--text-secondary)');
                    const dueDisplay = isCredit
                        ? `${formatRupeesFromPaise(row.wagesDuePaise)} <span style="font-size:0.72rem;padding:2px 6px;border-radius:10px;background:rgba(56,189,248,0.15);color:#38bdf8;">Credit</span>`
                        : formatRupeesFromPaise(row.wagesDuePaise);
                    tr.innerHTML = `
                        <td data-label="Member" style="font-weight:600;">${escapeHtml(row.name)}</td>
                        <td data-label="All-Time Earned">${formatRupeesFromPaise(row.earnedPaise)}</td>
                        <td data-label="Paid">${formatRupeesFromPaise(row.totalWagesPaidPaise)}</td>
                        <td data-label="Wage Due" style="font-weight:700;color:${dueColor};">${dueDisplay}</td>
                    `;
                    allTimeFrag.appendChild(tr);
                });
                allTimeBody.appendChild(allTimeFrag);
            }
        }

        // Check for ambiguous name-only work records
        const ambiguousTasks = trackerTasks.filter(t => resolveTaskMemberId(t, trackerMembers).status === 'ambiguous');
        if (ambiguousNotice) {
            if (ambiguousTasks.length > 0) {
                ambiguousNotice.style.display = 'block';
                ambiguousNotice.innerHTML = `<strong>${ambiguousTasks.length} ambiguous legacy task record(s)</strong> match multiple members by display name and are excluded from individual settlements until their owner is assigned.`;
            } else {
                ambiguousNotice.style.display = 'none';
                ambiguousNotice.innerHTML = '';
            }
        }

        // 1. Filter to valid categories + period, then deduplicate and aggregate daily production hours
        let periodFilteredTasks = trackerTasks.filter(t => VALID_CATEGORIES.includes((t.wageCategory || '').toLowerCase()));
        periodFilteredTasks = filterTasksByPeriod(periodFilteredTasks, selectedWagesDashboardPeriodFilter);

        let allWageEntries = buildWageEntries(periodFilteredTasks);
        if (hideZeroEntries) {
            allWageEntries = allWageEntries.filter(entry => entry.effectiveCost > 0);
        }

        // 2. Accumulate period summary comparison for ALL members keyed by tracker_members doc ID
        const memberWages = {};
        trackerMembers.forEach(m => {
            memberWages[m.id] = {
                id: m.id,
                name: getMemberDisplayNameById(m.id, trackerMembers, m.name),
                tasks: 0,
                total: 0
            };
        });

        allWageEntries.forEach(entry => {
            if (entry.resolvedMemberId && memberWages[entry.resolvedMemberId] !== undefined) {
                memberWages[entry.resolvedMemberId].tasks += (entry.taskIds ? entry.taskIds.length : 1);
                memberWages[entry.resolvedMemberId].total += entry.effectiveCost;
            }
        });

        // 3. Filter by Member ONLY for metrics cards and detailed log table
        let detailEntries = allWageEntries;
        if (selectedWagesDashboardMemberFilter !== 'all') {
            detailEntries = detailEntries.filter(e => e.resolvedMemberId === selectedWagesDashboardMemberFilter || e.rawMemberName === selectedWagesDashboardMemberFilter);
        }

        let grandTotal = 0;
        let period1Total = 0;
        let period2Total = 0;
        let productionTotal = 0;
        let deliveryTotal = 0;
        let meetingTotal = 0;
        let totalHours = 0;
        const totalTasksCount = detailEntries.length;

        // Sort by logical calendar date descending (newest first)
        const sortedDetailEntries = [...detailEntries].sort((a, b) => {
            return (b._logicalDate || 0) - (a._logicalDate || 0);
        });

        const detailsFragment = document.createDocumentFragment();

        sortedDetailEntries.forEach(entry => {
            const cost = entry.effectiveCost;

            if (entry.wageCategory === 'production') productionTotal += cost;
            else if (entry.wageCategory === 'delivery') deliveryTotal += cost;
            else if (entry.wageCategory === 'meeting') meetingTotal += cost;

            grandTotal += cost;
            totalHours += entry.hours || 0;

            const dayNum = entry._logicalDate ? new Date(entry._logicalDate).getDate() : 1;
            if (dayNum >= 1 && dayNum <= 15) {
                period1Total += cost;
            } else {
                period2Total += cost;
            }

            // Detailed row rendering (read-only status badge — new wage disbursements use Member Payments)
            if (detailsBody) {
                const tr = document.createElement('tr');
                const payStatus = entry.paymentStatus || 'pending';
                const isPaid = payStatus === 'paid';
                const isAmbiguous = entry.resolutionStatus === 'ambiguous';
                const badgeStyle = isPaid
                    ? `background:rgba(45,212,191,0.15);color:#2dd4bf;border:1px solid rgba(45,212,191,0.4);`
                    : (isAmbiguous
                        ? `background:rgba(244,63,94,0.15);color:#f43f5e;border:1px solid rgba(244,63,94,0.4);`
                        : `background:rgba(148,163,184,0.12);color:var(--text-secondary);border:1px solid var(--border-color);`);
                const statusLabel = isPaid ? '✓ Historical Paid' : (isAmbiguous ? '⚠ Ambiguous Owner' : 'Via Member Payments');

                tr.innerHTML = `
                    <td data-label="Date" style="color:var(--text-secondary);font-size:0.85rem;white-space:nowrap;">${escapeHtml(entry.dateStr)}</td>
                    <td data-label="Member" style="font-weight:600;">${escapeHtml(entry.memberName)}</td>
                    <td data-label="Category"><span style="text-transform:capitalize;background:rgba(148,163,184,0.1);padding:2px 8px;border-radius:4px;font-size:0.8rem;">${escapeHtml(entry.wageCategory)}</span></td>
                    <td data-label="Breakdown" style="color:var(--text-secondary);font-size:0.82rem;">${escapeHtml(entry.breakdown)}</td>
                    <td data-label="Calculated Wage" style="font-weight:700;color:var(--accent-color);">₹${cost.toFixed(2)}</td>
                    <td data-label="Status"><span style="padding:3px 10px;border-radius:12px;font-size:0.75rem;font-weight:600;letter-spacing:0.3px;${badgeStyle}">${statusLabel}</span></td>
                `;
                detailsFragment.appendChild(tr);
            }
        });
        
        if (detailsBody) detailsBody.appendChild(detailsFragment);

        // Update displays (Total Wages always equals 1st-15th + 16th-End)
        if (totalDisplay) totalDisplay.textContent = `₹${grandTotal.toFixed(2)}`;
        if (period1Display) period1Display.textContent = `₹${period1Total.toFixed(2)}`;
        if (period2Display) period2Display.textContent = `₹${period2Total.toFixed(2)}`;
        if (prodDisplay) prodDisplay.textContent = `₹${productionTotal.toFixed(2)}`;
        if (delDisplay) delDisplay.textContent = `₹${deliveryTotal.toFixed(2)}`;
        if (meetDisplay) meetDisplay.textContent = `₹${meetingTotal.toFixed(2)}`;
        if (tasksDisplay) tasksDisplay.textContent = totalTasksCount;
        if (hoursDisplay) hoursDisplay.textContent = `${totalHours.toFixed(1)}h`;

        // Render Summary Comparison table
        const sortedMembers = Object.values(memberWages)
            .filter(m => m.total > 0 || m.tasks > 0)
            .sort((a, b) => b.total - a.total);

        if (sortedMembers.length === 0) {
            body.innerHTML = '<tr><td colspan="3" style="text-align:center;color:var(--text-secondary);padding:1rem;">No wages recorded for this period.</td></tr>';
            if (detailsBody && sortedDetailEntries.length === 0) {
                detailsBody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--text-secondary);padding:1rem;">No detailed records found.</td></tr>';
            }
            return;
        }

        const summaryFragment = document.createDocumentFragment();

        sortedMembers.forEach(member => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td data-label="Member" style="font-weight:600;">${escapeHtml(member.name)}</td>
                <td data-label="Total Tasks">${member.tasks} tasks</td>
                <td data-label="Total Wages" style="font-weight:700;color:var(--accent-color);">₹${member.total.toFixed(2)}</td>
            `;
            summaryFragment.appendChild(tr);
        });
        
        if (body) body.appendChild(summaryFragment);

        if (sortedDetailEntries.length === 0 && detailsBody) {
            detailsBody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--text-secondary);padding:1rem;">No detailed records found for this member/period.</td></tr>';
        }
    }

    // =========================================================================
    // MEMBER PAYMENTS SECTION CONTROLLER
    // =========================================================================
    function generateDraftTransactionId() {
        try {
            return db.collection('member_transactions').doc().id;
        } catch (e) {
            return `tx_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
        }
    }

    function updateMemberPaymentsAccessUI() {
        const recordCard = document.getElementById('mpRecordCard');
        const readOnlyBadge = document.getElementById('mpReadOnlyBadge');
        const newRunBtn = document.getElementById('mpNewPayRunBtn');
        const offlineBadge = document.getElementById('mpOfflineBadge');
        const resetOfflineBtn = document.getElementById('mpResetOfflineBtn');
        const canRecord = Boolean(window.isSuperAdmin);
        const isOfflineMode = Boolean(db && db.isOfflineSandbox);

        if (recordCard) recordCard.style.display = canRecord ? 'flex' : 'none';
        if (readOnlyBadge) readOnlyBadge.style.display = canRecord ? 'none' : 'inline-block';
        if (newRunBtn) newRunBtn.style.display = canRecord ? 'inline-flex' : 'none';
        if (offlineBadge) offlineBadge.style.display = isOfflineMode ? 'inline-flex' : 'none';
        if (resetOfflineBtn) resetOfflineBtn.style.display = (isOfflineMode && canRecord) ? 'inline-flex' : 'none';
        document.querySelectorAll('.mp-card-edit-btn').forEach(btn => {
            btn.style.display = canRecord ? 'inline-flex' : 'none';
        });
        if (!canRecord) closeAllInlineBalanceEditors();
    }

    const mpKindMeta = {
        wagePayment: { label: 'Wages', effect: 'Reduces Wages due', categoryGroup: 'wages' },
        loan: { label: 'Member Lent Money', effect: 'Increases Loan due', categoryGroup: 'loans' },
        loanPayment: { label: 'Loan repayment', effect: 'Reduces Loan due', categoryGroup: 'loans' },
        expense: { label: 'Approved reimbursement', effect: 'Adds Reimbursement due', categoryGroup: 'expenses' },
        expensePayment: { label: 'Approved reimbursement', effect: 'Reduces Reimbursements due', categoryGroup: 'expenses' },
        adjustment: { label: 'Balance Adjustment', effect: 'Inline Balance Edit', categoryGroup: 'adjustments' },
        reversal: { label: 'Linked Reversal', effect: 'Reverses Receipt', categoryGroup: 'reversals' },
        historicalWagePaid: { label: 'Historical Paid Task', effect: 'Settled via Task Flag', categoryGroup: 'wages' }
    };

    const PAYRUN_STORAGE_KEY = 'worksync_payrun_state_v1';
    let mpHistoryLimit = 15;
    let draftSettlementModalTxId = '';
    let pinnedModalMemberId = '';
    let activeMpTab = 'settlement';

    function loadPayRunState() {
        const today = new Date();
        const defaultDate = formatLocalIsoDate(today.getFullYear(), today.getMonth(), today.getDate());
        const fallback = {
            runId: `run_${Date.now().toString(36)}`,
            active: false,
            date: defaultDate,
            method: 'UPI',
            refPrefix: '',
            selectedIds: {},
            entries: {}
        };
        try {
            const raw = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(PAYRUN_STORAGE_KEY) : null;
            if (!raw) return fallback;
            const parsed = JSON.parse(raw);
            return {
                runId: parsed.runId || fallback.runId,
                active: Boolean(parsed.active),
                date: parsed.date || defaultDate,
                method: parsed.method || 'UPI',
                refPrefix: parsed.refPrefix || '',
                selectedIds: (parsed.selectedIds && typeof parsed.selectedIds === 'object') ? parsed.selectedIds : {},
                entries: (parsed.entries && typeof parsed.entries === 'object') ? parsed.entries : {}
            };
        } catch (e) {
            return fallback;
        }
    }

    let payRunState = loadPayRunState();

    function savePayRunState() {
        try {
            if (typeof sessionStorage !== 'undefined') {
                sessionStorage.setItem(PAYRUN_STORAGE_KEY, JSON.stringify(payRunState));
            }
        } catch (e) {
            // Ignore session storage unavailability
        }
    }

    function getMemberAvailableDuePaise(memberId, kind) {
        if (!memberId) return 0;
        const bal = computeMemberBalancesPaise(memberId, trackerTasks, trackerMembers, memberPaymentTotalsById);
        if (kind === 'wagePayment') return Math.max(0, bal.wagesDuePaise);
        if (kind === 'expensePayment') return Math.max(0, bal.expensesDuePaise);
        if (kind === 'loanPayment') return Math.max(0, bal.loansDuePaise);
        return 0;
    }

    function closeAllInlineBalanceEditors() {
        document.querySelectorAll('.mp-inline-edit').forEach(el => {
            el.style.display = 'none';
        });
    }

    function getReceiptSnapshotPair(item) {
        if (item.beforeSnapshots && item.afterSnapshots) {
            return {
                before: item.beforeSnapshots,
                after: item.afterSnapshots
            };
        }
        const beforeSingle = Number(item.beforePaise) || 0;
        const afterSingle = Number(item.afterPaise) || 0;
        const isWage = item.kind === 'wagePayment' || item.kind === 'historicalWagePaid';
        const isExp = item.kind === 'expensePayment' || item.kind === 'expense';
        const isLoan = item.kind === 'loanPayment' || item.kind === 'loan';
        const before = {
            wagesDuePaise: isWage ? beforeSingle : 0,
            expensesDuePaise: isExp ? beforeSingle : 0,
            loansDuePaise: isLoan ? beforeSingle : 0,
            totalOutstandingPaise: beforeSingle
        };
        const after = {
            wagesDuePaise: isWage ? afterSingle : 0,
            expensesDuePaise: isExp ? afterSingle : 0,
            loansDuePaise: isLoan ? afterSingle : 0,
            totalOutstandingPaise: afterSingle
        };
        return { before, after };
    }

    function buildSettlementPreviewText({ memberId, kind, amountPaise, targetItemId = '' }) {
        if (!memberId) return 'Select an employee to preview balance changes.';
        const bal = computeMemberBalancesPaise(memberId, trackerTasks, trackerMembers, memberPaymentTotalsById);
        if (kind === 'wagePayment' || kind === 'expensePayment' || kind === 'loanPayment') {
            const cat = kind === 'wagePayment' ? 'wage' : (kind === 'expensePayment' ? 'expense' : 'loan');
            const before = kind === 'wagePayment' ? bal.wagesDuePaise : (kind === 'expensePayment' ? bal.expensesDuePaise : bal.loansDuePaise);
            const after = before - amountPaise;
            const openItems = computeOpenSettlementItems(memberId, cat, trackerTasks, trackerMembers, memberTransactions);
            let allocHtml = '';
            if (amountPaise > 0 && amountPaise <= before) {
                try {
                    const res = allocatePaymentOldestFirst(openItems, amountPaise, targetItemId);
                    if (res.allocations.length > 0) {
                        const listStr = res.allocations.slice(0, 4).map(a => `${escapeHtml(a.dateLabel || a.workDate)}: ${escapeHtml(a.description)} (${formatRupeesFromPaise(a.amountPaise)})`).join('; ');
                        const moreStr = res.allocations.length > 4 ? ` + ${res.allocations.length - 4} more item(s)` : '';
                        allocHtml = `<div style="margin-top:0.35rem;opacity:0.9;"><strong>Clears (oldest first):</strong> ${listStr}${moreStr}</div>`;
                    }
                } catch (e) {
                    allocHtml = `<div style="margin-top:0.35rem;color:#b91c1c;">${escapeHtml(e.message)}</div>`;
                }
            } else if (amountPaise > before) {
                allocHtml = `<div style="margin-top:0.35rem;color:#b91c1c;">Amount exceeds current due (${formatRupeesFromPaise(Math.max(0, before))}).</div>`;
            }
            const nextStatus = kind === 'wagePayment' && amountPaise > 0 && amountPaise <= before
                ? (after <= 0 ? 'Cleared' : 'Partly paid')
                : '';
            const statusHint = nextStatus ? ` &nbsp;|&nbsp; <strong>Status:</strong> ${nextStatus}` : '';
            return `<div><strong>Before:</strong> ${formatRupeesFromPaise(before)} &nbsp;|&nbsp; <strong>Paying:</strong> ${formatRupeesFromPaise(amountPaise)} &nbsp;|&nbsp; <strong>Remaining:</strong> ${formatRupeesFromPaise(after)}${statusHint}</div>${allocHtml}`;
        }
        return '';
    }

    function renderEmployeeChips() {
        const chipRow = document.getElementById('mpMemberChipRow');
        const bannerLabel = document.getElementById('mpSelectedEmployeeLabel');
        const bannerIdTag = document.getElementById('mpSelectedEmployeeIdTag');
        if (chipRow) {
            if (trackerMembers.length === 0) {
                chipRow.innerHTML = '<span style="font-size:0.84rem;color:var(--text-muted);">No team members found in Task Tracker.</span>';
            } else {
                chipRow.innerHTML = trackerMembers.map(m => {
                    const isActive = m.id === selectedPaymentMemberId;
                    const chipLabel = formatEmployeeChipLabel(m, trackerMembers);
                    return `
                        <button type="button"
                                class="mp-chip${isActive ? ' active' : ''}"
                                role="option"
                                aria-selected="${isActive ? 'true' : 'false'}"
                                data-member-id="${escapeHtml(m.id)}">
                            ${escapeHtml(chipLabel)}
                        </button>
                    `;
                }).join('');

                if (!chipRow.dataset.boundDelegation) {
                    chipRow.dataset.boundDelegation = 'true';
                    chipRow.addEventListener('click', (e) => {
                        const chip = e.target.closest('.mp-chip[data-member-id]');
                        if (!chip) return;
                        selectedPaymentMemberId = chip.dataset.memberId;
                        mpHistoryLimit = 15;
                        draftSettlementModalTxId = generateDraftTransactionId();
                        closeAllInlineBalanceEditors();
                        renderMemberPaymentsSection();
                    });
                }
            }
        }

        const activeMember = trackerMembers.find(m => m.id === selectedPaymentMemberId);
        if (bannerLabel) {
            bannerLabel.textContent = activeMember
                ? formatEmployeeChipLabel(activeMember, trackerMembers)
                : 'Select an employee';
        }
        if (bannerIdTag) {
            bannerIdTag.textContent = activeMember ? `· ${activeMember.id}` : '';
            bannerIdTag.style.display = activeMember ? 'inline' : 'none';
        }
    }

    window.reverseReceiptAction = async (originalTxId) => {
        if (!window.isSuperAdmin) {
            showToast('Permission Denied', 'Only Super Admins can reverse receipts.', 'danger');
            return;
        }
        if (!selectedPaymentMemberId || !originalTxId) return;
        if (!confirm('Create a linked reversal entry for this receipt? The original receipt will stay in history.')) return;
        try {
            const res = await reverseMemberTransaction({
                memberId: selectedPaymentMemberId,
                originalTxId,
                reason: 'Operator correction reversal'
            });
            if (res.status === 'reversed') {
                showToast('Receipt Reversed', 'Linked reversal entry recorded.', 'success');
            }
        } catch (err) {
            console.error(err);
            showToast('Reversal Failed', err.message || 'Could not reverse receipt.', 'danger');
        }
    };

    function renderReceiptCards(visibleHistory, listEl) {
        if (!listEl) return;
        if (visibleHistory.length === 0) {
            listEl.innerHTML = '<p class="mp-empty-state">No new payments recorded for this employee.</p>';
            return;
        }

        const frag = document.createDocumentFragment();
        visibleHistory.forEach(item => {
            const meta = mpKindMeta[item.kind] || { label: item.kind, effect: '' };
            const isReversed = Boolean(item.reversedByEventId);
            const snapPair = getReceiptSnapshotPair(item);
            const card = document.createElement('article');
            card.className = `mp-receipt-card${isReversed ? ' is-reversed' : ''}`;
            card.dataset.receiptId = item.requestId || item.id || '';

            const catTitle = item.settlementCategory || meta.label;
            const paymentDateStr = item.paymentDate || item.date || '';
            const refStr = item.reference || item.note || '';
            const receiptIdStr = item.requestId || item.id || '';

            let statusPillHtml = '';
            if (isReversed || item.kind === 'reversal') {
                statusPillHtml = `<span class="mp-status-pill reversed">${item.kind === 'reversal' ? 'Reversal' : 'Reversed'}</span>`;
            } else if (item.kind === 'adjustment') {
                statusPillHtml = '<span class="mp-status-pill adjustment">Adjustment</span>';
            } else {
                const badgeLabel = item.wageStatus || (snapPair.after.wagesDuePaise <= 0 ? 'Cleared' : 'Partly paid');
                const pillCls = badgeLabel === 'Cleared' ? 'cleared' : 'partly-paid';
                statusPillHtml = `<span class="mp-status-pill ${pillCls}">${escapeHtml(badgeLabel)}</span>`;
            }

            const clearedText = item.kind === 'adjustment'
                ? `${formatSettlementDisplayRupees(item.amountPaise)} adjusted`
                : (item.kind === 'reversal'
                    ? `${formatSettlementDisplayRupees(item.amountPaise)} reversed`
                    : `${formatSettlementDisplayRupees(item.amountPaise)} cleared`);

            let dueRemainingAfter = snapPair.after.wagesDuePaise;
            if (item.kind === 'expensePayment') dueRemainingAfter = snapPair.after.expensesDuePaise;
            else if (item.kind === 'loanPayment') dueRemainingAfter = snapPair.after.loansDuePaise;

            const allocText = Array.isArray(item.allocations) && item.allocations.length > 0
                ? `<div style="font-size:0.78rem;color:var(--text-secondary);margin-bottom:0.65rem;"><strong>Allocated items:</strong> ${escapeHtml(item.allocations.slice(0, 4).map(a => `${a.workDate || ''} ${a.description} (${formatSettlementDisplayRupees(a.amountPaise)})`).join(', '))}${item.allocations.length > 4 ? ` +${item.allocations.length - 4} more` : ''}</div>`
                : '';

            const canReverse = window.isSuperAdmin && !item.isHistorical && item.kind !== 'reversal' && !isReversed;
            const actionBtn = canReverse
                ? `<button type="button" class="mp-inline-cancel-cta js-reverse-receipt" data-tx-id="${escapeHtml(item.id)}" style="flex:0 0 auto;min-height:30px;padding:0.2rem 0.65rem;font-size:0.74rem;">Reverse</button>`
                : '';

            card.innerHTML = `
                <div class="mp-receipt-header">
                    <div>
                        <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">
                            <strong style="font-size:0.98rem;color:var(--text-primary);">${escapeHtml(catTitle)}</strong>
                            ${statusPillHtml}
                            <span style="font-weight:700;color:var(--brand-primary);">${escapeHtml(clearedText)}</span>
                            <span style="font-size:0.8rem;color:var(--text-secondary);">(${escapeHtml(formatSettlementDisplayRupees(dueRemainingAfter))} due)</span>
                        </div>
                        <div class="mp-receipt-id">Receipt ID: ${escapeHtml(receiptIdStr)}</div>
                    </div>
                    <div style="display:flex;align-items:center;gap:0.5rem;">
                        ${actionBtn}
                    </div>
                </div>
                <div class="mp-receipt-meta">
                    <span>Method: <strong>${escapeHtml(item.method || '—')}</strong></span>
                    <span>Date: <strong>${escapeHtml(paymentDateStr || '—')}</strong></span>
                    ${refStr ? `<span>Ref: <strong>${escapeHtml(refStr)}</strong></span>` : ''}
                    ${item.operatorUid ? `<span>Recorded by: <strong>${escapeHtml(item.operatorUid)}</strong></span>` : ''}
                </div>
                ${allocText}
                <div class="mp-receipt-table-wrap">
                    <table class="mp-snapshot-table" aria-label="Before and after balances for receipt ${escapeHtml(receiptIdStr)}">
                        <thead>
                            <tr>
                                <th>Balance</th>
                                <th>Before</th>
                                <th>After</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td>Wages due</td>
                                <td>${escapeHtml(formatSettlementDisplayRupees(snapPair.before.wagesDuePaise))}</td>
                                <td>${escapeHtml(formatSettlementDisplayRupees(snapPair.after.wagesDuePaise))}</td>
                            </tr>
                            <tr>
                                <td>Approved reimbursements due</td>
                                <td>${escapeHtml(formatSettlementDisplayRupees(snapPair.before.expensesDuePaise))}</td>
                                <td>${escapeHtml(formatSettlementDisplayRupees(snapPair.after.expensesDuePaise))}</td>
                            </tr>
                            <tr>
                                <td>Employee loan still owed</td>
                                <td>${escapeHtml(formatSettlementDisplayRupees(snapPair.before.loansDuePaise))}</td>
                                <td>${escapeHtml(formatSettlementDisplayRupees(snapPair.after.loansDuePaise))}</td>
                            </tr>
                            <tr>
                                <td>Total outstanding</td>
                                <td>${escapeHtml(formatSettlementDisplayRupees(snapPair.before.totalOutstandingPaise))}</td>
                                <td>${escapeHtml(formatSettlementDisplayRupees(snapPair.after.totalOutstandingPaise))}</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            `;
            frag.appendChild(card);
        });

        listEl.innerHTML = '';
        listEl.appendChild(frag);
        if (!listEl.dataset.boundDelegation) {
            listEl.dataset.boundDelegation = 'true';
            listEl.addEventListener('click', (e) => {
                const btn = e.target.closest('.js-reverse-receipt');
                if (btn && btn.dataset.txId) {
                    window.reverseReceiptAction(btn.dataset.txId);
                }
            });
        }
    }

    function renderPayRunPanel() {
        const payRunBody = document.getElementById('mpPayRunBody');
        const summaryEl = document.getElementById('mpPayRunSummaryStrip');
        const countLineEl = document.getElementById('mpPayRunCountLine');
        const draftMetaEl = document.getElementById('mpPayRunDraftMeta');
        const drawerEl = document.getElementById('mpPayRunTransferDrawer');
        const selectAllEl = document.getElementById('mpPayRunSelectAll');
        const dateEl = document.getElementById('mpPayRunDateInput');
        const methodEl = document.getElementById('mpPayRunMethodSelect');
        const prefixEl = document.getElementById('mpPayRunRefPrefixInput');

        if (dateEl && !dateEl.value) dateEl.value = payRunState.date;
        if (methodEl) methodEl.value = payRunState.method;
        if (prefixEl) prefixEl.value = payRunState.refPrefix || '';
        if (drawerEl) drawerEl.style.display = payRunState.active ? 'block' : 'none';
        if (draftMetaEl) {
            draftMetaEl.textContent = payRunState.active
                ? `Approved batch ${payRunState.runId} · confirm individual transfers (pending/failed stay outstanding)`
                : 'Draft · live tracker balances';
        }
        if (!payRunBody) return;

        if (trackerMembers.length === 0) {
            if (countLineEl) countLineEl.textContent = '0 employees · ₹0';
            if (selectAllEl) {
                selectAllEl.checked = false;
                selectAllEl.disabled = true;
            }
            payRunBody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:1rem;">No employees found.</td></tr>';
            return;
        }

        const canOperate = Boolean(window.isSuperAdmin);
        let selectedPayablePaise = 0;
        let payableCount = 0;
        let selectedPayableCount = 0;

        const rowsHtml = trackerMembers.map(member => {
            const bal = computeMemberBalancesPaise(member.id, trackerTasks, trackerMembers, memberPaymentTotalsById);
            const wagesDuePaise = Math.max(0, bal.wagesDuePaise);
            const expensesDuePaise = Math.max(0, bal.expensesDuePaise);
            const totalPayablePaise = wagesDuePaise + expensesDuePaise;
            const hasPayable = totalPayablePaise > 0;

            const queueEntry = payRunState.active ? payRunState.entries[member.id] : null;
            const isConfirmed = Boolean(queueEntry && queueEntry.status === 'confirmed');
            const isFailed = Boolean(queueEntry && queueEntry.status === 'failed');
            const isQueuedPending = Boolean(queueEntry && queueEntry.status === 'pending');

            if (hasPayable) payableCount += 1;
            const isChecked = hasPayable && !isConfirmed && payRunState.selectedIds[member.id] !== false;
            if (isChecked) {
                selectedPayableCount += 1;
                selectedPayablePaise += totalPayablePaise;
            }

            let statusHtml = '';
            if (payRunState.active && queueEntry) {
                if (isConfirmed) {
                    statusHtml = '<span class="mp-payrun-status confirmed">Confirmed</span>';
                } else if (isFailed) {
                    statusHtml = `<span class="mp-payrun-status failed" title="${escapeHtml(queueEntry.errorMsg || 'Failed')}">Failed · Outstanding</span>`;
                } else {
                    statusHtml = '<span class="mp-payrun-status pending">Pending transfer</span>';
                }
            } else if (!hasPayable) {
                statusHtml = 'Cleared';
            } else if (bal.totalWagesPaidPaise > 0) {
                statusHtml = 'Partly paid';
            } else {
                statusHtml = 'Outstanding';
            }

            const empLabel = formatEmployeeChipLabel(member, trackerMembers);
            const queueBtnsHtml = (canOperate && payRunState.active && queueEntry && !isConfirmed && hasPayable)
                ? `
                    <button type="button" class="mp-inline-save-cta js-payrun-confirm" data-member-id="${escapeHtml(member.id)}" style="flex:0 0 auto;min-height:34px;padding:0.3rem 0.65rem;font-size:0.76rem;">Confirm</button>
                    <button type="button" class="mp-inline-cancel-cta js-payrun-fail" data-member-id="${escapeHtml(member.id)}" style="flex:0 0 auto;min-height:34px;padding:0.3rem 0.6rem;font-size:0.76rem;color:var(--status-danger-text);border-color:var(--status-danger-border);background:var(--status-danger-bg);">Fail</button>
                `
                : '';

            return `
                <tr data-member-id="${escapeHtml(member.id)}">
                    <td data-label="Select" class="mp-col-check">
                        <input type="checkbox"
                               class="mp-payrun-checkbox js-payrun-check"
                               data-member-id="${escapeHtml(member.id)}"
                               ${isChecked ? 'checked' : ''}
                               ${(!hasPayable || !canOperate || isConfirmed) ? 'disabled' : ''}
                               aria-label="Select ${escapeHtml(empLabel)}">
                    </td>
                    <td data-label="Employee" style="font-weight:600;">${escapeHtml(empLabel)}</td>
                    <td data-label="Wages due">${escapeHtml(formatSettlementDisplayRupees(wagesDuePaise))}</td>
                    <td data-label="Reimbursements">${escapeHtml(formatSettlementDisplayRupees(expensesDuePaise))}</td>
                    <td data-label="Status">${statusHtml}</td>
                    <td data-label="Action">
                        <div style="display:flex;gap:0.4rem;flex-wrap:wrap;align-items:center;">
                            ${queueBtnsHtml}
                            <button type="button" class="mp-open-emp-btn js-payrun-open-emp" data-member-id="${escapeHtml(member.id)}">Open employee</button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');

        payRunBody.innerHTML = rowsHtml;

        if (countLineEl) {
            countLineEl.textContent = `${trackerMembers.length} employees · ${formatSettlementDisplayRupees(selectedPayablePaise)}`;
        }
        if (selectAllEl) {
            selectAllEl.disabled = !canOperate || payableCount === 0;
            selectAllEl.checked = payableCount > 0 && selectedPayableCount === payableCount;
        }

        if (summaryEl) {
            const entriesList = Object.values(payRunState.entries || {});
            const confirmedCount = entriesList.filter(e => e.status === 'confirmed').length;
            const failedCount = entriesList.filter(e => e.status === 'failed').length;
            const pendingCount = entriesList.filter(e => e.status === 'pending').length;
            summaryEl.innerHTML = `
                <span>Run ID: <strong>${escapeHtml(payRunState.runId)}</strong></span>
                <span>Confirmed: <strong style="color:var(--status-success-text);">${confirmedCount}</strong></span>
                <span>Pending: <strong style="color:var(--status-warning-text);">${pendingCount}</strong></span>
                <span>Failed: <strong style="color:var(--status-danger-text);">${failedCount}</strong></span>
            `;
        }

        if (!payRunBody.dataset.boundDelegation) {
            payRunBody.dataset.boundDelegation = 'true';
            payRunBody.addEventListener('change', (e) => {
                const chk = e.target.closest('.js-payrun-check');
                if (chk && chk.dataset.memberId) {
                    payRunState.selectedIds[chk.dataset.memberId] = Boolean(chk.checked);
                    savePayRunState();
                    renderPayRunPanel();
                }
            });
            payRunBody.addEventListener('click', async (e) => {
                const openBtn = e.target.closest('.js-payrun-open-emp');
                if (openBtn && openBtn.dataset.memberId) {
                    selectedPaymentMemberId = openBtn.dataset.memberId;
                    mpHistoryLimit = 15;
                    draftSettlementModalTxId = generateDraftTransactionId();
                    closeAllInlineBalanceEditors();
                    switchMemberPaymentsTab('settlement');
                    renderMemberPaymentsSection();
                    return;
                }

                const confirmBtn = e.target.closest('.js-payrun-confirm');
                if (confirmBtn) {
                    if (!window.isSuperAdmin) return;
                    const mId = confirmBtn.dataset.memberId;
                    const bal = computeMemberBalancesPaise(mId, trackerTasks, trackerMembers, memberPaymentTotalsById);
                    const wagesDuePaise = Math.max(0, bal.wagesDuePaise);
                    const expensesDuePaise = Math.max(0, bal.expensesDuePaise);
                    if (wagesDuePaise <= 0 && expensesDuePaise <= 0) {
                        showToast('Already Cleared', 'No wages or reimbursements remaining for this employee.', 'info');
                        return;
                    }
                    const date = document.getElementById('mpPayRunDateInput')?.value || payRunState.date;
                    const method = document.getElementById('mpPayRunMethodSelect')?.value || payRunState.method;
                    const prefix = (document.getElementById('mpPayRunRefPrefixInput')?.value || '').trim();
                    const note = [prefix, 'Confirmed Pay Roll transfer'].filter(Boolean).join(' · ');

                    confirmBtn.disabled = true;
                    confirmBtn.textContent = 'Saving...';
                    try {
                        const receiptIds = [];
                        if (wagesDuePaise > 0) {
                            const wRes = await recordMemberTransaction({
                                memberId: mId,
                                kind: 'wagePayment',
                                amountPaise: wagesDuePaise,
                                date,
                                method,
                                note,
                                draftId: `payrun_${payRunState.runId}_${mId}_wagePayment`
                            });
                            if (wRes && wRes.id) receiptIds.push(wRes.id);
                        }
                        if (expensesDuePaise > 0) {
                            const eRes = await recordMemberTransaction({
                                memberId: mId,
                                kind: 'expensePayment',
                                amountPaise: expensesDuePaise,
                                date,
                                method,
                                note,
                                draftId: `payrun_${payRunState.runId}_${mId}_expensePayment`
                            });
                            if (eRes && eRes.id) receiptIds.push(eRes.id);
                        }
                        payRunState.entries[mId] = {
                            status: 'confirmed',
                            receiptIds,
                            errorMsg: ''
                        };
                        savePayRunState();
                        renderMemberPaymentsSection();
                        renderWagesTable();
                        renderPayRunPanel();
                        showToast('Transfer Confirmed', `Settled Pay Roll transfer (${receiptIds.join(', ') || 'saved'}).`, 'success');
                    } catch (err) {
                        payRunState.entries[mId] = {
                            status: 'failed',
                            receiptIds: [],
                            errorMsg: err.message || 'Transfer confirmation rejected'
                        };
                        savePayRunState();
                        renderPayRunPanel();
                        showToast('Transfer Failed', err.message || 'Could not confirm transfer; balance left outstanding.', 'danger');
                    }
                    return;
                }

                const failBtn = e.target.closest('.js-payrun-fail');
                if (failBtn) {
                    if (!window.isSuperAdmin) return;
                    const mId = failBtn.dataset.memberId;
                    payRunState.entries[mId] = {
                        ...(payRunState.entries[mId] || {}),
                        status: 'failed',
                        errorMsg: 'Marked failed before settlement'
                    };
                    savePayRunState();
                    renderPayRunPanel();
                    showToast('Marked Failed', 'Transfer marked failed; employee balance remains outstanding.', 'warning');
                }
            });
        }
    }

    function renderMemberPaymentsSection() {
        const selectEl = document.getElementById('memberPaymentMemberSelect');
        const heroWagesDueEl = document.getElementById('mpHeroWagesDue');
        const heroProgressEl = document.getElementById('mpHeroProgressBar');
        const wagesMetaEl = document.getElementById('mpWagesMeta');
        const heroPaidMetaEl = document.getElementById('mpHeroPaidMeta');
        const wagesDueEl = document.getElementById('mpWagesDue');
        const wagesStatusBadgeEl = document.getElementById('mpWagesStatusBadge');
        const loansDueEl = document.getElementById('mpLoansDue');
        const expensesDueEl = document.getElementById('mpExpensesDue');
        const totalOwedEl = document.getElementById('mpTotalOwed');
        const receiptListEl = document.getElementById('mpReceiptBlocksList');
        const loadMoreBtn = document.getElementById('mpHistoryLoadMoreBtn');
        const ambiguousWrap = document.getElementById('mpAmbiguousWrap');
        const ambiguousList = document.getElementById('mpAmbiguousList');

        if (!selectEl && !receiptListEl) return;

        if (!selectedPaymentMemberId && selectEl && selectEl.value) {
            selectedPaymentMemberId = selectEl.value;
        }
        if (selectedPaymentMemberId && selectEl && selectEl.value !== selectedPaymentMemberId) {
            selectEl.value = selectedPaymentMemberId;
        }

        renderEmployeeChips();
        updateMemberPaymentsAccessUI();

        // Ambiguous legacy tasks panel (requires explicit per-record owner assignment)
        const ambiguousTasks = trackerTasks.filter(t => resolveTaskMemberId(t, trackerMembers).status === 'ambiguous');
        if (ambiguousWrap && ambiguousList) {
            if (ambiguousTasks.length > 0) {
                ambiguousWrap.style.display = 'block';
                ambiguousList.innerHTML = '';
                ambiguousTasks.forEach(task => {
                    const res = resolveTaskMemberId(task, trackerMembers);
                    const candidates = res.candidates || trackerMembers;
                    const row = document.createElement('div');
                    row.style.cssText = 'display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.75rem;padding:0.6rem 0.75rem;border-radius:8px;background:var(--bg-surface);border:1px solid var(--status-warning-border);';
                    const options = candidates.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(formatMemberOptionLabel(c, trackerMembers))}</option>`).join('');
                    row.innerHTML = `
                        <div style="font-size:0.82rem;color:var(--text-primary);">
                            <strong>${escapeHtml(task.dateStr)}</strong> — ${escapeHtml(task.name || task.wageCategory)}
                            <span style="color:var(--text-secondary);">(${escapeHtml(task.memberName)}, ${task.hours || 0}h, ${escapeHtml(formatSettlementDisplayRupees(Math.round(getTaskCalculatedCost(task) * 100)))})</span>
                        </div>
                        ${window.isSuperAdmin ? `
                            <div style="display:flex;gap:0.5rem;align-items:center;">
                                <select id="ambig_sel_${escapeHtml(task.id)}" class="mp-light-select" style="min-width:170px;">
                                    <option value="">Identify owner...</option>
                                    ${options}
                                </select>
                                <button type="button" class="mp-inline-save-cta js-assign-ambiguous" data-task-id="${escapeHtml(task.id)}" style="flex:0 0 auto;padding:0.35rem 0.75rem;font-size:0.78rem;">Assign</button>
                            </div>
                        ` : `<span style="font-size:0.78rem;color:var(--status-warning-text);">Needs Super Admin assignment</span>`}
                    `;
                    ambiguousList.appendChild(row);
                });
                if (!ambiguousList.dataset.boundDelegation) {
                    ambiguousList.dataset.boundDelegation = 'true';
                    ambiguousList.addEventListener('click', (e) => {
                        const btn = e.target.closest('.js-assign-ambiguous');
                        if (!btn || !btn.dataset.taskId) return;
                        const sel = document.getElementById(`ambig_sel_${btn.dataset.taskId}`);
                        window.assignAmbiguousTaskMember(btn.dataset.taskId, sel ? sel.value : '');
                    });
                }
            } else {
                ambiguousWrap.style.display = 'none';
                ambiguousList.innerHTML = '';
            }
        }

        if (!selectedPaymentMemberId) {
            if (heroWagesDueEl) heroWagesDueEl.textContent = '₹0';
            if (heroProgressEl) heroProgressEl.style.width = '0%';
            if (wagesMetaEl) wagesMetaEl.textContent = 'Earned ₹0';
            if (heroPaidMetaEl) heroPaidMetaEl.textContent = 'Paid ₹0';
            if (wagesDueEl) wagesDueEl.textContent = '₹0';
            if (wagesStatusBadgeEl) wagesStatusBadgeEl.style.display = 'none';
            if (loansDueEl) loansDueEl.textContent = '₹0';
            if (expensesDueEl) expensesDueEl.textContent = '₹0';
            if (totalOwedEl) totalOwedEl.textContent = '₹0';
            if (receiptListEl) receiptListEl.innerHTML = '<p class="mp-empty-state">Select an employee to view balances and settlement history.</p>';
            if (loadMoreBtn) loadMoreBtn.style.display = 'none';
            renderPayRunPanel();
            return;
        }

        const balances = computeMemberBalancesPaise(selectedPaymentMemberId, trackerTasks, trackerMembers, memberPaymentTotalsById);
        const memberTxs = memberTransactions.filter(tx => tx.memberId === selectedPaymentMemberId);

        const wageStr = formatSettlementDisplayRupees(balances.wagesDuePaise);
        const wageWithCreditHtml = balances.wagesDuePaise < 0
            ? `${escapeHtml(wageStr)} <span class="mp-status-pill adjustment" style="font-size:0.68rem;">Credit</span>`
            : escapeHtml(wageStr);

        if (heroWagesDueEl) heroWagesDueEl.innerHTML = wageWithCreditHtml;
        if (wagesDueEl) wagesDueEl.innerHTML = wageWithCreditHtml;

        if (wagesStatusBadgeEl) {
            wagesStatusBadgeEl.style.display = 'inline-flex';
            if (balances.wagesDuePaise <= 0) {
                wagesStatusBadgeEl.className = 'mp-status-pill cleared';
                wagesStatusBadgeEl.textContent = 'Cleared';
            } else if (balances.totalWagesPaidPaise > 0) {
                wagesStatusBadgeEl.className = 'mp-status-pill partly-paid';
                wagesStatusBadgeEl.textContent = 'Partly paid';
            } else {
                wagesStatusBadgeEl.className = 'mp-status-pill unpaid';
                wagesStatusBadgeEl.textContent = 'Outstanding';
            }
        }
        const paidDisplayPaise = Math.max(0, balances.totalWagesPaidPaise);
        const wageBasePaise = Math.max(0, balances.wagesDuePaise + paidDisplayPaise);
        const progressPct = wageBasePaise > 0
            ? Math.min(100, Math.round((paidDisplayPaise / wageBasePaise) * 100))
            : (balances.wagesDuePaise <= 0 && (balances.earnedPaise > 0 || paidDisplayPaise > 0) ? 100 : 0);

        if (heroProgressEl) heroProgressEl.style.width = `${progressPct}%`;
        if (wagesMetaEl) wagesMetaEl.textContent = `Earned ${formatSettlementDisplayRupees(wageBasePaise)}`;
        if (heroPaidMetaEl) heroPaidMetaEl.textContent = `Paid ${formatSettlementDisplayRupees(paidDisplayPaise)}`;

        if (expensesDueEl) expensesDueEl.textContent = formatSettlementDisplayRupees(balances.expensesDuePaise);
        if (loansDueEl) loansDueEl.textContent = formatSettlementDisplayRupees(balances.loansDuePaise);
        if (totalOwedEl) totalOwedEl.textContent = formatSettlementDisplayRupees(balances.totalOwedPaise);

        // Filter & paginate dated receipt blocks independently
        const catFilter = document.getElementById('mpHistoryCategoryFilter')?.value || 'all';
        const methodFilter = document.getElementById('mpHistoryMethodFilter')?.value || 'all';

        let combinedHistory = [...memberTxs, ...balances.historicalPaidItems].sort((a, b) => {
            const cCmp = (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0);
            if (cCmp !== 0) return cCmp;
            return String(b.date || '').localeCompare(String(a.date || ''));
        });

        if (catFilter !== 'all') {
            combinedHistory = combinedHistory.filter(item => {
                const grp = (mpKindMeta[item.kind] || {}).categoryGroup || '';
                return grp === catFilter;
            });
        }
        if (methodFilter !== 'all') {
            combinedHistory = combinedHistory.filter(item => (item.method || '') === methodFilter);
        }

        const visibleHistory = combinedHistory.slice(0, mpHistoryLimit);
        if (loadMoreBtn) {
            loadMoreBtn.style.display = combinedHistory.length > mpHistoryLimit ? 'inline-block' : 'none';
        }

        renderReceiptCards(visibleHistory, receiptListEl);
        if (activeMpTab === 'payrun') {
            renderPayRunPanel();
        }
    }

    // Settlement Action Modal (Opaque Light Dialog with Pinned Member ID, Auto-Focus & Live Preview)
    const settlementModal = document.getElementById('settlementActionModal');
    const settlementModalForm = document.getElementById('settlementModalForm');
    const smKindSelect = document.getElementById('smKindSelect');
    const smAmountInput = document.getElementById('smAmountInput');
    const smTargetItemGroup = document.getElementById('smTargetItemGroup');
    const smTargetItemSelect = document.getElementById('smTargetItemSelect');
    const smPreviewBox = document.getElementById('smPreviewBox');
    const smErrorBanner = document.getElementById('smErrorBanner');
    const smPinnedBadge = document.getElementById('smPinnedEmployeeBadge');

    function setSettlementModalError(msg = '') {
        if (!smErrorBanner) return;
        if (!msg) {
            smErrorBanner.style.display = 'none';
            smErrorBanner.textContent = '';
        } else {
            smErrorBanner.style.display = 'block';
            smErrorBanner.textContent = msg;
        }
    }

    function refreshSettlementModalState(prefillAmount = false) {
        if (!smKindSelect) return;
        const targetId = pinnedModalMemberId || selectedPaymentMemberId;
        const kind = smKindSelect.value;
        const isPayment = kind === 'wagePayment' || kind === 'expensePayment' || kind === 'loanPayment';
        if (smTargetItemGroup) smTargetItemGroup.style.display = isPayment ? 'block' : 'none';

        if (isPayment && smTargetItemSelect) {
            const cat = kind === 'wagePayment' ? 'wage' : (kind === 'expensePayment' ? 'expense' : 'loan');
            const openItems = computeOpenSettlementItems(targetId, cat, trackerTasks, trackerMembers, memberTransactions);
            smTargetItemSelect.innerHTML = '<option value="">Oldest open items first (Auto)</option>';
            openItems.forEach(it => {
                smTargetItemSelect.innerHTML += `<option value="${escapeHtml(it.itemId)}">${escapeHtml(it.dateLabel || it.workDate)} — ${escapeHtml(it.description)} (${formatRupeesFromPaise(it.remainingPaise)} due)</option>`;
            });
        }
        if (prefillAmount && smAmountInput) {
            const availPaise = getMemberAvailableDuePaise(targetId, kind);
            smAmountInput.value = availPaise > 0 ? (availPaise / 100).toFixed(2) : '';
        }
        if (smPreviewBox && smAmountInput) {
            const amtPaise = rupeesToPaise(smAmountInput.value);
            smPreviewBox.innerHTML = buildSettlementPreviewText({
                memberId: targetId,
                kind,
                amountPaise: amtPaise,
                targetItemId: smTargetItemSelect ? smTargetItemSelect.value : ''
            });
        }
    }

    function openSettlementModal(defaultKind = 'wagePayment') {
        if (!window.isSuperAdmin) {
            showToast('Permission Denied', 'Only Super Admins can record payments.', 'danger');
            return;
        }
        if (!selectedPaymentMemberId) {
            showToast('Select Employee', 'Please select an employee first.', 'danger');
            return;
        }
        if (!settlementModal) return;

        // Pin currently selected employee ID so chip switches during submit cannot retarget the ledger
        pinnedModalMemberId = selectedPaymentMemberId;
        draftSettlementModalTxId = generateDraftTransactionId();
        setSettlementModalError('');

        const emp = trackerMembers.find(m => m.id === pinnedModalMemberId);
        if (smPinnedBadge) {
            const label = emp ? formatMemberOptionLabel(emp, trackerMembers) : pinnedModalMemberId;
            smPinnedBadge.textContent = `Employee: ${label} · ID: ${pinnedModalMemberId}`;
        }

        const titleEl = document.getElementById('settlementModalTitle');
        if (titleEl) titleEl.textContent = 'Record payment';
        if (smKindSelect) smKindSelect.value = defaultKind;
        const smDate = document.getElementById('smDateInput');
        if (smDate) {
            const t = new Date();
            smDate.value = formatLocalIsoDate(t.getFullYear(), t.getMonth(), t.getDate());
        }
        const smNote = document.getElementById('smNoteInput');
        if (smNote) smNote.value = '';
        refreshSettlementModalState(true);
        settlementModal.style.display = 'flex';
        setTimeout(() => {
            if (smAmountInput) {
                smAmountInput.focus();
                smAmountInput.select();
            }
        }, 30);
    }

    document.getElementById('mpOpenPayModalBtn')?.addEventListener('click', () => openSettlementModal('wagePayment'));
    const closeSettlementBtn = document.getElementById('closeSettlementModalBtn');
    const closeSettlementModal = () => {
        if (settlementModal) settlementModal.style.display = 'none';
        setSettlementModalError('');
    };
    closeSettlementBtn?.addEventListener('click', closeSettlementModal);
    closeSettlementBtn?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            closeSettlementModal();
        }
    });
    document.getElementById('smCancelBtn')?.addEventListener('click', closeSettlementModal);
    window.addEventListener('click', (e) => {
        if (settlementModal && e.target === settlementModal) closeSettlementModal();
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && settlementModal && settlementModal.style.display === 'flex') {
            closeSettlementModal();
        }
    });

    smKindSelect?.addEventListener('change', () => {
        setSettlementModalError('');
        refreshSettlementModalState(true);
    });
    smTargetItemSelect?.addEventListener('change', () => {
        const targetId = pinnedModalMemberId || selectedPaymentMemberId;
        if (smTargetItemSelect.value && smAmountInput && smKindSelect) {
            const cat = smKindSelect.value === 'wagePayment' ? 'wage' : (smKindSelect.value === 'expensePayment' ? 'expense' : 'loan');
            const items = computeOpenSettlementItems(targetId, cat, trackerTasks, trackerMembers, memberTransactions);
            const chosen = items.find(i => i.itemId === smTargetItemSelect.value);
            if (chosen) smAmountInput.value = (chosen.remainingPaise / 100).toFixed(2);
        }
        refreshSettlementModalState(false);
    });
    smAmountInput?.addEventListener('input', () => {
        setSettlementModalError('');
        refreshSettlementModalState(false);
    });

    let isSavingSettlementModal = false;
    settlementModalForm?.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!window.isSuperAdmin || isSavingSettlementModal) return;
        const submitBtn = document.getElementById('smSubmitBtn');
        const origText = submitBtn ? submitBtn.textContent : 'Save payment';
        isSavingSettlementModal = true;
        setSettlementModalError('');
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = 'Saving...';
        }
        try {
            const targetId = pinnedModalMemberId || selectedPaymentMemberId;
            const kind = smKindSelect.value;
            const amountPaise = rupeesToPaise(smAmountInput.value);
            const date = document.getElementById('smDateInput').value;
            const method = document.getElementById('smMethodSelect').value;
            const note = document.getElementById('smNoteInput').value.trim();
            const targetItemId = smTargetItemSelect ? smTargetItemSelect.value : '';

            if (!draftSettlementModalTxId) draftSettlementModalTxId = generateDraftTransactionId();
            const result = await recordMemberTransaction({
                memberId: targetId,
                kind,
                amountPaise,
                date,
                method,
                note,
                draftId: draftSettlementModalTxId,
                targetItemId
            });
            if (result.status === 'created') {
                draftSettlementModalTxId = generateDraftTransactionId();
                if (result.totals) memberPaymentTotalsById[targetId] = result.totals;
                if (result.receipt && !memberTransactions.some(t => t.id === result.id)) {
                    memberTransactions.unshift(result.receipt);
                }
                if (settlementModal) settlementModal.style.display = 'none';
                renderMemberPaymentsSection();
                renderWagesTable();
                showToast('Payment Recorded', `${(mpKindMeta[kind] || {}).label || kind} settled (${formatRupeesFromPaise(amountPaise)}).`, 'success');
            } else if (result.status === 'duplicate') {
                draftSettlementModalTxId = generateDraftTransactionId();
                if (settlementModal) settlementModal.style.display = 'none';
                renderMemberPaymentsSection();
                showToast('Already Recorded', 'This receipt was already saved (duplicate retry prevented).', 'info');
            }
        } catch (err) {
            // Keep amount and reference in the form when saving fails
            console.error('Settlement modal error:', err);
            setSettlementModalError(err.message || 'Could not save payment.');
            showToast('Rejected', err.message || 'Could not save payment.', 'danger');
        } finally {
            isSavingSettlementModal = false;
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.textContent = origText;
            }
        }
    });

    // Inline Card Balance Pencil Edit Delegation
    document.getElementById('mpSettlementTabPanel')?.addEventListener('click', async (e) => {
        const editBtn = e.target.closest('.js-inline-edit-btn');
        if (editBtn) {
            if (!window.isSuperAdmin || !selectedPaymentMemberId) return;
            const cat = editBtn.dataset.editCategory;
            closeAllInlineBalanceEditors();
            const bal = computeMemberBalancesPaise(selectedPaymentMemberId, trackerTasks, trackerMembers, memberPaymentTotalsById);
            const curPaise = cat === 'wage' ? bal.wagesDuePaise : (cat === 'expense' ? bal.expensesDuePaise : bal.loansDuePaise);
            const wrapId = cat === 'wage' ? 'mpEditWagesWrap' : (cat === 'expense' ? 'mpEditExpensesWrap' : 'mpEditLoansWrap');
            const inputId = cat === 'wage' ? 'mpEditWagesInput' : (cat === 'expense' ? 'mpEditExpensesInput' : 'mpEditLoansInput');
            const noteId = cat === 'wage' ? 'mpEditWagesNote' : (cat === 'expense' ? 'mpEditExpensesNote' : 'mpEditLoansNote');
            const wrap = document.getElementById(wrapId);
            const input = document.getElementById(inputId);
            const note = document.getElementById(noteId);
            if (input) input.value = (Math.max(0, curPaise) / 100).toFixed(2);
            if (note) note.value = '';
            if (wrap) wrap.style.display = 'grid';
            setTimeout(() => { input?.focus(); input?.select(); }, 20);
            return;
        }

        const cancelBtn = e.target.closest('.js-inline-cancel-btn');
        if (cancelBtn) {
            closeAllInlineBalanceEditors();
            return;
        }

        const saveBtn = e.target.closest('.js-inline-save-btn');
        if (saveBtn) {
            if (!window.isSuperAdmin || !selectedPaymentMemberId) return;
            const cat = saveBtn.dataset.editCategory;
            const inputId = cat === 'wage' ? 'mpEditWagesInput' : (cat === 'expense' ? 'mpEditExpensesInput' : 'mpEditLoansInput');
            const noteId = cat === 'wage' ? 'mpEditWagesNote' : (cat === 'expense' ? 'mpEditExpensesNote' : 'mpEditLoansNote');
            const targetBalancePaise = rupeesToPaise(document.getElementById(inputId)?.value);
            const note = (document.getElementById(noteId)?.value || '').trim();
            saveBtn.disabled = true;
            try {
                const res = await recordMemberBalanceAdjustment({
                    memberId: selectedPaymentMemberId,
                    targetCategory: cat,
                    targetBalancePaise,
                    note
                });
                closeAllInlineBalanceEditors();
                if (res.status === 'created') {
                    if (res.totals) memberPaymentTotalsById[selectedPaymentMemberId] = res.totals;
                    if (res.receipt && !memberTransactions.some(t => t.id === res.id)) {
                        memberTransactions.unshift(res.receipt);
                    }
                    renderMemberPaymentsSection();
                    renderWagesTable();
                    showToast('Balance Updated', 'Adjustment event saved with before/after snapshot.', 'success');
                }
            } catch (err) {
                showToast('Adjustment Failed', err.message || 'Could not adjust balance.', 'danger');
            } finally {
                saveBtn.disabled = false;
            }
        }
    });

    // Employee Settlement & Pay Run Sub-Tab Controls
    function switchMemberPaymentsTab(tabName) {
        activeMpTab = tabName === 'payrun' ? 'payrun' : 'settlement';
        const setBtn = document.getElementById('mpTabSettlementBtn');
        const payBtn = document.getElementById('mpTabPayRunBtn');
        const setPanel = document.getElementById('mpSettlementTabPanel');
        const payPanel = document.getElementById('mpPayRunTabPanel');

        if (setBtn) {
            setBtn.classList.toggle('active', activeMpTab === 'settlement');
            setBtn.setAttribute('aria-selected', activeMpTab === 'settlement' ? 'true' : 'false');
        }
        if (payBtn) {
            payBtn.classList.toggle('active', activeMpTab === 'payrun');
            payBtn.setAttribute('aria-selected', activeMpTab === 'payrun' ? 'true' : 'false');
        }
        if (setPanel) setPanel.style.display = activeMpTab === 'settlement' ? 'block' : 'none';
        if (payPanel) payPanel.style.display = activeMpTab === 'payrun' ? 'block' : 'none';
        if (activeMpTab === 'payrun') renderPayRunPanel();
    }

    document.getElementById('mpTabSettlementBtn')?.addEventListener('click', () => switchMemberPaymentsTab('settlement'));
    document.getElementById('mpTabPayRunBtn')?.addEventListener('click', () => switchMemberPaymentsTab('payrun'));
    document.getElementById('mpPayRunSelectAll')?.addEventListener('change', (e) => {
        if (!window.isSuperAdmin) return;
        const checked = Boolean(e.target.checked);
        trackerMembers.forEach(m => {
            const bal = computeMemberBalancesPaise(m.id, trackerTasks, trackerMembers, memberPaymentTotalsById);
            const hasPayable = (Math.max(0, bal.wagesDuePaise) + Math.max(0, bal.expensesDuePaise)) > 0;
            const entry = payRunState.entries && payRunState.entries[m.id];
            if (hasPayable && !(entry && entry.status === 'confirmed')) {
                payRunState.selectedIds[m.id] = checked;
            }
        });
        savePayRunState();
        renderPayRunPanel();
    });
    document.getElementById('mpPayRunRefreshBtn')?.addEventListener('click', () => {
        const t = new Date();
        payRunState = {
            runId: `run_${Date.now().toString(36)}`,
            active: false,
            date: formatLocalIsoDate(t.getFullYear(), t.getMonth(), t.getDate()),
            method: document.getElementById('mpPayRunMethodSelect')?.value || 'UPI',
            refPrefix: document.getElementById('mpPayRunRefPrefixInput')?.value || '',
            selectedIds: {},
            entries: {}
        };
        savePayRunState();
        renderPayRunPanel();
        showToast('Pay Roll Refreshed', 'Reloaded live tracker wages and approved reimbursements.', 'info');
    });
    document.getElementById('mpNewPayRunBtn')?.addEventListener('click', () => {
        if (!window.isSuperAdmin) return;
        const t = new Date();
        const queuedEntries = {};
        let queuedCount = 0;
        trackerMembers.forEach(m => {
            const bal = computeMemberBalancesPaise(m.id, trackerTasks, trackerMembers, memberPaymentTotalsById);
            const payable = Math.max(0, bal.wagesDuePaise) + Math.max(0, bal.expensesDuePaise);
            const isChecked = payable > 0 && payRunState.selectedIds[m.id] !== false;
            if (isChecked) {
                queuedEntries[m.id] = { status: 'pending', receiptIds: [], errorMsg: '' };
                queuedCount += 1;
            }
        });
        if (queuedCount === 0) {
            showToast('No Payable Employees Selected', 'Select at least one employee with wages or reimbursements due.', 'warning');
            return;
        }
        payRunState = {
            runId: `run_${Date.now().toString(36)}`,
            active: true,
            date: document.getElementById('mpPayRunDateInput')?.value || formatLocalIsoDate(t.getFullYear(), t.getMonth(), t.getDate()),
            method: document.getElementById('mpPayRunMethodSelect')?.value || 'UPI',
            refPrefix: document.getElementById('mpPayRunRefPrefixInput')?.value || '',
            selectedIds: payRunState.selectedIds,
            entries: queuedEntries
        };
        savePayRunState();
        renderPayRunPanel();
        showToast('Pay Roll Batch Ready', `Approved ${queuedCount} employee(s) for transfer confirmation. Confirm each row after bank transfer.`, 'info');
    });

    // Member Payments filter & hidden select listeners
    const memberPaymentMemberSelect = document.getElementById('memberPaymentMemberSelect');
    if (memberPaymentMemberSelect) {
        memberPaymentMemberSelect.addEventListener('change', (e) => {
            selectedPaymentMemberId = e.target.value;
            mpHistoryLimit = 15;
            draftSettlementModalTxId = generateDraftTransactionId();
            closeAllInlineBalanceEditors();
            renderMemberPaymentsSection();
        });
    }

    document.getElementById('mpHistoryCategoryFilter')?.addEventListener('change', () => {
        mpHistoryLimit = 15;
        renderMemberPaymentsSection();
    });
    document.getElementById('mpHistoryMethodFilter')?.addEventListener('change', () => {
        mpHistoryLimit = 15;
        renderMemberPaymentsSection();
    });
    document.getElementById('mpHistoryLoadMoreBtn')?.addEventListener('click', () => {
        mpHistoryLimit += 15;
        renderMemberPaymentsSection();
    });
    document.getElementById('mpResetOfflineBtn')?.addEventListener('click', () => {
        if (!window.isSuperAdmin || !db || !db.isOfflineSandbox) return;
        if (!confirm('Reset offline test data back to default sample balances?')) return;
        db.resetSeedData();
        if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(PAYRUN_STORAGE_KEY);
        payRunState = loadPayRunState();
        selectedPaymentMemberId = 'EMP-001';
        renderMemberPaymentsSection();
        showToast('Offline Data Reset', 'Sample employees, tasks, and ₹5,000 / ₹120 / ₹1,000 test ledger restored.', 'info');
    });

    // Expose pure helpers for verification/testing
    window.MemberPaymentsHelpers = {
        rupeesToPaise,
        formatRupeesFromPaise,
        resolveTaskMemberId,
        buildWageEntries,
        computeOpenSettlementItems,
        allocatePaymentOldestFirst,
        computeMemberAllTimeWageStats,
        computeMemberBalancesPaise,
        recordMemberTransaction,
        recordMemberBalanceAdjustment,
        reverseMemberTransaction,
        switchMemberPaymentsTab
    };

    // Modal Operations// Modals controllers
    const trackerAddModal = document.getElementById('trackerAddModal');
    const trackerMemberModal = document.getElementById('trackerMemberModal');
    
    const sidebarCreateTaskBtn = document.getElementById('sidebarCreateTaskBtn');
    const trackerLogHoursBtn = document.getElementById('trackerLogHoursBtn');
    const headerLogHoursBtn = document.getElementById('headerLogHoursBtn');
    
    const closeTrackerAddModalBtn = document.getElementById('closeTrackerAddModalBtn');
    const closeTrackerMemberModalBtn = document.getElementById('closeTrackerMemberModalBtn');

    let currentEditingTaskId = null;

    // Open log hours modal
    function openLogHoursModal() {
        currentEditingTaskId = null;
        document.getElementById('trackerAddForm').reset();
        trackerAddModal.querySelector('h2').textContent = 'Log Work Details';
        const delBtn = document.getElementById('deleteTaskBtn');
        if (delBtn) delBtn.style.display = 'none';
        trackerAddModal.style.display = 'flex';
    }

    if (sidebarCreateTaskBtn) sidebarCreateTaskBtn.addEventListener('click', openLogHoursModal);
    if (trackerLogHoursBtn) trackerLogHoursBtn.addEventListener('click', openLogHoursModal);
    if (headerLogHoursBtn) headerLogHoursBtn.addEventListener('click', openLogHoursModal);

    window.openAddTaskPopup = (memberName, dateStr, memberId = '') => {
        currentEditingTaskId = null;
        document.getElementById('trackerAddForm').reset();
        trackerAddModal.querySelector('h2').textContent = 'Log Work Details';
        
        const memberSelect = document.getElementById('taskMemberSelect');
        const dateSelect = document.getElementById('taskDateSelect');
        
        if (memberSelect) {
            let targetId = memberId;
            if (!targetId && memberName) {
                const matches = trackerMembers.filter(m => (m.name || '').trim().toLowerCase() === memberName.trim().toLowerCase());
                if (matches.length === 1) targetId = matches[0].id;
            }
            memberSelect.value = targetId || '';
        }
        if (dateSelect) dateSelect.value = dateStr;
        
        const delBtn = document.getElementById('deleteTaskBtn');
        if (delBtn) delBtn.style.display = 'none';
        
        trackerAddModal.style.display = 'flex';
    };

    document.getElementById('wageCategory')?.addEventListener('change', () => window.toggleWageFields());

    window.toggleWageFields = function() {
        const cat = document.getElementById('wageCategory').value;
        const dFields = document.getElementById('deliveryFields');
        const mFields = document.getElementById('meetingFields');
        if (dFields) dFields.style.display = (cat === 'delivery') ? 'block' : 'none';
        if (mFields) mFields.style.display = (cat === 'meeting') ? 'block' : 'none';
    };

    window.startEditTask = (taskId) => {
        const task = trackerTasks.find(t => t.id === taskId);
        if (!task) return;
        currentEditingTaskId = taskId;
        
        trackerAddModal.querySelector('h2').textContent = 'Edit Work Details';
        const resolved = resolveTaskMemberId(task, trackerMembers);
        document.getElementById('taskMemberSelect').value = resolved.status === 'matched' ? resolved.memberId : '';
        const dateSelectEl = document.getElementById('taskDateSelect');
        if (dateSelectEl) {
            if (task.dateStr && !Array.from(dateSelectEl.options).some(o => o.value === task.dateStr)) {
                const opt = document.createElement('option');
                opt.value = task.dateStr;
                opt.textContent = task.dateStr;
                dateSelectEl.appendChild(opt);
            }
            dateSelectEl.value = task.dateStr || '';
        }
        document.getElementById('taskName').value = task.name;
        
        document.getElementById('wageCategory').value = (task.wageCategory || 'production').toLowerCase();
        if (typeof toggleWageFields === 'function') toggleWageFields();
        
        document.getElementById('taskHours').value = task.hours;
        document.getElementById('hasVehicle').checked = task.hasVehicle || false;
        document.getElementById('commissionAmount').value = task.commissionAmount || '';
        document.getElementById('taskStatus').value = (task.status || 'completed').toLowerCase();
        
        const delBtn = document.getElementById('deleteTaskBtn');
        if (delBtn) delBtn.style.display = 'block';
        
        trackerAddModal.style.display = 'flex';
    };

    if (closeTrackerAddModalBtn) {
        closeTrackerAddModalBtn.addEventListener('click', () => { trackerAddModal.style.display = 'none'; });
    }
    if (closeTrackerMemberModalBtn) {
        closeTrackerMemberModalBtn.addEventListener('click', () => { trackerMemberModal.style.display = 'none'; });
    }
    
    // Add Member column trigger
    const addMemberBtn = document.getElementById('addMemberBtn');
    if (addMemberBtn) {
        addMemberBtn.addEventListener('click', () => {
            document.getElementById('trackerMemberForm').reset();
            trackerMemberModal.style.display = 'flex';
        });
    }

    // Save/Edit task form submit (with double-submit lock + memberId + explicit year/month/isoDate)
    const trackerAddForm = document.getElementById('trackerAddForm');
    let isSavingTrackerTask = false;
    if (trackerAddForm) {
        trackerAddForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (isSavingTrackerTask) return;

            const submitBtn = trackerAddForm.querySelector('button[type="submit"]');
            const origBtnText = submitBtn ? submitBtn.textContent : 'Save Log Entry';
            isSavingTrackerTask = true;
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = 'Saving...';
            }

            const selectedMemberId = document.getElementById('taskMemberSelect').value;
            const selectedMemberObj = trackerMembers.find(m => m.id === selectedMemberId);
            const memberId = selectedMemberObj ? selectedMemberObj.id : selectedMemberId;
            const memberName = selectedMemberObj ? selectedMemberObj.name : '';
            const dateStr = document.getElementById('taskDateSelect').value;
            const name = document.getElementById('taskName').value.trim();
            const wageCategory = document.getElementById('wageCategory').value;
            const hours = parseFloat(document.getElementById('taskHours').value) || 0;
            const hasVehicle = document.getElementById('hasVehicle').checked;
            const commissionAmount = parseFloat(document.getElementById('commissionAmount').value) || 0;
            const status = document.getElementById('taskStatus').value;
            
            let calculatedCost = 0;
            if (wageCategory === 'production') {
                calculatedCost = hours <= 4 ? 100 : 200;
            } else if (wageCategory === 'delivery') {
                calculatedCost = hasVehicle ? 150 : 50;
            } else if (wageCategory === 'meeting') {
                calculatedCost = commissionAmount;
            }

            const dayMatch = (dateStr || '').match(/\d+/);
            const selectedDay = dayMatch ? parseInt(dayMatch[0], 10) : new Date().getDate();
            let taskYear = viewYear;
            let taskMonth = viewMonth;
            if (currentEditingTaskId) {
                const existingTask = trackerTasks.find(t => t.id === currentEditingTaskId);
                if (existingTask && existingTask.dateStr === dateStr && typeof existingTask.year === 'number' && typeof existingTask.month === 'number') {
                    taskYear = existingTask.year;
                    taskMonth = existingTask.month;
                }
            }

            const submitData = {
                memberId,
                memberName,
                dateStr,
                year: taskYear,
                month: taskMonth,
                isoDate: formatLocalIsoDate(taskYear, taskMonth, selectedDay),
                name,
                status,
                wageCategory,
                hours,
                hasVehicle,
                commissionAmount,
                calculatedCost,
                updatedAt: Date.now()
            };

            try {
                if (currentEditingTaskId) {
                    await db.collection('tracker_tasks').doc(currentEditingTaskId).update(submitData);
                    showToast('Log Entry Saved', 'Task updated successfully.', 'success');
                } else {
                    submitData.createdAt = Date.now();
                    submitData.paymentStatus = 'pending'; // New tasks start as Pending
                    await db.collection('tracker_tasks').add(submitData);
                    showToast('Work Hours Logged', 'Logged new hours successfully.', 'success');
                }
                trackerAddModal.style.display = 'none';
            } catch (err) {
                console.error(err);
                showToast('Error', 'Failed to log hours.', 'danger');
            } finally {
                isSavingTrackerTask = false;
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = origBtnText;
                }
            }
        });
    }

    // Add Member form submit (with double-submit lock)
    const trackerMemberForm = document.getElementById('trackerMemberForm');
    let isSavingTrackerMember = false;
    if (trackerMemberForm) {
        trackerMemberForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (isSavingTrackerMember) return;

            const submitBtn = trackerMemberForm.querySelector('button[type="submit"]');
            const origBtnText = submitBtn ? submitBtn.textContent : 'Add to Team';
            isSavingTrackerMember = true;
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = 'Adding...';
            }

            const name = document.getElementById('memberName').value.trim();
            const role = document.getElementById('memberRole').value.trim();

            try {
                await db.collection('tracker_members').add({
                    name, role, createdAt: Date.now()
                });
                trackerMemberModal.style.display = 'none';
                showToast('Member Added', `${name} added to the team columns.`, 'success');
            } catch (err) {
                console.error(err);
                showToast('Error', 'Failed to add member.', 'danger');
            } finally {
                isSavingTrackerMember = false;
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = origBtnText;
                }
            }
        });
    }

    // (Month Navigation Listeners are set up above near other filter listeners)

    // Delete team member & clean tasks (safe for duplicate names)
    window.deleteMember = async (memberId, memberName) => {
        if (confirm(`Are you sure you want to delete team member ${memberName}? All their logged tasks will also be deleted.`)) {
            try {
                const sameNameCount = trackerMembers.filter(m => (m.name || '').trim().toLowerCase() === (memberName || '').trim().toLowerCase()).length;
                await db.collection('tracker_members').doc(memberId).delete();
                
                const batch = db.batch();
                const idSnap = await db.collection('tracker_tasks').where('memberId', '==', memberId).get();
                idSnap.forEach(doc => batch.delete(doc.ref));

                if (sameNameCount <= 1) {
                    const nameSnap = await db.collection('tracker_tasks').where('memberName', '==', memberName).get();
                    nameSnap.forEach(doc => {
                        if (!doc.data().memberId) batch.delete(doc.ref);
                    });
                }
                await batch.commit();
                
                showToast('Member Deleted', `${memberName} and their tasks have been removed.`, 'success');
            } catch (e) {
                console.error("Error deleting member", e);
                showToast('Error', 'Failed to delete member.', 'danger');
            }
        }
    };

    // Delete task log listener
    const deleteTaskBtn = document.getElementById('deleteTaskBtn');
    if (deleteTaskBtn) {
        deleteTaskBtn.addEventListener('click', async () => {
            if (currentEditingTaskId && confirm('Are you sure you want to delete this log entry?')) {
                try {
                    await db.collection('tracker_tasks').doc(currentEditingTaskId).delete();
                    trackerAddModal.style.display = 'none';
                    showToast('Log Entry Deleted', 'Task log removed.', 'success');
                } catch (err) {
                    console.error(err);
                    showToast('Error', 'Failed to delete log entry.', 'danger');
                }
            }
        });
    }

    // Window clicks to close modals
    window.addEventListener('click', (e) => {
        if (e.target === trackerAddModal) trackerAddModal.style.display = 'none';
        if (e.target === trackerMemberModal) trackerMemberModal.style.display = 'none';
    });

    // =========================================================================
    // NEATCREW TOOLBAR & TWO-AXIS SCROLL INTERACTIONS
    // =========================================================================

    // 1. Search Filtering
    const trackerSearchInput = document.getElementById('trackerSearchInput');
    if (trackerSearchInput) {
        trackerSearchInput.addEventListener('input', (e) => {
            window.trackerSearchQuery = (e.target.value || '').trim();
            renderCalendarGrid();
        });
    }

    // 2. Profile Dropdown Toggle
    const profileWidget = document.getElementById('neatcrewProfileWidget');
    const profileMenu = document.getElementById('profileMenu');
    if (profileWidget && profileMenu) {
        profileWidget.addEventListener('click', (e) => {
            e.stopPropagation();
            profileMenu.classList.toggle('show');
            profileWidget.classList.toggle('active');
        });
        document.addEventListener('click', (e) => {
            if (!profileWidget.contains(e.target)) {
                profileMenu.classList.remove('show');
                profileWidget.classList.remove('active');
            }
        });
    }

    // 3. Two-Axis Scroll Affordance Controls & Synchronization
    const gridViewport = document.getElementById('neatcrewGridViewport');
    const thumbH = document.getElementById('neatcrewThumbH');
    const trackH = document.getElementById('neatcrewTrackH');

    window.updateHorizontalScrollIndicator = function() {
        if (!gridViewport || !trackH || !thumbH) return;
        const maxScrollLeft = gridViewport.scrollWidth - gridViewport.clientWidth;
        if (maxScrollLeft > 0) {
            const ratio = gridViewport.scrollLeft / maxScrollLeft;
            const availableWidth = trackH.clientWidth - thumbH.clientWidth;
            thumbH.style.transform = `translateX(${ratio * availableWidth}px)`;
            thumbH.style.display = 'block';
        } else {
            thumbH.style.display = 'none';
        }
    };

    if (gridViewport) {
        gridViewport.addEventListener('scroll', window.updateHorizontalScrollIndicator, { passive: true });
        window.addEventListener('resize', window.updateHorizontalScrollIndicator);
    }

    document.getElementById('scrollMembersLeftBtn')?.addEventListener('click', () => {
        gridViewport?.scrollBy({ left: -220, behavior: 'smooth' });
    });

    document.getElementById('scrollMembersRightBtn')?.addEventListener('click', () => {
        gridViewport?.scrollBy({ left: 220, behavior: 'smooth' });
    });

    window.scrollGridRight = () => {
        gridViewport?.scrollBy({ left: 220, behavior: 'smooth' });
    };

    // 4. Header Logout Button fallback
    document.getElementById('headerLogoutBtn')?.addEventListener('click', () => {
        clearSensitiveSessionKeys();
        checkAuth();
    });

    // 5. Month Display click jumps to current month
    document.getElementById('monthPickerTrigger')?.addEventListener('click', () => {
        const currentMonthBtn = document.getElementById('currentMonthBtn');
        if (currentMonthBtn) currentMonthBtn.click();
    });

    // 6. Settings Link in Sidebar opens Alert Settings modal
    document.getElementById('sidebarSettingsBtn')?.addEventListener('click', () => {
        const notifModal = document.getElementById('notifModal');
        if (notifModal) notifModal.style.display = 'flex';
    });

    // =========================================================================
    // 7. WORKSYNC SANDBOX: QR SCANNING, GEOFENCING, SHIFTS & CALENDAR
    // Disconnected Local Sandbox Mode — NEVER reads or writes live Firestore.
    // =========================================================================
    const QR_SANDBOX_STORAGE_KEY = 'worksync_qr_sandbox_v1';
    const WORKER_NAME_STORAGE_KEY = 'worksync_worker';
    const WORKER_PIN_STORAGE_KEY = 'worksync_pin';
    const GPS_FRESH_MAX_AGE_MS = 15000;
    const SHIFT_COOLDOWN_MS = 5000;

    // Register lightweight PWA service worker on HTTP(S) origins only
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator && window.location && /^https?:$/.test(window.location.protocol)) {
        navigator.serviceWorker.register('../sw.js').catch(err => {
            console.debug('Service worker registration skipped:', err);
        });
    }

    /**
     * Converts degrees to radians for spherical geometry calculations.
     * @param {number} deg Angle in degrees.
     * @returns {number} Angle in radians.
     */
    function toRadians(deg) {
        return (Number(deg) * Math.PI) / 180;
    }

    /**
     * Computes great-circle distance in meters between two WGS84 coordinates.
     * @param {number} lat1 Latitude 1.
     * @param {number} lng1 Longitude 1.
     * @param {number} lat2 Latitude 2.
     * @param {number} lng2 Longitude 2.
     * @returns {number} Distance in meters.
     */
    function calculateHaversineMeters(lat1, lng1, lat2, lng2) {
        const R = 6371000;
        const dLat = toRadians(lat2 - lat1);
        const dLng = toRadians(lng2 - lng1);
        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) *
            Math.sin(dLng / 2) * Math.sin(dLng / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return R * c;
    }

    /**
     * Parses a physical QR label string using PROD_<ITEM> / DELIV_<ITEM> conventions.
     * @param {string} rawText Decoded QR string.
     * @returns {object} Parsed descriptor with validity, prefix, action, and itemSlug.
     */
    function parseQrCode(rawText) {
        const cleaned = String(rawText || '').trim().toUpperCase();
        const match = cleaned.match(/^(PROD|DELIV)_([A-Z0-9_]+)$/);
        if (!match) {
            return {
                valid: false,
                rawCode: cleaned,
                reason: 'Invalid QR code. Expected PROD_<ITEM> or DELIV_<ITEM>.'
            };
        }
        const prefix = match[1];
        const itemSlug = match[2].toLowerCase();
        return {
            valid: true,
            prefix,
            action: prefix === 'PROD' ? 'PRODUCTION' : 'DELIVERY',
            itemSlug,
            rawCode: cleaned
        };
    }

    /**
     * Formats an internal slug like floor_cleaner into a readable title.
     * @param {string} slug Normalized item key.
     * @returns {string} Human-readable label.
     */
    function formatItemTitle(slug) {
        return String(slug || '')
            .split('_')
            .filter(Boolean)
            .map(part => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
            .join(' ');
    }

    /**
     * Formats a Date or timestamp into local YYYY-MM-DD key without UTC drift.
     * @param {Date|number} dateInput Date instance or epoch ms.
     * @returns {string} YYYY-MM-DD string.
     */
    function getLocalDateKey(dateInput = Date.now()) {
        const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    }

    /**
     * Checks whether a GPS fix is valid and captured within the freshness window.
     * @param {object|null} coords GPS coordinate fix.
     * @param {number} nowMs Current epoch ms.
     * @param {number} maxAgeMs Maximum allowed fix age in ms.
     * @returns {boolean} True if fresh and finite.
     */
    function isGpsFresh(coords, nowMs = Date.now(), maxAgeMs = GPS_FRESH_MAX_AGE_MS) {
        if (!coords || !Number.isFinite(Number(coords.lat)) || !Number.isFinite(Number(coords.lng))) {
            return false;
        }
        if (coords.simulated) return true;
        const ts = Number(coords.timestamp || 0);
        return ts > 0 && (nowMs - ts) <= maxAgeMs;
    }

    /**
     * Validates a GPS coordinate against configured geofence zones for a specific action.
     * Applies accuracy buffer: Math.max(0, distance - accuracy) <= radiusMeters.
     * @param {'PRODUCTION'|'DELIVERY'} action Action implied by scanned QR prefix.
     * @param {object} coords Current GPS fix ({ lat, lng, accuracy, timestamp }).
     * @param {object} zonesMap Map of geofence zone objects.
     * @returns {object} Validation result with allowed flag, matched zone, and metrics.
     */
    function validateGeofence(action, coords, zonesMap) {
        if (!coords || !Number.isFinite(Number(coords.lat)) || !Number.isFinite(Number(coords.lng))) {
            return { allowed: false, reason: 'GPS coordinates unavailable. Capture fresh location first.' };
        }
        if (!isGpsFresh(coords)) {
            return { allowed: false, reason: 'GPS reading is older than 15 seconds. Refresh GPS to continue.' };
        }

        const allZones = Object.values(zonesMap || {});
        const eligibleZones = allZones.filter(z => Array.isArray(z.allowedActions) && z.allowedActions.includes(action));

        if (eligibleZones.length === 0) {
            return {
                allowed: false,
                reason: `No geofence zone configured to allow ${action}. Ask a Super Admin to configure one.`
            };
        }

        const acc = Math.max(0, Number(coords.accuracy) || 0);
        const evaluations = eligibleZones.map(zone => {
            const rawDist = calculateHaversineMeters(Number(coords.lat), Number(coords.lng), Number(zone.lat), Number(zone.lng));
            const effectiveDist = Math.max(0, rawDist - acc);
            const radius = Math.max(1, Number(zone.radiusMeters) || 50);
            return {
                zone,
                rawDistanceMeters: rawDist,
                effectiveDistanceMeters: effectiveDist,
                accuracyMeters: acc,
                within: effectiveDist <= radius
            };
        }).sort((a, b) => a.effectiveDistanceMeters - b.effectiveDistanceMeters);

        const match = evaluations.find(e => e.within);
        if (match) {
            return {
                allowed: true,
                ...match,
                reason: `Verified inside ${match.zone.label} (${Math.round(match.rawDistanceMeters)}m from center, +/-${Math.round(acc)}m GPS, limit ${match.zone.radiusMeters}m).`
            };
        }

        const nearest = evaluations[0];
        const mismatchedZones = allZones.filter(z => Array.isArray(z.allowedActions) && !z.allowedActions.includes(action));
        const wrongActionHit = mismatchedZones.find(z => {
            const d = calculateHaversineMeters(Number(coords.lat), Number(coords.lng), Number(z.lat), Number(z.lng));
            return Math.max(0, d - acc) <= (Number(z.radiusMeters) || 50);
        });

        const wrongZoneHint = wrongActionHit
            ? ` You appear to be inside "${wrongActionHit.label}", which does not permit ${action}.`
            : '';

        return {
            allowed: false,
            ...nearest,
            reason: `Outside permitted ${action} zone (${Math.round(nearest.effectiveDistanceMeters)}m effective distance vs ${nearest.zone.radiusMeters}m radius of ${nearest.zone.label}).${wrongZoneHint}`
        };
    }

    /**
     * Returns a clean default sandbox dataset (strictly localStorage only).
     * @returns {object} Initial disconnected sandbox store.
     */
    function createDefaultQrSandboxState() {
        return {
            inventory: {
                dishwasher: 42,
                floor_cleaner: 36,
                bathroom_cleaner: 24,
                phenyl: 30,
                glass_cleaner: 18,
                handwash: 25
            },
            geofences: {
                production: {
                    id: 'production',
                    label: 'Production Table Zone',
                    lat: 19.076000,
                    lng: 72.877700,
                    radiusMeters: 50,
                    allowedActions: ['PRODUCTION'],
                    updatedAt: Date.now()
                },
                warehouse_delivery: {
                    id: 'warehouse_delivery',
                    label: 'Dispatch Exit Gate',
                    lat: 19.076550,
                    lng: 72.878150,
                    radiusMeters: 40,
                    allowedActions: ['DELIVERY'],
                    updatedAt: Date.now()
                }
            },
            production_tasks: [],
            logs: []
        };
    }

    /**
     * Loads the sandbox store from localStorage, falling back cleanly on parse issues.
     * @returns {object} Persisted or seeded sandbox store.
     */
    function loadQrSandboxState() {
        try {
            const raw = localStorage.getItem(QR_SANDBOX_STORAGE_KEY);
            if (!raw) {
                const seeded = createDefaultQrSandboxState();
                localStorage.setItem(QR_SANDBOX_STORAGE_KEY, JSON.stringify(seeded));
                return seeded;
            }
            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== 'object') return createDefaultQrSandboxState();
            return {
                inventory: parsed.inventory || createDefaultQrSandboxState().inventory,
                geofences: (parsed.geofences && Object.keys(parsed.geofences).length > 0)
                    ? parsed.geofences
                    : createDefaultQrSandboxState().geofences,
                production_tasks: Array.isArray(parsed.production_tasks) ? parsed.production_tasks : [],
                logs: Array.isArray(parsed.logs) ? parsed.logs : []
            };
        } catch (e) {
            return createDefaultQrSandboxState();
        }
    }

    let sandboxState = loadQrSandboxState();
    let latestGpsFix = null;
    let html5QrInstance = null;
    let isCameraRunning = false;
    let isScannerProcessingFrame = false;
    let pendingScanState = null; // { parsed, coords, geoResult }
    let calViewYear = new Date().getFullYear();
    let calViewMonth = new Date().getMonth();
    let calSelectedDateKey = getLocalDateKey();

    // Preserve a detached reference ONLY for a verified real Super Admin previewing lower roles
    let detachedGeofenceCard = null;
    const geofenceCardEl = document.getElementById('geofenceSetupCard');
    const geofenceAnchorParent = geofenceCardEl ? geofenceCardEl.parentNode : null;
    let geofencePlaceholderComment = null;
    if (geofenceCardEl && geofenceAnchorParent) {
        geofencePlaceholderComment = document.createComment('geofence-setup-anchor');
        geofenceAnchorParent.insertBefore(geofencePlaceholderComment, geofenceCardEl);
        // Hide until auth resolves so non-Super Admins never see a brief flash
        geofenceCardEl.style.display = 'none';
    }

    function saveQrSandboxState() {
        localStorage.setItem(QR_SANDBOX_STORAGE_KEY, JSON.stringify(sandboxState));
    }

    /**
     * Enforces Super Admin DOM visibility and removal for #geofenceSetupCard and preview controls.
     */
    window.syncQrGeofenceRoleAccess = function syncQrGeofenceRoleAccess() {
        const previewWrap = document.getElementById('sandboxRolePreviewWrap');
        const previewSelect = document.getElementById('sandboxRolePreviewSelect');

        if (!window.realIsSuperAdmin) {
            detachedGeofenceCard = null;
            document.getElementById('geofenceSetupCard')?.remove();
            if (previewWrap) previewWrap.remove();
            return;
        }

        if (previewWrap) previewWrap.style.display = 'flex';
        if (previewSelect) {
            previewSelect.value = localStorage.getItem('worksync_sandbox_role_preview') || 'actual';
        }

        const currentCard = document.getElementById('geofenceSetupCard');
        if (!window.isSuperAdmin) {
            if (currentCard) {
                detachedGeofenceCard = currentCard;
                currentCard.remove();
            }
            return;
        }

        if (!currentCard && detachedGeofenceCard && geofencePlaceholderComment && geofencePlaceholderComment.parentNode) {
            geofencePlaceholderComment.parentNode.insertBefore(detachedGeofenceCard, geofencePlaceholderComment.nextSibling);
        }

        const activeCard = document.getElementById('geofenceSetupCard');
        if (activeCard) {
            activeCard.style.display = 'block';
            renderGeofenceZoneSelector();
        }
    };

    function formatClockTime(ms) {
        if (!ms) return '--:--';
        return new Date(ms).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    }

    function getSavedWorkerIdentity() {
        return {
            name: (localStorage.getItem(WORKER_NAME_STORAGE_KEY) || '').trim(),
            pin: (localStorage.getItem(WORKER_PIN_STORAGE_KEY) || '').trim()
        };
    }

    function loadWorkerIdentityInputs() {
        const nameInput = document.getElementById('qrWorkerNameInput');
        const pinInput = document.getElementById('qrWorkerPinInput');
        const saved = getSavedWorkerIdentity();
        if (nameInput && !nameInput.value) {
            nameInput.value = saved.name || '';
        }
        if (pinInput && !pinInput.value) {
            pinInput.value = saved.pin || '';
        }
    }

    function updateGpsStatusBadge() {
        const badge = document.getElementById('qrGpsStatusBadge');
        if (!badge) return;
        if (!latestGpsFix) {
            badge.className = 'qr-gps-badge stale';
            badge.textContent = 'GPS: Not Captured';
            return;
        }
        if (latestGpsFix.simulated) {
            badge.className = 'qr-gps-badge fresh';
            badge.textContent = `GPS: Sandbox Preset (+/-${Math.round(latestGpsFix.accuracy)}m)`;
            return;
        }
        const ageSec = Math.max(0, Math.floor((Date.now() - latestGpsFix.timestamp) / 1000));
        const fresh = ageSec <= (GPS_FRESH_MAX_AGE_MS / 1000);
        badge.className = `qr-gps-badge ${fresh ? 'fresh' : 'stale'}`;
        badge.textContent = fresh
            ? `GPS: Live +/-${Math.round(latestGpsFix.accuracy)}m (${ageSec}s ago)`
            : `GPS: Stale (${ageSec}s) - Refresh`;
    }

    function requestFreshLiveGps() {
        return new Promise((resolve, reject) => {
            if (!navigator.geolocation) {
                reject(new Error('Geolocation API is not supported on this device/browser.'));
                return;
            }
            const badge = document.getElementById('qrGpsStatusBadge');
            if (badge) badge.textContent = 'GPS: Acquiring high-accuracy fix...';
            navigator.geolocation.getCurrentPosition(
                pos => {
                    latestGpsFix = {
                        lat: Number(pos.coords.latitude),
                        lng: Number(pos.coords.longitude),
                        accuracy: Number(pos.coords.accuracy) || 15,
                        timestamp: Date.now(),
                        simulated: false
                    };
                    updateGpsStatusBadge();
                    resolve(latestGpsFix);
                },
                err => {
                    updateGpsStatusBadge();
                    reject(new Error(err.message || 'Unable to acquire GPS fix.'));
                },
                { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 }
            );
        });
    }

    async function startCameraScanner() {
        const readerEl = document.getElementById('qrReaderMount');
        const statusDot = document.getElementById('scanStatusDot');
        const hintEl = document.getElementById('qrCameraHint');
        if (!readerEl) return;

        if (isCameraRunning) return;
        if (typeof Html5Qrcode === 'undefined') {
            if (hintEl) hintEl.textContent = 'Camera library unavailable offline. Use Sandbox Simulator below.';
            return;
        }

        try {
            // Pair live camera startup with a fresh GPS capture attempt
            requestFreshLiveGps().catch(() => {});

            html5QrInstance = html5QrInstance || new Html5Qrcode('qrReaderMount');
            isCameraRunning = true;
            isScannerProcessingFrame = false;
            if (statusDot) statusDot.classList.add('active');
            if (hintEl) hintEl.textContent = 'Live rear camera active. Point at green PROD_ or blue DELIV_ label.';

            await html5QrInstance.start(
                { facingMode: 'environment' },
                { fps: 10, qrbox: { width: 220, height: 220 } },
                async decodedText => {
                    if (isScannerProcessingFrame) return;
                    isScannerProcessingFrame = true;
                    try {
                        let coords = latestGpsFix;
                        if (!isGpsFresh(coords) || (coords && coords.simulated)) {
                            try {
                                coords = await requestFreshLiveGps();
                            } catch (gpsErr) {
                                showToast('GPS Required', gpsErr.message, 'danger');
                                await stopCameraScanner(false);
                                return;
                            }
                        }
                        await handleDecodedQrScan(decodedText, coords);
                        await stopCameraScanner(false);
                    } finally {
                        isScannerProcessingFrame = false;
                    }
                },
                () => {}
            );
        } catch (err) {
            isCameraRunning = false;
            if (statusDot) statusDot.classList.remove('active');
            if (hintEl) {
                hintEl.textContent = 'Camera permission denied or no rear camera available. Use Sandbox Simulator below.';
            }
        }
    }

    async function stopCameraScanner(closeDrawer = false) {
        const statusDot = document.getElementById('scanStatusDot');
        const drawer = document.getElementById('adminScannerDrawer');
        if (statusDot) statusDot.classList.remove('active');

        if (html5QrInstance && isCameraRunning) {
            try {
                await html5QrInstance.stop();
                await html5QrInstance.clear();
            } catch (err) {
                console.debug('Camera stop cleanup:', err);
            }
        }
        isCameraRunning = false;
        isScannerProcessingFrame = false;
        if (closeDrawer && drawer) {
            drawer.style.display = 'none';
        }
    }

    function findActiveShiftForWorkerItem(workerName, itemSlug) {
        const targetWorker = String(workerName || '').trim().toLowerCase();
        return sandboxState.production_tasks.find(t =>
            t.status === 'IN_PROGRESS' &&
            String(t.employeeName || '').trim().toLowerCase() === targetWorker &&
            t.item === itemSlug
        ) || null;
    }

    function startProductionShift(workerName, parsedQr, coords) {
        const now = Date.now();
        const shift = {
            id: `shift_${now}_${Math.random().toString(36).slice(2, 7)}`,
            employeeName: workerName,
            item: parsedQr.itemSlug,
            qrCode: parsedQr.rawCode,
            status: 'IN_PROGRESS',
            entryTime: now,
            exitTime: null,
            durationMinutes: 0,
            date: getLocalDateKey(now),
            coords: { lat: coords.lat, lng: coords.lng, accuracy: coords.accuracy }
        };
        sandboxState.production_tasks.unshift(shift);
        saveQrSandboxState();
        renderQrTrackerPanels();
        return shift;
    }

    function completeProductionShift(shiftId, nowMs = Date.now()) {
        const idx = sandboxState.production_tasks.findIndex(t => t.id === shiftId);
        if (idx === -1) return null;
        const shift = sandboxState.production_tasks[idx];
        const durationMinutes = Math.max(1, Math.round((nowMs - Number(shift.entryTime || nowMs)) / 60000));
        sandboxState.production_tasks[idx] = {
            ...shift,
            status: 'COMPLETED',
            exitTime: nowMs,
            durationMinutes
        };
        saveQrSandboxState();
        renderQrTrackerPanels();
        return sandboxState.production_tasks[idx];
    }

    /**
     * Commits a verified QR quantity change in the local disconnected sandbox.
     * @param {object} scanPayload Pending scan descriptor ({ parsed, coords }).
     * @param {number} quantity Positive integer count.
     * @param {string} workerName Verified worker display name.
     * @returns {object} Result with before/after stock and log entry.
     */
    function commitSandboxStockAction(scanPayload, quantity, workerName) {
        const qty = parseInt(quantity, 10);
        if (!Number.isInteger(qty) || qty <= 0) {
            throw new Error('Quantity must be a positive whole number.');
        }
        if (!workerName || !String(workerName).trim()) {
            throw new Error('Worker name is required.');
        }
        const { parsed, coords } = scanPayload;
        if (!parsed || !parsed.valid) {
            throw new Error('Invalid or missing QR scan payload.');
        }
        const currentQty = Number(sandboxState.inventory[parsed.itemSlug] || 0);
        const nextQty = parsed.action === 'PRODUCTION' ? currentQty + qty : currentQty - qty;
        sandboxState.inventory[parsed.itemSlug] = nextQty;

        const now = Date.now();
        const logEntry = {
            id: `qrlog_${now}_${Math.random().toString(36).slice(2, 7)}`,
            date: getLocalDateKey(now),
            timestamp: now,
            action: parsed.action,
            item: parsed.itemSlug,
            qrCode: parsed.rawCode,
            quantity: qty,
            worker: String(workerName).trim(),
            coords: { lat: coords.lat, lng: coords.lng, accuracy: coords.accuracy }
        };
        sandboxState.logs.unshift(logEntry);
        saveQrSandboxState();
        renderSandboxStockStrip();
        renderQrTrackerPanels();
        return { previousQty: currentQty, newQty: nextQty, logEntry };
    }

    function updateShiftPanelUI(workerName, parsedQr) {
        const shiftBox = document.getElementById('qrShiftControlBox');
        const statusText = document.getElementById('qrShiftStatusText');
        const startBtn = document.getElementById('qrStartShiftBtn');
        const endBtn = document.getElementById('qrEndShiftBtn');
        if (!shiftBox || !statusText || !startBtn || !endBtn) return;

        if (parsedQr.action !== 'PRODUCTION') {
            shiftBox.style.display = 'none';
            return;
        }

        shiftBox.style.display = 'block';
        const activeShift = findActiveShiftForWorkerItem(workerName, parsedQr.itemSlug);
        if (activeShift) {
            const elapsedMin = Math.max(0, Math.round((Date.now() - activeShift.entryTime) / 60000));
            statusText.innerHTML = `<span class="qr-active-worker-pill">ACTIVE SHIFT</span> ${escapeHtml(workerName)} · ${escapeHtml(formatItemTitle(parsedQr.itemSlug))} · started ${formatClockTime(activeShift.entryTime)} (${elapsedMin}m)`;
            startBtn.style.display = 'none';
            endBtn.style.display = 'inline-flex';
            endBtn.dataset.shiftId = activeShift.id;
        } else {
            statusText.textContent = `No open shift for ${formatItemTitle(parsedQr.itemSlug)}.`;
            startBtn.style.display = 'inline-flex';
            endBtn.style.display = 'none';
        }
    }

    /**
     * Handles any decoded QR payload (live camera or desktop sandbox simulator).
     * Enforces worker identity, QR naming format, fresh GPS, geofence action rules, and shift lifecycle.
     * @param {string} rawText Decoded QR string.
     * @param {object} coords GPS coordinate fix.
     */
    async function handleDecodedQrScan(rawText, coords) {
        const emptyState = document.getElementById('qrEmptyScanState');
        const detectedPanel = document.getElementById('qrDetectedPanel');
        const badgeEl = document.getElementById('qrDetectedActionBadge');
        const itemLabelEl = document.getElementById('qrDetectedItemLabel');
        const geoMsgEl = document.getElementById('qrGeofenceResultMsg');
        const qtyForm = document.getElementById('qrQuantityForm');
        const qtySubmitBtn = document.getElementById('qrQtySubmitBtn');

        const worker = getSavedWorkerIdentity();
        if (!worker.name) {
            showToast('Worker Required', 'Save Worker Name & 4-digit PIN before scanning.', 'warning');
            document.getElementById('qrWorkerNameInput')?.focus();
            return;
        }

        const parsed = parseQrCode(rawText);
        if (emptyState) emptyState.style.display = 'none';
        if (detectedPanel) detectedPanel.style.display = 'block';

        if (!parsed.valid) {
            pendingScanState = null;
            if (badgeEl) {
                badgeEl.className = 'qr-action-badge';
                badgeEl.textContent = 'INVALID QR';
            }
            if (itemLabelEl) itemLabelEl.textContent = rawText || 'Unknown code';
            if (geoMsgEl) {
                geoMsgEl.style.borderColor = '#ef4444';
                geoMsgEl.style.color = '#fca5a5';
                geoMsgEl.textContent = parsed.reason;
            }
            if (qtyForm) qtyForm.style.display = 'none';
            showToast('Invalid QR Code', parsed.reason, 'danger');
            return;
        }

        const geoResult = validateGeofence(parsed.action, coords, sandboxState.geofences);
        if (badgeEl) {
            badgeEl.className = `qr-action-badge ${parsed.action === 'PRODUCTION' ? 'prod' : 'deliv'}`;
            badgeEl.textContent = parsed.action;
        }
        if (itemLabelEl) {
            itemLabelEl.textContent = `${formatItemTitle(parsed.itemSlug)} (${parsed.rawCode})`;
        }

        if (!geoResult.allowed) {
            pendingScanState = null;
            if (geoMsgEl) {
                geoMsgEl.style.borderColor = '#ef4444';
                geoMsgEl.style.color = '#fca5a5';
                geoMsgEl.textContent = geoResult.reason;
            }
            if (qtyForm) qtyForm.style.display = 'none';
            document.getElementById('qrShiftControlBox')?.style && (document.getElementById('qrShiftControlBox').style.display = 'none');
            showToast('Geofence Blocked', geoResult.reason, 'danger');
            return;
        }

        pendingScanState = { parsed, coords, geoResult };
        if (geoMsgEl) {
            geoMsgEl.style.borderColor = 'rgba(34, 197, 94, 0.45)';
            geoMsgEl.style.color = '#86efac';
            geoMsgEl.textContent = geoResult.reason;
        }

        // Shift Check-In / Check-Out workflow for PRODUCTION scans
        if (parsed.action === 'PRODUCTION') {
            const existingShift = findActiveShiftForWorkerItem(worker.name, parsed.itemSlug);
            if (!existingShift) {
                startProductionShift(worker.name, parsed, coords);
                showToast('Shift Started', `Check-in recorded for ${worker.name} (${formatItemTitle(parsed.itemSlug)}).`, 'success');
            } else {
                const elapsedMs = Date.now() - Number(existingShift.entryTime || 0);
                if (elapsedMs < SHIFT_COOLDOWN_MS) {
                    showToast('Double-Scan Guard', 'Shift just started (<5s cooldown). Use Complete / End Shift or wait 5s.', 'warning');
                } else {
                    const completed = completeProductionShift(existingShift.id);
                    showToast('Shift Completed', `${worker.name} finished ${formatItemTitle(parsed.itemSlug)} (${completed.durationMinutes} min).`, 'success');
                }
            }
        }

        updateShiftPanelUI(worker.name, parsed);
        if (qtyForm) qtyForm.style.display = 'block';
        if (qtySubmitBtn) {
            qtySubmitBtn.textContent = parsed.action === 'PRODUCTION'
                ? `Log +Produced Units (${formatItemTitle(parsed.itemSlug)})`
                : `Log -Dispatched Units (${formatItemTitle(parsed.itemSlug)})`;
        }
    }

    function renderSandboxStockStrip() {
        const strip = document.getElementById('qrSandboxStockStrip');
        if (!strip) return;
        const entries = Object.entries(sandboxState.inventory || {});
        if (entries.length === 0) {
            strip.innerHTML = '';
            return;
        }
        strip.innerHTML = entries.map(([slug, count]) => {
            const qty = Number(count) || 0;
            const warnStyle = qty < 0 ? 'border-color:rgba(245,158,11,0.6);color:#fcd34d;' : '';
            return `<span class="qr-stock-chip" style="${warnStyle}">${escapeHtml(formatItemTitle(slug))}: <strong>${qty}</strong></span>`;
        }).join('');
    }

    function renderGeofenceZoneSelector() {
        const select = document.getElementById('geofenceZoneSelect');
        if (!select) return;
        const currentVal = select.value;
        const zones = Object.values(sandboxState.geofences || {});
        select.innerHTML = '';
        zones.forEach(z => {
            const opt = document.createElement('option');
            opt.value = z.id;
            opt.textContent = `${z.label} (${(z.allowedActions || []).join('/')})`;
            select.appendChild(opt);
        });
        const nextSelected = (currentVal && sandboxState.geofences[currentVal])
            ? currentVal
            : (zones[0] ? zones[0].id : '');
        if (nextSelected) {
            select.value = nextSelected;
            populateGeofenceForm(nextSelected);
        }
    }

    function populateGeofenceForm(zoneId) {
        const zone = sandboxState.geofences[zoneId];
        if (!zone) return;
        const idInput = document.getElementById('gfZoneIdInput');
        const labelInput = document.getElementById('gfZoneLabelInput');
        const latInput = document.getElementById('gfLatInput');
        const lngInput = document.getElementById('gfLngInput');
        const radiusInput = document.getElementById('gfRadiusInput');
        const prodCheck = document.getElementById('gfAllowProdCheck');
        const delivCheck = document.getElementById('gfAllowDelivCheck');
        const delBtn = document.getElementById('gfDeleteZoneBtn');

        if (idInput) {
            idInput.value = zone.id;
            idInput.readOnly = zone.id === 'production' || zone.id === 'warehouse_delivery';
        }
        if (labelInput) labelInput.value = zone.label || '';
        if (latInput) latInput.value = Number(zone.lat).toFixed(6);
        if (lngInput) lngInput.value = Number(zone.lng).toFixed(6);
        if (radiusInput) radiusInput.value = zone.radiusMeters || 50;
        if (prodCheck) prodCheck.checked = Array.isArray(zone.allowedActions) && zone.allowedActions.includes('PRODUCTION');
        if (delivCheck) delivCheck.checked = Array.isArray(zone.allowedActions) && zone.allowedActions.includes('DELIVERY');
        if (delBtn) delBtn.disabled = zone.id === 'production' || zone.id === 'warehouse_delivery';
    }

    function renderQrPrintableLabels() {
        const grid = document.getElementById('qrLabelsGrid');
        if (!grid) return;

        const labelSpecs = [
            { code: 'PROD_DISHWASHER', kind: 'prod', title: 'Dishwasher — Production' },
            { code: 'PROD_FLOOR_CLEANER', kind: 'prod', title: 'Floor Cleaner — Production' },
            { code: 'PROD_PHENYL', kind: 'prod', title: 'Phenyl — Production' },
            { code: 'PROD_BATHROOM_CLEANER', kind: 'prod', title: 'Bathroom Cleaner — Production' },
            { code: 'PROD_GLASS_CLEANER', kind: 'prod', title: 'Glass Cleaner — Production' },
            { code: 'PROD_HANDWASH', kind: 'prod', title: 'Handwash — Production' },
            { code: 'DELIV_DISHWASHER', kind: 'deliv', title: 'Dishwasher — Dispatch' },
            { code: 'DELIV_FLOOR_CLEANER', kind: 'deliv', title: 'Floor Cleaner — Dispatch' },
            { code: 'DELIV_PHENYL', kind: 'deliv', title: 'Phenyl — Dispatch' },
            { code: 'DELIV_HANDWASH', kind: 'deliv', title: 'Handwash — Dispatch' }
        ];

        grid.innerHTML = labelSpecs.map(spec => {
            let qrSvgHtml = `<div style="padding:1rem;border:1px dashed #94a3b8;font-family:monospace;font-size:0.75rem;">${escapeHtml(spec.code)}</div>`;
            if (typeof qrcode === 'function') {
                const qr = qrcode(0, 'M');
                qr.addData(spec.code);
                qr.make();
                qrSvgHtml = qr.createSvgTag({ cellSize: 4, margin: 2 });
            }
            const tagText = spec.kind === 'prod' ? 'GREEN · PRODUCTION TABLE' : 'BLUE · DISPATCH GATE';
            return `
                <div class="qr-label-card ${spec.kind}">
                    <span class="qr-label-tag">${tagText}</span>
                    <div style="margin:0.45rem auto;display:flex;justify-content:center;">${qrSvgHtml}</div>
                    <div style="font-weight:700;font-size:0.85rem;color:#111827;">${escapeHtml(spec.title)}</div>
                    <div style="font-family:monospace;font-size:0.78rem;color:#475569;margin-top:0.15rem;">${escapeHtml(spec.code)}</div>
                </div>
            `;
        }).join('');
    }

    function renderQrCalendar() {
        const labelEl = document.getElementById('qrCalendarMonthLabel');
        const gridEl = document.getElementById('qrCalendarGrid');
        const detailEl = document.getElementById('qrCalendarDayDetail');
        if (!gridEl) return;

        const firstOfMonth = new Date(calViewYear, calViewMonth, 1);
        const monthName = firstOfMonth.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
        if (labelEl) labelEl.textContent = monthName;

        const dailyTotals = {};
        (sandboxState.logs || []).forEach(log => {
            const key = log.date || getLocalDateKey(log.timestamp);
            if (!dailyTotals[key]) dailyTotals[key] = { prod: 0, deliv: 0, items: [] };
            if (log.action === 'PRODUCTION') dailyTotals[key].prod += Number(log.quantity || 0);
            else if (log.action === 'DELIVERY') dailyTotals[key].deliv += Number(log.quantity || 0);
            dailyTotals[key].items.push(log);
        });

        const firstWeekday = firstOfMonth.getDay();
        const daysInMonth = new Date(calViewYear, calViewMonth + 1, 0).getDate();
        let html = '';

        for (let i = 0; i < firstWeekday; i++) {
            html += `<div class="qr-cal-cell empty"></div>`;
        }

        for (let day = 1; day <= daysInMonth; day++) {
            const dateKey = `${calViewYear}-${String(calViewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const dayData = dailyTotals[dateKey];
            const isSelected = dateKey === calSelectedDateKey;
            const prodBadge = dayData && dayData.prod > 0
                ? `<span class="qr-cal-badge prod">+${dayData.prod} Prod</span>`
                : '';
            const delivBadge = dayData && dayData.deliv > 0
                ? `<span class="qr-cal-badge deliv">-${dayData.deliv} Deliv</span>`
                : '';

            html += `
                <button type="button" class="qr-cal-cell${isSelected ? ' selected' : ''}" data-date-key="${dateKey}">
                    <span class="qr-cal-day">${day}</span>
                    ${prodBadge}
                    ${delivBadge}
                </button>
            `;
        }

        gridEl.innerHTML = html;
        gridEl.querySelectorAll('.qr-cal-cell[data-date-key]').forEach(btn => {
            btn.addEventListener('click', () => {
                calSelectedDateKey = btn.dataset.dateKey;
                renderQrCalendar();
            });
        });

        if (detailEl) {
            const logsForDay = (sandboxState.logs || []).filter(l => (l.date || getLocalDateKey(l.timestamp)) === calSelectedDateKey);
            const shiftsForDay = (sandboxState.production_tasks || []).filter(s => s.date === calSelectedDateKey);
            if (logsForDay.length === 0 && shiftsForDay.length === 0) {
                detailEl.textContent = `${calSelectedDateKey}: No QR scans or shift logs recorded yet in local sandbox.`;
            } else {
                const logLines = logsForDay.map(l =>
                    `${formatClockTime(l.timestamp)} · ${escapeHtml(l.worker)} · ${l.action === 'PRODUCTION' ? '+' : '-'}${l.quantity} ${escapeHtml(formatItemTitle(l.item))} (${escapeHtml(l.action)})`
                );
                const shiftLines = shiftsForDay.map(s => {
                    const mins = s.status === 'IN_PROGRESS'
                        ? Math.max(0, Math.round((Date.now() - s.entryTime) / 60000))
                        : s.durationMinutes;
                    return `Shift: ${escapeHtml(s.employeeName)} · ${escapeHtml(formatItemTitle(s.item))} · ${s.status} (${mins}m)`;
                });
                detailEl.innerHTML = `<strong>${escapeHtml(calSelectedDateKey)}</strong><br>${[...logLines, ...shiftLines].join('<br>')}`;
            }
        }
    }

    function renderQrTrackerPanels() {
        const stripEl = document.getElementById('qrActiveShiftStrip');
        const shiftsBody = document.getElementById('qrShiftsBody');

        const activeShifts = (sandboxState.production_tasks || []).filter(t => t.status === 'IN_PROGRESS');
        if (stripEl) {
            if (activeShifts.length === 0) {
                stripEl.innerHTML = `<span style="font-size:0.84rem;color:var(--text-secondary);">Active / On-Shift: None currently clocked in via QR.</span>`;
            } else {
                stripEl.innerHTML = `<strong style="font-size:0.84rem;margin-right:0.35rem;">Active / On-Shift:</strong>` +
                    activeShifts.map(s => {
                        const mins = Math.max(0, Math.round((Date.now() - s.entryTime) / 60000));
                        return `<span class="qr-active-worker-pill">${escapeHtml(s.employeeName)} · ${escapeHtml(formatItemTitle(s.item))} (${mins}m) <button type="button" class="qr-inline-end-shift" data-shift-id="${escapeHtml(s.id)}" style="margin-left:0.35rem;background:none;border:none;color:inherit;text-decoration:underline;cursor:pointer;font-weight:700;">End</button></span>`;
                    }).join('');
                stripEl.querySelectorAll('.qr-inline-end-shift').forEach(btn => {
                    btn.addEventListener('click', () => {
                        const done = completeProductionShift(btn.dataset.shiftId);
                        if (done) showToast('Shift Completed', `${done.employeeName} (${done.durationMinutes} min).`, 'success');
                    });
                });
            }
        }

        if (shiftsBody) {
            const shifts = sandboxState.production_tasks || [];
            if (shifts.length === 0) {
                shiftsBody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--text-secondary);padding:1rem;">No sandbox QR shifts recorded yet. Scan a PROD_ label to start a shift.</td></tr>`;
            } else {
                shiftsBody.innerHTML = shifts.slice(0, 20).map(s => {
                    const isLive = s.status === 'IN_PROGRESS';
                    const mins = isLive
                        ? Math.max(0, Math.round((Date.now() - s.entryTime) / 60000))
                        : Number(s.durationMinutes || 0);
                    const durationDisplay = isLive ? `${mins}m (live)` : `${mins}m`;
                    const statusBadge = isLive
                        ? `<span class="qr-active-worker-pill">IN_PROGRESS <button type="button" class="qr-inline-end-shift" data-shift-id="${escapeHtml(s.id)}" style="margin-left:0.35rem;background:none;border:none;color:inherit;text-decoration:underline;cursor:pointer;font-weight:700;">End Shift</button></span>`
                        : `<span class="task-status-badge completed">COMPLETED</span>`;
                    return `
                        <tr>
                            <td data-label="Worker" style="font-weight:600;">${escapeHtml(s.employeeName)}</td>
                            <td data-label="Item">${escapeHtml(formatItemTitle(s.item))}</td>
                            <td data-label="Entry">${formatClockTime(s.entryTime)}</td>
                            <td data-label="Exit">${s.exitTime ? formatClockTime(s.exitTime) : '—'}</td>
                            <td data-label="Duration">${durationDisplay}</td>
                            <td data-label="Status">${statusBadge}</td>
                        </tr>
                    `;
                }).join('');

                shiftsBody.querySelectorAll('.qr-inline-end-shift').forEach(btn => {
                    btn.addEventListener('click', () => {
                        const done = completeProductionShift(btn.dataset.shiftId);
                        if (done) {
                            showToast('Shift Completed', `${done.employeeName} (${done.durationMinutes} min).`, 'success');
                            if (pendingScanState) {
                                updateShiftPanelUI(getSavedWorkerIdentity().name, pendingScanState.parsed);
                            }
                        }
                    });
                });
            }
        }

        renderSandboxStockStrip();
        renderQrCalendar();
    }

    // Wire Admin Panel Scanner, Labels, Geofence & Role Preview Events
    document.getElementById('adminScanTriggerBtn')?.addEventListener('click', async () => {
        const drawer = document.getElementById('adminScannerDrawer');
        if (!drawer) return;
        const willOpen = drawer.style.display === 'none' || !drawer.style.display;
        if (willOpen) {
            loadWorkerIdentityInputs();
            drawer.style.display = 'block';
            updateGpsStatusBadge();
            renderSandboxStockStrip();
            await startCameraScanner();
        } else {
            await stopCameraScanner(true);
        }
    });

    document.getElementById('closeAdminScannerBtn')?.addEventListener('click', async () => {
        await stopCameraScanner(true);
    });

    document.getElementById('qrRefreshGpsBtn')?.addEventListener('click', async () => {
        try {
            await requestFreshLiveGps();
            showToast('GPS Updated', 'Fresh location acquired (accuracy +/-' + Math.round(latestGpsFix.accuracy) + 'm).', 'success');
        } catch (err) {
            showToast('GPS Error', err.message, 'danger');
        }
    });

    document.getElementById('qrSaveWorkerBtn')?.addEventListener('click', () => {
        const nameInput = document.getElementById('qrWorkerNameInput');
        const pinInput = document.getElementById('qrWorkerPinInput');
        const name = (nameInput?.value || '').trim();
        const pin = (pinInput?.value || '').trim();
        if (!name) {
            showToast('Missing Name', 'Enter worker name first.', 'warning');
            return;
        }
        if (!/^\d{4}$/.test(pin)) {
            showToast('Invalid PIN', 'Enter a 4-digit numeric PIN.', 'warning');
            return;
        }
        localStorage.setItem(WORKER_NAME_STORAGE_KEY, name);
        localStorage.setItem(WORKER_PIN_STORAGE_KEY, pin);
        showToast('Worker Identity Saved', `Active scanner identity set to ${name}.`, 'success');
    });

    document.getElementById('qrRunSimScanBtn')?.addEventListener('click', async () => {
        const codeSelect = document.getElementById('qrSimCodeSelect');
        const presetSelect = document.getElementById('qrSimLocationPreset');
        const qrCode = codeSelect?.value || 'PROD_DISHWASHER';
        const preset = presetSelect?.value || 'production';

        let coords;
        if (preset === 'live') {
            try {
                coords = await requestFreshLiveGps();
            } catch (err) {
                showToast('GPS Error', err.message, 'danger');
                return;
            }
        } else if (preset === 'outside') {
            const base = sandboxState.geofences.production || Object.values(sandboxState.geofences)[0];
            coords = {
                lat: Number(base.lat) + 0.045,
                lng: Number(base.lng) + 0.045,
                accuracy: 10,
                timestamp: Date.now(),
                simulated: true
            };
        } else {
            const targetZone = sandboxState.geofences[preset] || Object.values(sandboxState.geofences)[0];
            coords = {
                lat: Number(targetZone.lat),
                lng: Number(targetZone.lng),
                accuracy: 8,
                timestamp: Date.now(),
                simulated: true
            };
        }

        latestGpsFix = coords;
        updateGpsStatusBadge();
        await handleDecodedQrScan(qrCode, coords);
    });

    document.querySelectorAll('.qr-qty-tap').forEach(btn => {
        btn.addEventListener('click', () => {
            const qtyInput = document.getElementById('qrQtyInput');
            if (!qtyInput) return;
            const delta = parseInt(btn.dataset.delta || '1', 10);
            const current = parseInt(qtyInput.value || '0', 10);
            qtyInput.value = String(Math.max(1, (Number.isFinite(current) ? current : 0) + delta));
        });
    });

    document.getElementById('qrStartShiftBtn')?.addEventListener('click', () => {
        if (!pendingScanState) return;
        const worker = getSavedWorkerIdentity();
        if (!worker.name) return;
        startProductionShift(worker.name, pendingScanState.parsed, pendingScanState.coords);
        updateShiftPanelUI(worker.name, pendingScanState.parsed);
        showToast('Shift Started', `Started shift for ${worker.name}.`, 'success');
    });

    document.getElementById('qrEndShiftBtn')?.addEventListener('click', () => {
        const shiftId = document.getElementById('qrEndShiftBtn')?.dataset.shiftId;
        if (!shiftId) return;
        const done = completeProductionShift(shiftId);
        if (done) {
            showToast('Shift Completed', `${done.employeeName} completed shift (${done.durationMinutes} min).`, 'success');
            if (pendingScanState) {
                updateShiftPanelUI(getSavedWorkerIdentity().name, pendingScanState.parsed);
            }
        }
    });

    document.getElementById('qrQuantityForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!pendingScanState) {
            showToast('Scan Required', 'Scan or simulate a valid QR label first.', 'warning');
            return;
        }
        const worker = getSavedWorkerIdentity();
        if (!worker.name) {
            showToast('Worker Required', 'Save Worker Name & 4-digit PIN first.', 'warning');
            return;
        }

        // Re-check fresh GPS at submission time unless using desktop simulator preset
        let submitCoords = pendingScanState.coords;
        if (!submitCoords?.simulated) {
            if (!isGpsFresh(latestGpsFix)) {
                try {
                    submitCoords = await requestFreshLiveGps();
                } catch (err) {
                    showToast('GPS Stale', err.message, 'danger');
                    return;
                }
            } else {
                submitCoords = latestGpsFix;
            }
            const recheck = validateGeofence(pendingScanState.parsed.action, submitCoords, sandboxState.geofences);
            if (!recheck.allowed) {
                showToast('Geofence Blocked', recheck.reason, 'danger');
                return;
            }
        }

        const qtyVal = parseInt(document.getElementById('qrQtyInput')?.value || '0', 10);
        try {
            const result = commitSandboxStockAction({ parsed: pendingScanState.parsed, coords: submitCoords }, qtyVal, worker.name);
            const sign = pendingScanState.parsed.action === 'PRODUCTION' ? '+' : '-';
            showToast(
                'Sandbox Stock Updated',
                `${formatItemTitle(pendingScanState.parsed.itemSlug)}: ${result.previousQty} -> ${result.newQty} (${sign}${qtyVal})`,
                'success'
            );
            document.getElementById('qrQtyInput').value = '1';
            await stopCameraScanner(true);
        } catch (err) {
            showToast('Submit Error', err.message, 'danger');
        }
    });

    document.getElementById('adminQrLabelsBtn')?.addEventListener('click', () => {
        const drawer = document.getElementById('qrLabelsDrawer');
        if (!drawer) return;
        const willOpen = drawer.style.display === 'none' || !drawer.style.display;
        drawer.style.display = willOpen ? 'block' : 'none';
        if (willOpen) renderQrPrintableLabels();
    });

    document.getElementById('closeQrLabelsBtn')?.addEventListener('click', () => {
        const drawer = document.getElementById('qrLabelsDrawer');
        if (drawer) drawer.style.display = 'none';
    });

    document.getElementById('qrPrintLabelsBtn')?.addEventListener('click', () => {
        window.print();
    });

    // Geofence Zone CRUD Handlers (Super Admin Local Sandbox Only)
    document.getElementById('geofenceZoneSelect')?.addEventListener('change', (e) => {
        populateGeofenceForm(e.target.value);
    });

    document.getElementById('gfNewZoneBtn')?.addEventListener('click', () => {
        if (!window.isSuperAdmin) return;
        const idInput = document.getElementById('gfZoneIdInput');
        const labelInput = document.getElementById('gfZoneLabelInput');
        const latInput = document.getElementById('gfLatInput');
        const lngInput = document.getElementById('gfLngInput');
        const radiusInput = document.getElementById('gfRadiusInput');
        const prodCheck = document.getElementById('gfAllowProdCheck');
        const delivCheck = document.getElementById('gfAllowDelivCheck');
        const delBtn = document.getElementById('gfDeleteZoneBtn');

        if (idInput) {
            idInput.readOnly = false;
            idInput.value = `zone_${Date.now().toString().slice(-4)}`;
        }
        if (labelInput) labelInput.value = 'Custom Site Zone';
        if (latInput) latInput.value = '';
        if (lngInput) lngInput.value = '';
        if (radiusInput) radiusInput.value = '50';
        if (prodCheck) prodCheck.checked = true;
        if (delivCheck) delivCheck.checked = false;
        if (delBtn) delBtn.disabled = true;
    });

    document.getElementById('gfCaptureLocationBtn')?.addEventListener('click', async () => {
        if (!window.isSuperAdmin) return;
        try {
            const fix = await requestFreshLiveGps();
            const latInput = document.getElementById('gfLatInput');
            const lngInput = document.getElementById('gfLngInput');
            if (latInput) latInput.value = fix.lat.toFixed(6);
            if (lngInput) lngInput.value = fix.lng.toFixed(6);
            document.getElementById('geofenceSetupForm')?.requestSubmit();
        } catch (err) {
            showToast('Location Capture Failed', err.message, 'danger');
        }
    });

    document.getElementById('geofenceSetupForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        if (!window.isSuperAdmin) return;
        const zoneId = String(document.getElementById('gfZoneIdInput')?.value || '')
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9_]+/g, '_');
        const label = String(document.getElementById('gfZoneLabelInput')?.value || '').trim();
        const lat = parseFloat(document.getElementById('gfLatInput')?.value || '');
        const lng = parseFloat(document.getElementById('gfLngInput')?.value || '');
        const radiusMeters = parseInt(document.getElementById('gfRadiusInput')?.value || '50', 10);
        const allowedActions = [];
        if (document.getElementById('gfAllowProdCheck')?.checked) allowedActions.push('PRODUCTION');
        if (document.getElementById('gfAllowDelivCheck')?.checked) allowedActions.push('DELIVERY');

        if (!zoneId || !label) {
            showToast('Invalid Zone', 'Zone ID and label are required.', 'danger');
            return;
        }
        if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
            showToast('Invalid Coordinates', 'Latitude must be -90..90 and Longitude -180..180.', 'danger');
            return;
        }
        if (!Number.isFinite(radiusMeters) || radiusMeters < 5) {
            showToast('Invalid Radius', 'Radius must be at least 5 meters.', 'danger');
            return;
        }
        if (allowedActions.length === 0) {
            showToast('Missing Action', 'Select at least one permitted action (PRODUCTION or DELIVERY).', 'danger');
            return;
        }

        sandboxState.geofences[zoneId] = {
            id: zoneId,
            label,
            lat,
            lng,
            radiusMeters,
            allowedActions,
            updatedAt: Date.now()
        };
        saveQrSandboxState();
        renderGeofenceZoneSelector();
        const zoneSelect = document.getElementById('geofenceZoneSelect');
        if (zoneSelect) zoneSelect.value = zoneId;
        populateGeofenceForm(zoneId);
        showToast('Geofence Saved (Sandbox)', `${label} (${radiusMeters}m) saved locally.`, 'success');
    });

    document.getElementById('gfDeleteZoneBtn')?.addEventListener('click', () => {
        if (!window.isSuperAdmin) return;
        const zoneId = String(document.getElementById('gfZoneIdInput')?.value || '').trim();
        if (!zoneId || zoneId === 'production' || zoneId === 'warehouse_delivery') {
            showToast('Protected Zone', 'Default zones can be edited but not deleted.', 'warning');
            return;
        }
        delete sandboxState.geofences[zoneId];
        saveQrSandboxState();
        renderGeofenceZoneSelector();
        showToast('Zone Deleted', `Removed ${zoneId} from sandbox geofences.`, 'info');
    });

    // Sandbox Role Preview & Reset Handlers
    document.getElementById('sandboxRolePreviewSelect')?.addEventListener('change', (e) => {
        if (typeof window.applySandboxRolePreview === 'function') {
            window.applySandboxRolePreview(e.target.value);
        }
    });

    document.getElementById('resetQrSandboxBtn')?.addEventListener('click', () => {
        sandboxState = createDefaultQrSandboxState();
        saveQrSandboxState();
        pendingScanState = null;
        document.getElementById('qrDetectedPanel')?.style && (document.getElementById('qrDetectedPanel').style.display = 'none');
        document.getElementById('qrEmptyScanState')?.style && (document.getElementById('qrEmptyScanState').style.display = 'block');
        renderGeofenceZoneSelector();
        renderQrTrackerPanels();
        showToast('Sandbox Reset', 'Local QR, geofence, shift & calendar sandbox reset to defaults.', 'info');
    });

    // Monthly QR Calendar Navigation
    document.getElementById('qrCalPrevBtn')?.addEventListener('click', () => {
        calViewMonth -= 1;
        if (calViewMonth < 0) {
            calViewMonth = 11;
            calViewYear -= 1;
        }
        renderQrCalendar();
    });

    document.getElementById('qrCalNextBtn')?.addEventListener('click', () => {
        calViewMonth += 1;
        if (calViewMonth > 11) {
            calViewMonth = 0;
            calViewYear += 1;
        }
        renderQrCalendar();
    });

    // Stop camera stream cleanly when navigating away from Admin Panel & close mobile drawer <= 768px
    document.querySelectorAll('.nav-item').forEach(navEl => {
        navEl.addEventListener('click', () => {
            if (navEl.dataset.section !== 'admin') {
                stopCameraScanner(false);
            }
            if (window.innerWidth <= 768 && typeof closeSidebar === 'function') {
                closeSidebar();
            }
            if (navEl.dataset.section === 'tasks') {
                renderQrTrackerPanels();
            }
        });
    });

    // Refresh elapsed shift minutes and GPS age every 1s (GPS badge) / 60s (shifts)
    setInterval(() => {
        const drawer = document.getElementById('adminScannerDrawer');
        if (drawer && drawer.style.display !== 'none') {
            updateGpsStatusBadge();
        }
    }, 1000);

    setInterval(() => {
        renderQrTrackerPanels();
    }, 60000);

    // Expose pure helpers & sandbox API for automated testing and diagnostics
    window.WorkSyncQrSandbox = {
        calculateHaversineMeters,
        parseQrCode,
        validateGeofence,
        isGpsFresh,
        getLocalDateKey,
        handleDecodedQrScan,
        commitSandboxStockAction,
        startProductionShift,
        completeProductionShift,
        getState: () => sandboxState,
        resetState: () => {
            sandboxState = createDefaultQrSandboxState();
            saveQrSandboxState();
            renderQrTrackerPanels();
            return sandboxState;
        }
    };

    // Initial render & role sync if auth resolved early
    loadWorkerIdentityInputs();
    renderQrTrackerPanels();
    if (typeof window.realUserRole !== 'undefined') {
        window.syncQrGeofenceRoleAccess();
    }

});
