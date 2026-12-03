// Tab switching
let authOptions = {
    smsSignupAvailable: false,
    smsResetAvailable: false,
    smsProviders: { ethiopia: false, international: false },
    telegramEnabled: false,
    telegramButtonVisible: true,
    telegramButtonText: 'Continue with Telegram',
    telegramOtpReceiver: '',
    telegramSupportUrl: '',
    supportTelegramContacts: [],
    telegramMiniAppEnabled: false,
    authFormMode: 'both',
    noticeEnabled: false,
    authPageTitle: 'BETKI BET',
    authPageSubtitle: 'Sign in or create your account to continue'
};

function switchTab(tab) {
    document.querySelectorAll('.tab').forEach(button => {
        const isActive = button.getAttribute('onclick') === `switchTab('${tab}')`;
        button.classList.toggle('active', isActive);
        button.setAttribute('aria-selected', String(isActive));
    });

    // Update forms
    document.querySelectorAll('.form-container').forEach(f => f.classList.remove('active'));

    if (tab === 'login') {
        document.getElementById('loginForm').classList.add('active');
    } else if (tab === 'signup') {
        document.getElementById('signupForm').classList.add('active');
    } else if (tab === 'forgot') {
        document.getElementById('forgotForm').classList.add('active');
    }

    // Clear messages
    hideMessages();
    updateForgotResetAvailability();
    updateTelegramActions();
}

function openForgotPassword() {
    switchTab('forgot');
    return false;
}

let passwordResetLinkToken = '';
let passwordResetLinkValid = false;

function openTelegramSupport() {
    if (authOptions.telegramSupportUrl) {
        window.open(authOptions.telegramSupportUrl, '_blank', 'noopener,noreferrer');
    }
}

function applyAuthOptions(options) {
    authOptions = { ...authOptions, ...(options || {}) };
    const announcement = document.getElementById('authAnnouncement');
    if (announcement) {
        announcement.hidden = !authOptions.noticeEnabled || !authOptions.noticeText;
        announcement.textContent = authOptions.noticeText || '';
        announcement.className = `auth-announcement ${authOptions.noticeColor === 'red' ? 'red' : 'orange'}`;
    }

    const brand = document.querySelector('.auth-container [data-site-brand-name]');
    if (brand) brand.textContent = authOptions.authPageTitle || 'BETKI BET';
    const subtitle = document.querySelector('.subtitle');
    if (subtitle) subtitle.textContent = authOptions.authPageSubtitle || 'Sign in or create your account to continue';

    const telegramOnly = authOptions.authFormMode === 'telegram-only' && authOptions.telegramEnabled;
    const tabs = document.querySelector('.tabs');
    if (tabs) tabs.hidden = telegramOnly || Boolean(passwordResetLinkToken);
    ['loginForm', 'signupForm'].forEach(id => {
        const form = document.getElementById(id);
        if (form && telegramOnly) form.hidden = true;
        else if (form) form.hidden = false;
    });

    const methodRow = document.getElementById('signupMethodRow');
    const methodSelect = document.getElementById('signupMethod');
    if (methodRow) methodRow.hidden = !authOptions.smsSignupAvailable;
    if (methodSelect && !authOptions.smsSignupAvailable) methodSelect.value = 'password';
    updateSignupMethod();

    const forgotLink = document.querySelector('.forgot-link');
    if (forgotLink) forgotLink.hidden = telegramOnly;
    const telegramActions = document.getElementById('telegramActions');
    const showTelegramButton = Boolean(authOptions.telegramEnabled && authOptions.telegramButtonVisible !== false);
    if (telegramActions) telegramActions.hidden = !showTelegramButton;
    const miniAppButton = document.getElementById('telegramMiniAppButton');
    const divider = document.querySelector('#telegramActions .auth-divider');
    const buttonText = authOptions.telegramButtonText || 'Continue with Telegram';
    if (divider) divider.textContent = buttonText;
    if (miniAppButton) {
        miniAppButton.textContent = buttonText;
        miniAppButton.hidden = !showTelegramButton || !authOptions.telegramMiniAppEnabled;
    }
    if (authOptions.telegramEnabled) {
        installTelegramLoginWidget();
    }
    updateForgotResetAvailability();
    if (passwordResetLinkToken) {
        const phone = document.getElementById('passwordResetLinkPhone').dataset.phone || '';
        renderTelegramSupportButtons(
            document.getElementById('resetLinkSupportButtons'),
            getTelegramSupportContacts(),
            phone
        );
    }
    updateTelegramActions();
}

function getPhoneAuthRegion(phone) {
    const normalized = String(phone || '').replace(/[\s()-]/g, '');
    return /^(?:09|2519|\+2519)/.test(normalized) ? 'ethiopia' : 'international';
}

function updateSignupMethod() {
    const method = document.getElementById('signupMethod');
    const phoneInput = document.getElementById('signupPhone');
    if (!phoneInput) return false;
    const phone = phoneInput.value.trim().replace(/[\s()-]/g, '');
    const region = getPhoneAuthRegion(phone);
    const smsOption = method && method.querySelector('option[value="sms"]');
    const regionConfigured = !phone
        ? authOptions.smsSignupAvailable
        : Boolean(authOptions.smsProviders && authOptions.smsProviders[region]);
    if (smsOption) smsOption.disabled = !regionConfigured;
    if (method && method.value === 'sms' && !regionConfigured) {
        method.value = 'password';
        showError(`SMS verification is not configured for ${region === 'ethiopia' ? 'Ethiopia' : 'international'} numbers. Password sign-up remains available.`);
    }
    const useSms = Boolean(authOptions.smsSignupAvailable && method && method.value === 'sms');
    const otpFields = document.getElementById('signupOtpFields');
    const otpInput = document.getElementById('signupOTP');
    if (otpFields) otpFields.hidden = !useSms;
    if (otpInput) otpInput.required = useSms;
    return useSms;
}

function updateForgotResetAvailability() {
    const phone = document.getElementById('forgotPhone');
    const supportLink = document.getElementById('forgotSupportLink');
    const supportButtons = document.getElementById('forgotSupportButtons');
    const message = document.getElementById('forgotAvailabilityMessage');
    const resetFields = document.getElementById('forgotResetFields');
    if (!phone || !supportLink || !supportButtons || !message || !resetFields) return;

    const value = phone.value.trim();
    const available = value
        ? Boolean(authOptions.smsProviders && authOptions.smsProviders[getPhoneAuthRegion(value)])
        : authOptions.smsResetAvailable;
    const contacts = getTelegramSupportContacts();
    renderTelegramSupportButtons(supportButtons, contacts, value);
    const supportUrl = contacts.length ? '' : authOptions.telegramSupportUrl || '';
    const otpReceiver = (authOptions.telegramOtpReceiver || '').trim();
    resetFields.hidden = !available;
    supportLink.hidden = available || (!supportUrl && !otpReceiver);
    if (supportUrl) {
        supportLink.href = supportUrl || '#';
        supportLink.textContent = 'Contact support on Telegram';
    } else if (otpReceiver) {
        supportLink.href = `https://t.me/${otpReceiver.replace(/^@/, '')}`;
        supportLink.textContent = `Receive OTP via Telegram: @${otpReceiver.replace(/^@/, '')}`;
    }
    message.hidden = available;
    message.textContent = supportUrl || otpReceiver || contacts.length
        ? 'SMS password reset is not configured for this phone region. Contact support on Telegram.'
        : 'SMS password reset is not configured for this phone region. Please contact the website administrator.';
}

function getTelegramSupportContacts() {
    const configured = Array.isArray(authOptions.supportTelegramContacts)
        ? authOptions.supportTelegramContacts.filter(contact => typeof contact === 'string' && contact.trim())
        : [];
    if (configured.length) return configured.slice(0, 6);
    return authOptions.telegramSupportUrl ? [authOptions.telegramSupportUrl] : [];
}

function renderTelegramSupportButtons(container, contacts, phone) {
    container.replaceChildren();
    contacts.forEach((contact, index) => {
        let link;
        try {
            link = new URL(contact);
        } catch (error) {
            return;
        }
        link.searchParams.set('text', `Please send me my password reset link. My account phone number is ${phone || 'not provided'}.`);
        const button = document.createElement('a');
        button.href = link.toString();
        button.target = '_blank';
        button.rel = 'noopener noreferrer';
        button.textContent = `Telegram Support ${index + 1}`;
        button.addEventListener('click', event => {
            if (phone || container.id !== 'forgotSupportButtons') return;
            event.preventDefault();
            const phoneInput = document.getElementById('forgotPhone');
            const availabilityMessage = document.getElementById('forgotAvailabilityMessage');
            availabilityMessage.hidden = false;
            availabilityMessage.textContent = 'Enter your account phone number before contacting support.';
            phoneInput.focus();
        });
        container.appendChild(button);
    });
    container.hidden = !container.childElementCount;
}

function updateTelegramActions() {
    const actions = document.getElementById('telegramActions');
    const showTelegramButton = Boolean(authOptions.telegramEnabled && authOptions.telegramButtonVisible !== false);
    if (!actions || !showTelegramButton) return;
    const currentForm = document.querySelector('.form-container.active');
    actions.hidden = !currentForm || currentForm.id === 'forgotForm';
}

async function loadAuthOptions() {
    try {
        const response = await fetch('/api/auth/options', { cache: 'no-store' });
        const data = await response.json();
        if (!response.ok || !data.success) throw new Error(data.message || `Request failed (${response.status})`);
        applyAuthOptions(data.options);
        if (window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData && authOptions.telegramMiniAppEnabled) {
            signInWithTelegramMiniApp();
        }
    } catch (error) {
        console.error('Could not load auth options:', error);
        showError('Additional sign-in options could not be loaded. Password sign-in is still available.');
    }
}

function installTelegramLoginWidget() {
    const container = document.getElementById('telegramLoginWidget');
    if (!container || !authOptions.telegramBotUsername || container.dataset.widgetReady === 'true') return;
    container.replaceChildren();
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://telegram.org/js/telegram-widget.js?22';
    script.setAttribute('data-telegram-login', authOptions.telegramBotUsername.replace(/^@/, ''));
    script.setAttribute('data-size', 'large');
    script.setAttribute('data-userpic', 'false');
    script.setAttribute('data-request-access', 'write');
    script.setAttribute('data-onauth', 'onTelegramAuth(user)');
    container.appendChild(script);
    container.dataset.widgetReady = 'true';
}

function showTelegramOtpReceiver() {
    const receiver = (authOptions.telegramOtpReceiver || '').trim();
    if (!receiver) return;
    const supportLink = document.getElementById('forgotSupportLink');
    if (supportLink) {
        supportLink.hidden = false;
        supportLink.href = `https://t.me/${receiver.replace(/^@/, '')}`;
        supportLink.textContent = `Receive OTP via Telegram: @${receiver.replace(/^@/, '')}`;
    }
}

function saveAuthSession(data) {
    const user = data.user;
    const userData = {
        id: user.id,
        username: user.username,
        fullname: user.fullname,
        phone: user.phone || '',
        email: user.email || '',
        balance: Number(user.balance) || 0,
        bonus_balance: Number(user.bonus_balance) || 0,
        isGuest: false
    };
    sessionStorage.setItem('isLoggedIn', 'true');
    sessionStorage.setItem('currentUser', JSON.stringify(userData));
    localStorage.setItem('isLoggedIn', 'true');
    localStorage.setItem('currentUser', JSON.stringify(userData));
    cacheSessionToken(data.session);
    if (data.user.username && document.getElementById('loginPassword')) {
        cacheFundCredentials(data.user.username, document.getElementById('loginPassword').value);
    }
    showSuccess('Sign-in successful! Redirecting...');
    setTimeout(() => window.location.replace('/'), 700);
}

async function onTelegramAuth(user) {
    hideMessages();
    try {
        const response = await fetch('/api/auth/telegram', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ user })
        });
        const data = await response.json();
        if (!response.ok || !data.success) throw new Error(data.message || 'Telegram sign-in failed.');
        saveAuthSession(data);
    } catch (error) {
        showError(error.message || 'Telegram sign-in failed. Please try again.');
    }
}

async function signInWithTelegramMiniApp() {
    const initData = window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData;
    if (!initData) {
        showError('Open this page from the Telegram Mini App to continue.');
        return;
    }
    try {
        const response = await fetch('/api/auth/telegram/miniapp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ initData })
        });
        const data = await response.json();
        if (!response.ok || !data.success) throw new Error(data.message || 'Telegram Mini App sign-in failed.');
        saveAuthSession(data);
    } catch (error) {
        showError(error.message || 'Telegram Mini App sign-in failed.');
    }
}

// Message handlers
function showError(message) {
    const errorDiv = document.getElementById('errorMessage');
    const successDiv = document.getElementById('successMessage');
    if (!errorDiv) {
        console.error(message);
        return;
    }
    errorDiv.textContent = message;
    errorDiv.style.display = 'block';
    if (successDiv) successDiv.style.display = 'none';
}

function showSuccess(message) {
    const successDiv = document.getElementById('successMessage');
    const errorDiv = document.getElementById('errorMessage');
    if (!successDiv) {
        console.info(message);
        return;
    }
    successDiv.textContent = message;
    successDiv.style.display = 'block';
    if (errorDiv) errorDiv.style.display = 'none';
}

function hideMessages() {
    const errorDiv = document.getElementById('errorMessage');
    const successDiv = document.getElementById('successMessage');
    if (errorDiv) errorDiv.style.display = 'none';
    if (successDiv) successDiv.style.display = 'none';
}

// The Fund donation and auto-funding popups ask for username + password
// again. Caching them here lets those popups prefill both fields instead of
// making the player retype the password. sessionStorage is tab-scoped and is
// cleared on logout and when the tab closes.
function cacheFundCredentials(username, password) {
    if (!username || !password) return;
    try {
        sessionStorage.setItem('fundCachedCredentials', JSON.stringify({
            username: String(username),
            password: String(password),
            at: Date.now()
        }));
    } catch (e) { /* storage unavailable - the popups will ask for it */ }
}

// The server issues a signed session at sign-in. Pages that act on this user's
// behalf (Fund chat, receipts) use it instead of asking for the password, so
// chat keeps working even when no password is cached in this tab.
function cacheSessionToken(token) {
    if (!token) return;
    try {
        sessionStorage.setItem('appSessionToken', token);
        localStorage.setItem('appSessionToken', token);
    } catch (e) { /* storage unavailable */ }
}

// Login handler
async function handleLogin(event) {
    event.preventDefault();
    hideMessages();
    
    const username = document.getElementById('loginUsername').value.trim();
    const password = document.getElementById('loginPassword').value;
    
    if (!username || !password) {
        showError('Please fill in all fields');
        return;
    }
    
    console.log('🔐 Attempting login...');
    
    try {
        // Try to login via database API
        const response = await fetch('/api/auth/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                username: username,
                password: password
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            // User logged in - use balance from database
            const userData = {
                id: data.user.id,
                username: data.user.username,
                fullname: data.user.fullname,
                phone: data.user.phone,
                email: data.user.email || '',
                balance: data.user.balance || 0, // Use balance from database
                isGuest: false
            };
            
            sessionStorage.setItem('isLoggedIn', 'true');
            sessionStorage.setItem('currentUser', JSON.stringify(userData));
            localStorage.setItem('isLoggedIn', 'true');
            localStorage.setItem('currentUser', JSON.stringify(userData));
            cacheFundCredentials(data.user.username, password);
            cacheSessionToken(data.session);

            console.log('✅ User logged in with balance:', userData.balance);
            
            showSuccess('Login successful! Redirecting...');
            
            setTimeout(() => {
                window.location.replace('/');
            }, 1000);
        } else {
            showError(data.message || 'Invalid username or password');
        }
    } catch (error) {
        console.error('Login error:', error);
        showError('Server not reachable. Please try again.');
    }
}

// Signup handler
async function handleSignup(event) {
    event.preventDefault();
    hideMessages();
    
    const fullname = document.getElementById('signupFullname').value.trim();
    const username = document.getElementById('signupUsername').value.trim();
    const phone = document.getElementById('signupPhone').value.trim();
    const otp = document.getElementById('signupOTP').value.trim();
    const signupMethod = updateSignupMethod() ? 'sms' : 'password';
    const password = document.getElementById('signupPassword').value;
    const confirm = document.getElementById('signupConfirm').value;
    const referralCode = document.getElementById('signupReferralCode').value.trim();
    
    // Validation
    if (!fullname || !username || !phone || !password || !confirm) {
        showError('Please fill in all fields');
        return;
    }
    
    if (username.length < 3) {
        showError('Username must be at least 3 characters');
        return;
    }
    
    if (password.length < 6) {
        showError('Password must be at least 6 characters');
        return;
    }
    
    if (password !== confirm) {
        showError('Passwords do not match');
        return;
    }

    if (signupMethod === 'sms' && !otp) {
        showError('Please enter the OTP code');
        return;
    }

    const submitBtn = event.target.querySelector('button[type="submit"]');
    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Verifying...'; }

    console.log('📝 Creating account...');
    
    try {
        // Try to save to database via API
        const response = await fetch('/api/auth/signup', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                fullname: fullname,
                username: username,
                phone: phone,
                password: password,
                otp: signupMethod === 'sms' ? otp : undefined,
                signup_method: signupMethod,
                referral_code: referralCode
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            // User created in database - use data from server with 0 balance
            const userData = {
                id: data.user.id,
                username: data.user.username,
                fullname: data.user.fullname,
                phone: data.user.phone,
                email: data.user.email || '',
                balance: Number(data.user.balance) || 0,
                bonus_balance: Number(data.user.bonus_balance) || 0,
                isGuest: false
            };
            
            sessionStorage.setItem('isLoggedIn', 'true');
            sessionStorage.setItem('currentUser', JSON.stringify(userData));
            if (!referralCode) {
                localStorage.setItem('isLoggedIn', 'true');
                localStorage.setItem('currentUser', JSON.stringify(userData));
            }
            if (password) cacheFundCredentials(data.user.username, password);
            if (referralCode) {
                if (data.session) sessionStorage.setItem('appSessionToken', data.session);
            } else {
                cacheSessionToken(data.session);
            }
            if (referralCode) {
                sessionStorage.setItem('familyEarnSignupCompleted', 'true');
                try {
                    localStorage.setItem('familyEarnChildCreatedAt', `${Date.now()}-${Math.random().toString(36).slice(2)}`);
                } catch (error) {
                    console.warn('Could not notify the parent tab about the new Family Earn child account:', error);
                }
            }

            console.log('✅ Account created in database with balance:', userData.balance);
            
            showSuccess('Account created! Redirecting...');
            
            setTimeout(() => {
                window.location.replace(referralCode ? '/index.html#/family-earn' : '/');
            }, 1000);
        } else {
            showError(data.message || 'Signup failed');
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.textContent = 'Create Account';
            }
        }
    } catch (error) {
        console.error('Signup error:', error);
        showError('Server not reachable. Please try again.');
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Create Account';
        }
    }
}

function validateEthiopianPhone(phone) {
    const digits = String(phone || '').replace(/\D/g, '');
    return digits.length >= 8 && digits.length <= 15;
}

async function sendSignupOTP() {
    const phone = document.getElementById('signupPhone').value.trim();
    if (!phone) { showError('Please enter phone number first'); return; }
    if (!validateEthiopianPhone(phone)) {
        showError('Enter a valid phone number with country code when outside Ethiopia.');
        return;
    }

    const fullname = (document.getElementById('signupFullname') && document.getElementById('signupFullname').value.trim()) || '';
    const username = (document.getElementById('signupUsername') && document.getElementById('signupUsername').value.trim()) || '';

    if (!fullname || !username) {
        showError('Please fill in fullname and username first');
        return;
    }

    const btn = document.querySelector('#signupForm .otp-btn');
    if (btn) { btn.disabled = true; btn.textContent = 'Sending...'; }

    try {
        const response = await fetch('/api/otp/send', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ phone, fullname, username, purpose: 'signup' })
        });
        const data = await response.json();
        if (!response.ok || !data.success) throw new Error(data.message || 'Could not send code.');
        const display = document.getElementById('otpDisplayMsg');
        if (display) {
            display.textContent = data.message;
            display.style.display = 'block';
        }
        showSuccess(data.message);
        startOtpCooldown(btn);
    } catch (error) {
        showError(error.message || 'Could not send a verification code.');
        if (btn) { btn.disabled = false; btn.textContent = 'Send OTP'; }
    }
}

async function sendForgotOTPCode() {
    const phone = document.getElementById('forgotPhone').value.trim();
    if (!phone) { showError('Please enter phone number first'); return; }
    if (!validateEthiopianPhone(phone)) {
        showError('Enter a valid phone number with country code when outside Ethiopia.');
        return;
    }
    if (!authOptions.smsProviders[getPhoneAuthRegion(phone)]) {
        updateForgotResetAvailability();
        showError('SMS password reset is unavailable for this phone region.');
        openTelegramSupport();
        return;
    }

    const btn = document.querySelector('#forgotForm .otp-btn');
    if (btn) { btn.disabled = true; btn.textContent = 'Sending...'; }
    try {
        const response = await fetch('/api/otp/send', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ phone, purpose: 'reset' })
        });
        const data = await response.json();
        if (!response.ok || !data.success) throw new Error(data.message || 'Could not send code.');
        showSuccess(data.message || 'If this number is registered, a code has been sent.');
        startOtpCooldown(btn);
    } catch (error) {
        showError(error.message || 'Could not send a verification code.');
        if (btn) { btn.disabled = false; btn.textContent = 'Send OTP'; }
    }
}

function startOtpCooldown(button) {
    if (!button) return;
    let seconds = 60;
    button.disabled = true;
    button.textContent = `Resend (${seconds}s)`;
    const timer = setInterval(() => {
        seconds -= 1;
        if (seconds <= 0) {
            clearInterval(timer);
            button.disabled = false;
            button.textContent = 'Send OTP';
        } else {
            button.textContent = `Resend (${seconds}s)`;
        }
    }, 1000);
}

function sendOTP() { sendSignupOTP(); }
function sendForgotOTP() { sendForgotOTPCode(); }

// Forgot password handler
async function handleForgotPassword(event) {
    event.preventDefault();
    hideMessages();
    
    const phone = document.getElementById('forgotPhone').value.trim();
    const otp = document.getElementById('forgotOTP').value.trim();
    const newPassword = document.getElementById('forgotNewPassword').value;
    
    if (!phone || !otp || !newPassword) {
        showError('Please fill in all fields');
        return;
    }
    if (!authOptions.smsProviders[getPhoneAuthRegion(phone)]) {
        updateForgotResetAvailability();
        showError('SMS password reset is unavailable for this phone region.');
        openTelegramSupport();
        return;
    }
    
    if (newPassword.length < 6) {
        showError('Password must be at least 6 characters');
        return;
    }

    const button = event.target.querySelector('button[type="submit"]');
    if (button) { button.disabled = true; button.textContent = 'Resetting...'; }
    try {
        const response = await fetch('/api/auth/reset-password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ phone, otp, newPassword })
        });
        const data = await response.json();
        if (!response.ok || !data.success) throw new Error(data.message || 'Password reset failed.');
        showSuccess(data.message || 'Password reset successfully. Please sign in.');
        setTimeout(() => switchTab('login'), 1500);
    } catch (error) {
        showError(error.message || 'Could not reset your password.');
    } finally {
        if (button) { button.disabled = false; button.textContent = 'Reset Password'; }
    }
}

async function initializePasswordResetLink() {
    const token = new URLSearchParams(window.location.hash.slice(1)).get('reset');
    if (!token) return;
    passwordResetLinkToken = token;
    const tabs = document.querySelector('.tabs');
    const view = document.getElementById('passwordResetLinkView');
    const subtitle = document.querySelector('.subtitle');
    ['loginForm', 'signupForm', 'forgotForm'].forEach(id => {
        const form = document.getElementById(id);
        form.classList.remove('active');
        form.hidden = true;
    });
    if (tabs) tabs.hidden = true;
    document.getElementById('telegramActions').hidden = true;
    view.hidden = false;
    subtitle.textContent = 'Choose a new password for your account';
    const phoneLabel = document.getElementById('passwordResetLinkPhone');
    const submit = document.getElementById('passwordResetLinkSubmit');
    phoneLabel.textContent = 'Checking reset link…';
    try {
        const response = await fetch('/api/auth/password-reset-link/validate', {
            method: 'POST',
            cache: 'no-store',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ token })
        });
        const data = await response.json();
        if (!response.ok || !data.success) throw new Error(data.message || 'This password reset link is invalid or expired.');
        passwordResetLinkValid = true;
        phoneLabel.textContent = `Account phone: ${data.phone}`;
        phoneLabel.dataset.phone = data.phone || '';
        renderTelegramSupportButtons(
            document.getElementById('resetLinkSupportButtons'),
            getTelegramSupportContacts(),
            data.phone
        );
        submit.disabled = false;
    } catch (error) {
        phoneLabel.textContent = error.message || 'This password reset link is invalid or expired.';
        document.getElementById('passwordResetLinkMessage').textContent = 'Request a new link from support if you still need help.';
        renderTelegramSupportButtons(
            document.getElementById('resetLinkSupportButtons'),
            getTelegramSupportContacts(),
            document.getElementById('forgotPhone').value.trim()
        );
    }
}

async function handlePasswordResetLink(event) {
    event.preventDefault();
    const newPassword = document.getElementById('passwordResetLinkNew').value;
    const confirmPassword = document.getElementById('passwordResetLinkConfirm').value;
    const message = document.getElementById('passwordResetLinkMessage');
    const submit = document.getElementById('passwordResetLinkSubmit');
    if (!passwordResetLinkValid || !passwordResetLinkToken) {
        message.textContent = 'This password reset link is invalid or expired.';
        return;
    }
    if (newPassword.length < 6 || newPassword.length > 256) {
        message.textContent = 'Password must be 6–256 characters.';
        return;
    }
    if (newPassword !== confirmPassword) {
        message.textContent = 'The new password and confirmation do not match.';
        return;
    }
    submit.disabled = true;
    message.textContent = 'Updating password…';
    try {
        const response = await fetch('/api/auth/password-reset-link/complete', {
            method: 'POST',
            cache: 'no-store',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ token: passwordResetLinkToken, newPassword, confirmPassword })
        });
        const data = await response.json();
        if (!response.ok || !data.success) throw new Error(data.message || 'Could not reset the password.');
        passwordResetLinkValid = false;
        passwordResetLinkToken = '';
        document.getElementById('passwordResetLinkForm').reset();
        message.textContent = data.message || 'Password reset successfully. You can now sign in.';
        history.replaceState(null, '', `${location.pathname}${location.search}`);
        window.setTimeout(() => {
            document.getElementById('passwordResetLinkView').hidden = true;
            document.querySelector('.tabs').hidden = authOptions.authFormMode === 'telegram-only';
            document.getElementById('loginForm').hidden = authOptions.authFormMode === 'telegram-only';
            document.querySelector('.subtitle').textContent =
                authOptions.authPageSubtitle || 'Sign in or create your account to continue';
            switchTab('login');
        }, 1500);
    } catch (error) {
        message.textContent = error.message || 'Could not reset the password.';
        submit.disabled = false;
    }
}

const telegramMiniAppButton = document.getElementById('telegramMiniAppButton');
if (telegramMiniAppButton) {
    telegramMiniAppButton.addEventListener('click', () => {
        if (window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData) {
            signInWithTelegramMiniApp();
            return;
        }
        if (!authOptions.telegramBotUsername) {
            showError('Telegram sign-in is not configured.');
            return;
        }
        window.location.href = `https://t.me/${encodeURIComponent(authOptions.telegramBotUsername)}?startapp=auth`;
    });
}

const signupMethodSelect = document.getElementById('signupMethod');
if (signupMethodSelect) signupMethodSelect.addEventListener('change', updateSignupMethod);
const signupPhoneInput = document.getElementById('signupPhone');
if (signupPhoneInput) signupPhoneInput.addEventListener('input', updateSignupMethod);
const forgotPhoneInput = document.getElementById('forgotPhone');
if (forgotPhoneInput) forgotPhoneInput.addEventListener('input', updateForgotResetAvailability);
updateForgotResetAvailability();
loadAuthOptions();
initializePasswordResetLink();

const authQuery = new URLSearchParams(window.location.search);
const referralCode = authQuery.get('ref');
if (referralCode) {
    const referralInput = document.getElementById('signupReferralCode');
    if (referralInput) referralInput.value = referralCode.trim().toUpperCase();
    switchTab('signup');
} else if (authQuery.get('mode') === 'signup') {
    switchTab('signup');
}
