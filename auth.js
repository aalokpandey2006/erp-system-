/**
 * Shared client controller for Login and Registration pages (js/auth.js).
 * Note: Production deployments should migrate passwords & role checks to Firebase Auth
 * with Firestore Security Rules enforcing request.auth.uid.
 */
(function () {
    'use strict';

    const USERNAME_PATTERN = /^[a-zA-Z0-9_.-]{3,32}$/;
    const LOGIN_THROTTLE_KEY = 'worksync_login_throttle';
    const MAX_FAILED_ATTEMPTS = 5;
    const BASE_LOCKOUT_MS = 15000;

    if (localStorage.getItem('currentUser')) {
        window.location.href = 'index.html';
        return;
    }

    const firebaseConfig = {
        apiKey: "AIzaSyAwq2CmeWz3dyQhsKQ6dmDldqOKWaRUBQ0",
        authDomain: "inventoryapp-395f6.firebaseapp.com",
        projectId: "inventoryapp-395f6",
        storageBucket: "inventoryapp-395f6.firebasestorage.app",
        messagingSenderId: "699684934125",
        appId: "1:699684934125:web:88c1463979739fd57f17e4",
        measurementId: "G-PSC8MSEHFL"
    };

    const FIREBASE_CONNECTED = true; // Set to false for isolated localStorage offline testing
    const OFFLINE_DB_STORAGE_KEY = 'worksync_offline_db_v1';

    function loadOfflineAuthDb() {
        try {
            const raw = localStorage.getItem(OFFLINE_DB_STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && parsed.collections) {
                    if (!parsed.collections.users) parsed.collections.users = {};
                    return parsed;
                }
            }
        } catch (e) {
            // Fall through to default offline seed
        }
        const nowMs = Date.now();
        const seeded = {
            nextId: 100,
            collections: {
                users: {
                    aalok: { username: 'aalok', password: 'password123', role: 'super_admin', receivesNotifications: true, createdAt: { __fsType: 'timestamp', ms: nowMs } },
                    admin: { username: 'admin', password: 'password123', role: 'admin', receivesNotifications: true, createdAt: { __fsType: 'timestamp', ms: nowMs - 60000 } },
                    worker: { username: 'worker', password: 'password123', role: 'user', receivesNotifications: true, createdAt: { __fsType: 'timestamp', ms: nowMs - 120000 } }
                }
            }
        };
        try {
            localStorage.setItem(OFFLINE_DB_STORAGE_KEY, JSON.stringify(seeded));
        } catch (e) {}
        return seeded;
    }

    function createOfflineAuthFirestore() {
        const makeUsersQuery = (filterField = null, filterVal = null, maxLimit = null) => ({
            where: (f, _op, v) => makeUsersQuery(f, v, maxLimit),
            limit: (n) => makeUsersQuery(filterField, filterVal, n),
            get: async () => {
                const store = loadOfflineAuthDb();
                const usersCol = store.collections.users || {};
                let entries = Object.entries(usersCol);
                if (filterField) {
                    entries = entries.filter(([, u]) => u && u[filterField] === filterVal);
                }
                if (typeof maxLimit === 'number') {
                    entries = entries.slice(0, maxLimit);
                }
                const docs = entries.map(([id, data]) => ({ id, exists: true, data: () => ({ ...data }) }));
                return { empty: docs.length === 0, docs, forEach: (fn) => docs.forEach(fn) };
            }
        });

        return {
            collection: (colName) => ({
                doc: (docId) => ({
                    get: async () => {
                        const store = loadOfflineAuthDb();
                        const col = store.collections[colName] || {};
                        const data = col[docId];
                        return data ? { exists: true, id: docId, data: () => ({ ...data }) } : { exists: false, id: docId };
                    },
                    set: async (data) => {
                        const store = loadOfflineAuthDb();
                        if (!store.collections[colName]) store.collections[colName] = {};
                        store.collections[colName][docId] = { ...data };
                        localStorage.setItem(OFFLINE_DB_STORAGE_KEY, JSON.stringify(store));
                    }
                }),
                where: (f, op, v) => makeUsersQuery(f, v, null),
                limit: (n) => makeUsersQuery(null, null, n)
            })
        };
    }

    if (FIREBASE_CONNECTED && typeof firebase !== 'undefined' && (!firebase.apps || firebase.apps.length === 0)) {
        firebase.initializeApp(firebaseConfig);
    }
    const db = (FIREBASE_CONNECTED && typeof firebase !== 'undefined')
        ? firebase.firestore()
        : createOfflineAuthFirestore();

    function readThrottleState() {
        try {
            const raw = sessionStorage.getItem(LOGIN_THROTTLE_KEY);
            return raw ? JSON.parse(raw) : { failures: 0, lockedUntil: 0 };
        } catch (e) {
            return { failures: 0, lockedUntil: 0 };
        }
    }

    function writeThrottleState(state) {
        try {
            sessionStorage.setItem(LOGIN_THROTTLE_KEY, JSON.stringify(state));
        } catch (e) {
            // Ignore storage restriction errors
        }
    }

    document.addEventListener('DOMContentLoaded', () => {
        const offlineNotice = document.getElementById('offlineAuthNotice');
        if (offlineNotice && !FIREBASE_CONNECTED) {
            offlineNotice.style.display = 'block';
            offlineNotice.innerHTML = '<strong>Offline Test Mode</strong> (Firestore disconnected).<br>Test logins: <code>aalok</code> (Super Admin), <code>admin</code> (Admin View Only), or <code>worker</code> (User) &mdash; password: <code>password123</code>.';
        }

        document.querySelectorAll('.password-toggle-btn[data-toggle-target]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const input = document.getElementById(btn.dataset.toggleTarget);
                if (!input) return;
                if (input.type === 'password') {
                    input.type = 'text';
                    btn.textContent = '🙈';
                } else {
                    input.type = 'password';
                    btn.textContent = '👁️';
                }
            });
        });

        const loginForm = document.getElementById('loginForm');
        if (loginForm && db) {
            loginForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const username = (document.getElementById('username')?.value || '').toLowerCase().trim();
                const password = document.getElementById('password')?.value || '';
                const errorMsg = document.getElementById('errorMsg');
                const loginBtn = document.getElementById('loginBtn');
                errorMsg.style.display = 'none';

                const throttle = readThrottleState();
                const now = Date.now();
                if (throttle.lockedUntil > now) {
                    const waitSec = Math.ceil((throttle.lockedUntil - now) / 1000);
                    errorMsg.textContent = `Too many failed login attempts. Try again in ${waitSec}s.`;
                    errorMsg.style.display = 'block';
                    return;
                }

                if (!USERNAME_PATTERN.test(username)) {
                    errorMsg.textContent = 'Enter a valid username (3-32 letters, numbers, ., _, -).';
                    errorMsg.style.display = 'block';
                    return;
                }

                try {
                    loginBtn.textContent = 'Authenticating...';
                    loginBtn.disabled = true;

                    const userDoc = await db.collection('users').doc(username).get();
                    if (userDoc.exists && userDoc.data().password === password) {
                        writeThrottleState({ failures: 0, lockedUntil: 0 });
                        localStorage.setItem('currentUser', userDoc.data().username);
                        window.location.href = 'index.html';
                    } else {
                        const failures = (throttle.failures || 0) + 1;
                        const lockedUntil = failures >= MAX_FAILED_ATTEMPTS
                            ? Date.now() + BASE_LOCKOUT_MS * Math.pow(2, failures - MAX_FAILED_ATTEMPTS)
                            : 0;
                        writeThrottleState({ failures, lockedUntil });
                        errorMsg.textContent = 'Invalid username or password!';
                        errorMsg.style.display = 'block';
                    }
                } catch (err) {
                    console.error('Error during login:', err);
                    errorMsg.textContent = 'An error occurred during login. Check your connection.';
                    errorMsg.style.display = 'block';
                } finally {
                    loginBtn.textContent = 'Access Inventory';
                    loginBtn.disabled = false;
                }
            });
        }

        const registerForm = document.getElementById('registerForm');
        if (registerForm && db) {
            registerForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const username = (document.getElementById('username')?.value || '').trim();
                const password = document.getElementById('password')?.value || '';
                const confirmPassword = document.getElementById('confirmPassword')?.value || '';
                const errorMsg = document.getElementById('errorMsg');
                const successMsg = document.getElementById('successMsg');
                const registerBtn = document.getElementById('registerBtn');

                errorMsg.style.display = 'none';
                successMsg.style.display = 'none';

                if (!USERNAME_PATTERN.test(username)) {
                    errorMsg.textContent = 'Username must be 3-32 characters (letters, numbers, ., _, - only).';
                    errorMsg.style.display = 'block';
                    return;
                }

                if (password !== confirmPassword) {
                    errorMsg.textContent = 'Passwords do not match!';
                    errorMsg.style.display = 'block';
                    return;
                }

                if (password.length < 6) {
                    errorMsg.textContent = 'Password must be at least 6 characters long.';
                    errorMsg.style.display = 'block';
                    return;
                }

                try {
                    registerBtn.textContent = 'Registering...';
                    registerBtn.disabled = true;

                    const userDoc = await db.collection('users').doc(username.toLowerCase()).get();
                    if (userDoc.exists) {
                        errorMsg.textContent = 'Username is already taken. Please choose another.';
                        errorMsg.style.display = 'block';
                        return;
                    }

                    const superAdminsSnapshot = await db.collection('users')
                        .where('role', '==', 'super_admin')
                        .limit(1)
                        .get();

                    const role = superAdminsSnapshot.empty ? 'super_admin' : 'user';

                    await db.collection('users').doc(username.toLowerCase()).set({
                        username: username,
                        password: password,
                        role: role,
                        receivesNotifications: true,
                        createdAt: FIREBASE_CONNECTED && typeof firebase !== 'undefined'
                            ? firebase.firestore.FieldValue.serverTimestamp()
                            : { __fsType: 'timestamp', ms: Date.now() }
                    });

                    successMsg.textContent = 'Registration successful! Redirecting to login...';
                    successMsg.style.display = 'block';
                    setTimeout(() => {
                        window.location.href = 'login.html';
                    }, 2000);
                } catch (err) {
                    console.error('Error during registration:', err);
                    errorMsg.textContent = 'An error occurred during registration. Check your connection.';
                    errorMsg.style.display = 'block';
                } finally {
                    registerBtn.textContent = 'Register';
                    registerBtn.disabled = false;
                }
            });
        }
    });
})();
