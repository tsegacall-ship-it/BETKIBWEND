const nameElement = document.getElementById('agent-name');
const avatarElement = document.getElementById('avatar');
const welcomeTitle = document.getElementById('welcome-title');
const financeStatus = document.getElementById('finance-status');
const financeRequests = document.getElementById('finance-requests');
let financeRequestData = [];
let activeFinanceStatus = 'all';
let financeSummary = {};
let financePage = 1;
let financeTotalPages = 1;
let financeSearchTimer = null;
let activeFinancePanel = 'corepay';
let merchantFinancePage = 1;
let merchantFinanceTotalPages = 1;
let walletPage = 1;
let walletTotalPages = 1;
let walletSearchTimer = null;
let walletPayoutAccounts = [];
let withdrawalRequestToComplete = null;
let agentConversationRefreshTimer = null;
let childAccountCreatePending = false;
let currentAgentProfitSummary = null;
let currentAgentRole = '';
let currentAgentName = '';
let currentAgentUsername = '';
let accountOpenerVisible = false;
let unclaimedReportsVisible = true;
let agentTicketReportPage = 1;
let agentTicketReportTotalPages = 1;
let agentTicketClaimFilter = 'all';
let agentReportView = 'tickets';
let agentControlPage = 1;
let agentControlTotalPages = 1;
let agentControlCashierOptions = [];
let cashierPasswordResetPending = false;
let selectedCashierForPasswordReset = null;
let cashierGameFundingPending = false;
let selectedCashierForGameFunding = null;
const cashierGameLabels = {
    sportsbook: 'Sportsbook',
    'red-keno': 'Red Keno',
    'spin-win-vr': 'Spin Win',
    bingo: 'Bingo',
    'virtual-football': 'Virtual Football',
    'dog-racing': 'Dog Racing',
    'horse-racing': 'Horse Racing',
    'car-racing': 'Car Racing'
};
let agentDashboardSectionKey = 'agentDashboardSection';
let agentDashboardFiltersKey = 'agentDashboardFilters';

function saveAgentDashboardFilters() {
    const state = {
        overviewPeriod: document.getElementById('overview-period').value,
        overviewFrom: document.getElementById('overview-from').value,
        overviewTo: document.getElementById('overview-to').value,
        financeSearch: document.getElementById('finance-search').value,
        financeType: document.getElementById('finance-type-filter').value,
        financePeriod: document.getElementById('finance-period').value,
        financeFrom: document.getElementById('finance-from').value,
        financeTo: document.getElementById('finance-to').value,
        financeStatus: activeFinanceStatus,
        financePage,
        walletSearch: document.getElementById('wallet-search').value,
        walletType: document.getElementById('wallet-type-filter').value,
        walletStatus: document.getElementById('wallet-status-filter').value,
        walletPeriod: document.getElementById('wallet-period').value,
        walletFrom: document.getElementById('wallet-from').value,
        walletTo: document.getElementById('wallet-to').value,
        walletPage,
        myShopCashier: document.getElementById('my-shop-cashier-filter').value,
        myShopPeriod: document.getElementById('my-shop-period').value,
        myShopFrom: document.getElementById('my-shop-from').value,
        myShopTo: document.getElementById('my-shop-to').value,
        agentReportPeriod: document.getElementById('agent-report-period').value,
        agentReportFrom: document.getElementById('agent-report-from').value,
        agentReportTo: document.getElementById('agent-report-to').value,
        agentReportCashier: document.getElementById('agent-report-cashier').value,
        agentReportGame: document.getElementById('agent-report-game').value,
        agentReportSearch: document.getElementById('agent-report-search').value,
        agentReportClaimFilter: agentTicketClaimFilter,
        agentControlCashier: document.getElementById('agent-control-cashier').value,
        agentControlCashierFilter: document.getElementById('agent-control-cashier-filter').value,
        agentControlPeriod: document.getElementById('agent-control-period').value,
        agentControlFrom: document.getElementById('agent-control-from').value,
        agentControlTo: document.getElementById('agent-control-to').value
    };
    sessionStorage.setItem(agentDashboardFiltersKey, JSON.stringify(state));
}

function restoreAgentDashboardFilters() {
    const saved = sessionStorage.getItem(agentDashboardFiltersKey);
    if (!saved) return;
    try {
        const state = JSON.parse(saved);
        const setValue = (id, value) => {
            const field = document.getElementById(id);
            if (field && typeof value === 'string') field.value = value;
        };
        setValue('overview-period', state.overviewPeriod);
        setValue('overview-from', state.overviewFrom);
        setValue('overview-to', state.overviewTo);
        setValue('finance-search', state.financeSearch);
        setValue('finance-type-filter', state.financeType);
        setValue('finance-period', state.financePeriod);
        setValue('finance-from', state.financeFrom);
        setValue('finance-to', state.financeTo);
        setValue('wallet-search', state.walletSearch);
        setValue('wallet-type-filter', state.walletType);
        setValue('wallet-status-filter', state.walletStatus);
        setValue('wallet-period', state.walletPeriod);
        setValue('wallet-from', state.walletFrom);
        setValue('wallet-to', state.walletTo);
        setValue('my-shop-cashier-filter', state.myShopCashier);
        setValue('my-shop-period', state.myShopPeriod);
        setValue('my-shop-from', state.myShopFrom);
        setValue('my-shop-to', state.myShopTo);
        setValue('agent-report-period', state.agentReportPeriod);
        setValue('agent-report-from', state.agentReportFrom);
        setValue('agent-report-to', state.agentReportTo);
        setValue('agent-report-cashier', state.agentReportCashier);
        setValue('agent-report-game', state.agentReportGame);
        setValue('agent-report-search', state.agentReportSearch);
        if (['all', 'unclaimed'].includes(state.agentReportClaimFilter)) {
            agentTicketClaimFilter = state.agentReportClaimFilter;
            document.querySelectorAll('[data-agent-report-claim-filter]').forEach(tab => {
                const active = tab.dataset.agentReportClaimFilter === agentTicketClaimFilter;
                tab.classList.toggle('active', active);
                tab.setAttribute('aria-selected', String(active));
            });
        }
        setValue('agent-control-cashier', state.agentControlCashier);
        setValue('agent-control-cashier-filter', state.agentControlCashierFilter);
        setValue('agent-control-period', state.agentControlPeriod);
        setValue('agent-control-from', state.agentControlFrom);
        setValue('agent-control-to', state.agentControlTo);
        if (['all', 'pending', 'accepted', 'rejected'].includes(state.financeStatus)) {
            activeFinanceStatus = state.financeStatus;
            document.querySelectorAll('.finance-status-tab').forEach(tab => {
                const active = tab.dataset.statusFilter === activeFinanceStatus;
                tab.classList.toggle('active', active);
                tab.setAttribute('aria-selected', String(active));
            });
        }
        financePage = Number.isInteger(state.financePage) && state.financePage > 0 ? state.financePage : 1;
        walletPage = Number.isInteger(state.walletPage) && state.walletPage > 0 ? state.walletPage : 1;
        updateFinanceDateControls();
        updateWalletDateControls();
        updateMyShopDateControls();
        updateAgentControlDateControls();
        updateAgentTicketReportDateControls();
        updateAgentGrandReportDateControls();
    } catch (error) {
        console.warn('Could not restore saved agent dashboard filters:', error);
        sessionStorage.removeItem(agentDashboardFiltersKey);
    }
}

async function updatePresence(online = true) {
    const response = await fetch('/api/agent-portal/corepay/presence', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ online })
    });
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message || 'Could not update agent availability');
}

function getCorepayProviderLabel(account) {
    if (account.provider === 'bank') return account.bank_name;
    return { telebirr: 'Telebirr', ebirr: 'E-Birr', cbe: 'CBE Birr' }[account.provider] || account.provider;
}

function renderCorepayPaymentAccounts(accounts) {
    const list = document.getElementById('corepay-account-list');
    list.replaceChildren();
    if (!accounts.length) {
        const empty = document.createElement('p');
        empty.className = 'finance-status';
        empty.textContent = 'No payment accounts saved. Add at least one to appear on the COREPAY page.';
        list.appendChild(empty);
        return;
    }
    accounts.forEach(account => {
        const card = document.createElement('article');
        card.className = 'corepay-payment-account-card';
        const details = document.createElement('div');
        const heading = document.createElement('h4');
        heading.textContent = getCorepayProviderLabel(account);
        const information = document.createElement('p');
        information.textContent = `${account.account_holder} · ${account.account_number}`;
        details.append(heading, information);
        const remove = document.createElement('button');
        remove.className = 'message-button';
        remove.type = 'button';
        remove.textContent = 'Remove';
        remove.addEventListener('click', () => deleteCorepayPaymentAccount(account.id));
        card.append(details, remove);
        list.appendChild(card);
    });
}

async function loadCorepayPaymentAccounts() {
    const status = document.getElementById('corepay-account-status');
    status.textContent = 'Loading saved payment accounts…';
    try {
        const response = await fetch('/api/agent-portal/corepay/payment-accounts', {
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { Accept: 'application/json' }
        });
        const result = await response.json();
        if (!response.ok || !result.success || !Array.isArray(result.accounts)) {
            throw new Error(result.message || `Request failed (${response.status})`);
        }
        renderCorepayPaymentAccounts(result.accounts);
        status.textContent = '';
    } catch (error) {
        console.error('Could not load COREPAY payment accounts:', error);
        status.textContent = `Could not load payment accounts: ${error.message}`;
    }
}

async function deleteCorepayPaymentAccount(id) {
    if (!(await window.confirmAction('Remove this COREPAY payment account?', { kind: 'danger' }))) return;
    const status = document.getElementById('corepay-account-status');
    try {
        const response = await fetch(`/api/agent-portal/corepay/payment-accounts/${encodeURIComponent(id)}`, {
            method: 'DELETE',
            credentials: 'same-origin',
            headers: { Accept: 'application/json' }
        });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || `Request failed (${response.status})`);
        await loadCorepayPaymentAccounts();
        status.textContent = result.message;
    } catch (error) {
        console.error('Could not remove COREPAY payment account:', error);
        status.textContent = `Could not remove payment account: ${error.message}`;
    }
}

async function refreshAccountOpenerAccess() {
    const response = await fetch('/api/agent-portal/session', {
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { Accept: 'application/json' }
    });
    if (response.status === 401) {
        window.location.replace('/agent/login.html');
        return;
    }
    const result = await response.json();
    if (!response.ok || !result.success || !result.user) {
        throw new Error(result.message || `Session request failed (${response.status})`);
    }
    const enabled = result.user.accountOpenerVisible === true;
    const showUnclaimed = result.user.unclaimedReportsVisible !== false;
    if (enabled === accountOpenerVisible && showUnclaimed === unclaimedReportsVisible) return;
    accountOpenerVisible = enabled;
    unclaimedReportsVisible = showUnclaimed;
    const link = document.querySelector('.nav-link[data-section="account-opener"]');
    if (link) link.hidden = !enabled;
    const unclaimedTab = document.querySelector('[data-agent-report-claim-filter="unclaimed"]');
    if (unclaimedTab) unclaimedTab.hidden = !showUnclaimed;
    if (!showUnclaimed && agentTicketClaimFilter === 'unclaimed') {
        agentTicketClaimFilter = 'all';
        document.querySelectorAll('[data-agent-report-claim-filter]').forEach(tab => {
            const active = tab.dataset.agentReportClaimFilter === 'all';
            tab.classList.toggle('active', active);
            tab.setAttribute('aria-selected', String(active));
        });
        if (window.location.hash === '#reports') loadAgentTicketReports(1);
    }
    if (!enabled && window.location.hash === '#account-opener') showDashboardSection('overview');
}

async function loadAgentSession() {
    const response = await fetch('/api/agent-portal/session', { credentials: 'same-origin' });
    if (response.status === 401) {
        window.location.replace('/agent/login.html');
        return false;
    }

    const result = await response.json();
    if (!response.ok || !result.success || !result.user) {
        throw new Error(result.message || 'Could not load the agent session');
    }

    const username = result.user.username;
    const userStorageKey = encodeURIComponent(String(username).toLowerCase());
    agentDashboardSectionKey = `agentDashboardSection:${userStorageKey}`;
    agentDashboardFiltersKey = `agentDashboardFilters:${userStorageKey}`;
    const fullName = result.user.fullname || username;
    currentAgentName = fullName;
    currentAgentUsername = username;
    const roleLabel = result.user.role === 'own_shop'
        ? 'Own Shop'
        : result.user.role === 'master_agent' ? 'Master Agent' : 'Agent';
    currentAgentRole = result.user.role;
    const ownShopPayoutPanel = document.getElementById('ownShopProfitPayoutPanel');
    if (ownShopPayoutPanel) ownShopPayoutPanel.hidden = currentAgentRole !== 'own_shop';
    const profitWithdrawalCorepayPanel = document.getElementById('profitWithdrawalCorepayPanel');
    const profitWithdrawalCard = document.getElementById('request-agent-profit-withdrawal');
    const profitWithdrawalCardLabel = document.getElementById('request-agent-profit-withdrawal-label');
    const withdrawalsDescription = document.getElementById('withdrawals-description');
    if (withdrawalsDescription) {
        withdrawalsDescription.textContent = currentAgentRole === 'master_agent'
            ? 'Review your earnings here. Use the COREPAY card below to request a withdrawal through an online or offline Own Shop.'
            : 'Review earned profit and request a Corepay withdrawal from your available profit pool.';
    }
    if (currentAgentRole === 'master_agent') {
        if (profitWithdrawalCorepayPanel) profitWithdrawalCorepayPanel.hidden = false;
        if (profitWithdrawalCard) profitWithdrawalCard.hidden = false;
        if (profitWithdrawalCardLabel) profitWithdrawalCardLabel.textContent = 'Open the COREPAY withdrawal page';
        document.getElementById('profit-withdrawal-corepay-description').textContent =
            'Open COREPAY to submit a withdrawal request to an online or offline Own Shop. Approval credits the Own Shop and deducts the amount from your wallet.';
        document.getElementById('request-agent-profit-withdrawal').href =
            '/corepay/?flow=withdraw&agentPayout=1';
    } else if (currentAgentRole === 'own_shop') {
        if (profitWithdrawalCorepayPanel) profitWithdrawalCorepayPanel.hidden = false;
        if (profitWithdrawalCard) profitWithdrawalCard.hidden = true;
        document.getElementById('profit-withdrawal-corepay-description').textContent =
            'Review Master Agent withdrawal requests in the COREPAY Finance panel. Approval credits this Own Shop wallet and deducts the sending Master Agent wallet.';
        if (profitWithdrawalCardLabel) profitWithdrawalCardLabel.textContent = 'Use the Finance COREPAY review panel';
    } else {
        if (profitWithdrawalCorepayPanel) profitWithdrawalCorepayPanel.hidden = true;
    }
    document.getElementById('wallet-request-type').dispatchEvent(new Event('change'));
    accountOpenerVisible = result.user.accountOpenerVisible === true;
    unclaimedReportsVisible = result.user.unclaimedReportsVisible !== false;
    const merchantId = String(result.user.merchantId || '');
    const merchantAccessEnabled = result.user.merchantAccessEnabled === true;
    nameElement.textContent = fullName;
    avatarElement.textContent = fullName.trim().charAt(0).toUpperCase() || 'M';
    welcomeTitle.textContent = `Welcome back, ${fullName}`;
    document.getElementById('account-role').textContent = roleLabel;
    document.getElementById('sidebar-role').textContent = roleLabel;
    document.getElementById('agent-merchant-id').textContent = merchantId || 'Not assigned';
    document.getElementById('agent-merchant-access').textContent = merchantAccessEnabled ? 'Access enabled' : 'Access disabled';
    document.getElementById('merchant-finance-id').textContent = merchantId || 'Not assigned';
    document.getElementById('merchant-finance-access-note').textContent = merchantAccessEnabled
        ? 'Customers can submit requests using your Merchant ID.'
        : 'Merchant requests are disabled by Root. You can still review existing requests.';
    document.getElementById('profit-withdrawal-account-name').textContent = `${fullName} · @${username}`;
    document.getElementById('profit-withdrawal-account-role').textContent = `${roleLabel} account`;
    document.getElementById('portal-eyebrow').textContent = result.user.role === 'own_shop' ? 'OWN SHOP PORTAL' : 'AGENT PORTAL';
    const financeLink = document.querySelector('.nav-link[data-section="finance"]');
    const accountOpenerLink = document.querySelector('.nav-link[data-section="account-opener"]');
    if (accountOpenerLink) accountOpenerLink.hidden = !accountOpenerVisible;
    const unclaimedTab = document.querySelector('[data-agent-report-claim-filter="unclaimed"]');
    if (unclaimedTab) unclaimedTab.hidden = !unclaimedReportsVisible;
    const financeEnabled = result.user.corepayVisible === true || Boolean(merchantId);
    if (financeLink) financeLink.hidden = !financeEnabled;
    const corepayFinanceTab = document.getElementById('finance-corepay-tab');
    if (corepayFinanceTab) corepayFinanceTab.hidden = result.user.corepayVisible !== true;
    if (result.user.corepayVisible !== true && activeFinancePanel === 'corepay') {
        activateFinancePanel('merchant', false);
    }
    if (!financeEnabled && window.location.hash === '#finance') {
        document.querySelector('.nav-link[data-section="overview"]').click();
    }
    const walletLink = document.querySelector('.nav-link[data-section="wallet"]');
    if (walletLink) walletLink.hidden = !['master_agent', 'own_shop'].includes(result.user.role);
    document.querySelector('.nav-link[data-section="withdrawals"]').hidden =
        !['master_agent', 'own_shop'].includes(result.user.role);
    const myShopLink = document.querySelector('.nav-link[data-section="my-shop"]');
    if (myShopLink) myShopLink.hidden = !['master_agent', 'own_shop'].includes(result.user.role);
    restoreAgentDashboardFilters();
    updateOverviewDateControls();
    const requestedSection = window.location.hash.slice(1) || sessionStorage.getItem(agentDashboardSectionKey) || 'overview';
    const activeSection = showDashboardSection(requestedSection, false);
    loadAgentOverview(result.user);
    const refreshOverview = () => {
        saveAgentDashboardFilters();
        if (document.getElementById('overview-period').value === 'custom' &&
            (!document.getElementById('overview-from').value ||
                !document.getElementById('overview-to').value)) {
            document.getElementById('overview-analysis-note').textContent =
                'Choose both dates to load period earnings and activity. Balances remain current.';
            document.getElementById('agent-overview-period-profit').textContent = 'Choose dates';
            document.getElementById('agent-overview-period-activity').textContent = 'Choose dates';
            return;
        }
        loadAgentOverview(result.user);
    };
    document.getElementById('refresh-agent-overview').addEventListener('click', refreshOverview);
    document.getElementById('overview-period').addEventListener('change', () => {
        updateOverviewDateControls();
        saveAgentDashboardFilters();
        if (document.getElementById('overview-period').value !== 'custom') refreshOverview();
    });
    ['overview-from', 'overview-to'].forEach(id => {
        document.getElementById(id).addEventListener('change', refreshOverview);
    });
    await updatePresence(true);
    window.setInterval(() => updatePresence(true).catch(error => {
        console.error('Could not renew COREPAY agent availability:', error);
    }), 20000);
    window.setInterval(() => refreshAccountOpenerAccess().catch(error => {
        console.error('Could not refresh Account Opener access:', error);
    }), 20000);
    window.setInterval(() => {
        const financeSection = document.getElementById('finance');
        if (document.visibilityState === 'visible' && financeSection && !financeSection.hidden) {
            if (activeFinancePanel === 'merchant') loadMerchantRequests();
            else loadFinanceRequests();
        }
        const accountSection = document.getElementById('account-opener');
        if (accountOpenerVisible && document.visibilityState === 'visible' &&
            accountSection && !accountSection.hidden) {
            loadChildAccounts();
        }
        const myShopSection = document.getElementById('my-shop');
        if (result.user.role === 'own_shop' && document.visibilityState === 'visible' &&
            myShopSection && !myShopSection.hidden) {
            loadMyShop();
        }
        const reportsSection = document.getElementById('reports');
        if (document.visibilityState === 'visible' && reportsSection && !reportsSection.hidden) {
            loadAgentTicketReports();
        }
        const controlSection = document.getElementById('agent-control');
        if (document.visibilityState === 'visible' && controlSection && !controlSection.hidden) {
            loadAgentControl();
        }
        const walletSection = document.getElementById('wallet');
        if (['master_agent', 'own_shop'].includes(result.user.role) && document.visibilityState === 'visible' &&
            walletSection && !walletSection.hidden) {
            loadWallet();
        }
    }, 20000);
    if (['master_agent', 'own_shop'].includes(result.user.role)) {
        await loadAgentProfitSummary();
        if (activeSection !== 'wallet') await loadWallet();
    }
    return true;
}

async function loadAgentOverview(user) {
    const roleLabel = user.role === 'own_shop'
        ? 'Own Shop'
        : user.role === 'master_agent' ? 'Master Agent' : 'Agent';
    const cashierCount = document.getElementById('agent-overview-cashier-count');
    const cashierDetail = document.getElementById('agent-overview-cashier-detail');
    const playerCount = document.getElementById('agent-overview-player-count');
    const playerDetail = document.getElementById('agent-overview-player-detail');
    const setOverviewValue = (valueId, detailId, value, detail) => {
        document.getElementById(valueId).textContent = value;
        document.getElementById(detailId).textContent = detail;
    };
    const requestOverviewData = async (url, label) => {
        const response = await fetch(url, {
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { Accept: 'application/json' }
        });
        const result = await response.json();
        if (!response.ok || !result.success) {
            throw new Error(result.message || `${label} failed (${response.status})`);
        }
        return result;
    };
    let periodRange = {};
    let periodError = null;
    try {
        periodRange = financeDateRange('overview');
    } catch (error) {
        periodError = error;
    }
    const periodParams = new URLSearchParams();
    if (periodRange.from) periodParams.set('from', periodRange.from);
    if (periodRange.to) periodParams.set('to', periodRange.to);
    const periodQuery = periodParams.toString();
    const withPeriod = path => `${path}${periodQuery ? `?${periodQuery}` : ''}`;

    document.getElementById('agent-overview-role').textContent = roleLabel;
    document.getElementById('agent-overview-identity').textContent = `${user.fullname || user.username} · @${user.username}`;
    document.getElementById('agent-overview-copy').textContent =
        `Your ${roleLabel} workspace at a glance: accounts, cashiers, balances and activity.`;
    const hasShopAccess = ['master_agent', 'own_shop'].includes(user.role);
    document.getElementById('agent-overview-wallet-card').hidden = !hasShopAccess;
    document.getElementById('overview-analysis-note').textContent = periodError
        ? `${periodError.message}. Balances and account counts remain current.`
        : 'Balances and account counts are current. Earnings and activity use this period and only your own accounts.';

    if (hasShopAccess) {
        cashierCount.textContent = 'Loading…';
        cashierDetail.textContent = 'Loading your own shop cashiers';
        setOverviewValue(
            'agent-overview-cash-balance', 'agent-overview-cash-detail',
            'Loading…', 'Loading current balances across your cashier shops'
        );
        setOverviewValue(
            'agent-overview-package-balance', 'agent-overview-package-detail',
            'Loading…', 'Loading current game package balances'
        );
        try {
            const result = await requestOverviewData('/api/agent-portal/my-shop/cashiers', 'Cashier summary');
            if (!result.summary || !Array.isArray(result.cashiers)) {
                throw new Error('Cashier summary returned incomplete data');
            }
            cashierCount.textContent = `${Number(result.summary.activeCount) || 0} active`;
            cashierDetail.textContent = `${Number(result.summary.cashierCount) || 0} total cashiers owned by this account`;
            const floatBalance = Number(result.summary.totalFloat) || 0;
            const redKenoBalance = Number(result.summary.totalRedKenoBalance) || 0;
            const packageBalance = result.cashiers.reduce((sum, cashier) => sum +
                (cashier.package_mode === 'shared'
                    ? Number(cashier.package_balance) || 0
                    : Array.isArray(cashier.gameWallets)
                        ? cashier.gameWallets.reduce((walletSum, wallet) =>
                            walletSum + (Number(wallet.packageBalance) || 0), 0)
                        : 0), 0);
            setOverviewValue(
                'agent-overview-cash-balance', 'agent-overview-cash-detail',
                `${formatMoney(floatBalance + redKenoBalance)} ETB`,
                `Cashier float ${formatMoney(floatBalance)} · Red Keno ${formatMoney(redKenoBalance)} ETB`
            );
            setOverviewValue(
                'agent-overview-package-balance', 'agent-overview-package-detail',
                `${formatMoney(packageBalance)} ETB`,
                `Across ${result.cashiers.length.toLocaleString()} cashier shop(s)`
            );
        } catch (error) {
            console.error('Could not load agent overview cashiers:', error);
            cashierCount.textContent = 'Unavailable';
            cashierDetail.textContent = error.message;
            setOverviewValue(
                'agent-overview-cash-balance', 'agent-overview-cash-detail',
                'Unavailable', error.message
            );
            setOverviewValue(
                'agent-overview-package-balance', 'agent-overview-package-detail',
                'Unavailable', error.message
            );
        }
    } else {
        cashierCount.textContent = 'Not available';
        cashierDetail.textContent = 'This account does not own cashier shops';
        setOverviewValue(
            'agent-overview-cash-balance', 'agent-overview-cash-detail',
            'Not available', 'Cashier shop access is not available for this account'
        );
        setOverviewValue(
            'agent-overview-package-balance', 'agent-overview-package-detail',
            'Not available', 'Cashier shop access is not available for this account'
        );
    }

    if (accountOpenerVisible) {
        playerCount.textContent = 'Loading…';
        playerDetail.textContent = 'Loading your own child users';
        try {
            const result = await requestOverviewData('/api/agent-portal/children', 'Child-user summary');
            if (!result.summary || !Array.isArray(result.children)) {
                throw new Error('Child-user summary returned incomplete data');
            }
            playerCount.textContent = Number(result.summary.childCount || 0).toLocaleString();
            const childBalance = result.children.reduce((sum, child) => sum + (Number(child.balance) || 0), 0);
            playerDetail.textContent = `Your child users · combined balance ${formatMoney(childBalance)} ETB`;
        } catch (error) {
            console.error('Could not load agent overview player accounts:', error);
            playerCount.textContent = 'Unavailable';
            playerDetail.textContent = error.message;
        }
    } else {
        playerCount.textContent = 'Not enabled';
        playerDetail.textContent = 'Child-user access is disabled for this account';
    }

    if (periodError) {
        setOverviewValue(
            'agent-overview-period-profit', 'agent-overview-period-profit-detail',
            'Choose dates', periodError.message
        );
        setOverviewValue(
            'agent-overview-period-activity', 'agent-overview-period-activity-detail',
            'Choose dates', 'Select both dates to load activity'
        );
        return;
    }

    let childActivityCount = null;
    let childEarnings = null;
    try {
        const result = await requestOverviewData(
            withPeriod('/api/agent-portal/children/earnings'),
            'Child-user earnings'
        );
        if (!result.summary) throw new Error('Child-user earnings returned incomplete data');
        childEarnings = result.summary;
        childActivityCount = Number(result.summary.betCount) || 0;
    } catch (error) {
        console.error('Could not load period child-user earnings:', error);
    }

    if (hasShopAccess) {
        try {
            const result = await requestOverviewData(
                withPeriod('/api/agent-portal/wallet/profit-summary'),
                'Period profit summary'
            );
            if (!result.summary || !result.periodSummary) {
                throw new Error('Period profit summary returned incomplete data');
            }
            document.getElementById('agent-overview-wallet-balance').textContent =
                `${formatMoney(result.summary.balance)} ETB`;
            document.getElementById('agent-overview-wallet-detail').textContent =
                `${roleLabel} wallet balance`;
            const period = result.periodSummary;
            setOverviewValue(
                'agent-overview-period-profit', 'agent-overview-period-profit-detail',
                `${formatMoney(period.totalProfitEarned)} ETB`,
                `Withdrawals ${formatMoney(period.customerWithdrawalProfit)} · COREPAY customer deposits ${formatMoney(period.customerDepositProfit)} · Pending COREPAY deposit profit ${formatMoney(period.pendingCustomerDepositProfit)} · Agent / Merchant ID deposits ${formatMoney(period.walletDepositProfit)} · Child users ${formatMoney(period.childUserProfit)} ETB`
            );
        } catch (error) {
            console.error('Could not load period agent earnings:', error);
            setOverviewValue(
                'agent-overview-period-profit', 'agent-overview-period-profit-detail',
                'Unavailable', error.message
            );
        }
    } else if (childEarnings) {
        setOverviewValue(
            'agent-overview-period-profit', 'agent-overview-period-profit-detail',
            `${formatMoney(childEarnings.agentProfit)} ETB`,
            'Profit earned from your child users in this period'
        );
    } else {
        setOverviewValue(
            'agent-overview-period-profit', 'agent-overview-period-profit-detail',
            'Unavailable', 'Could not load period child-user earnings'
        );
    }

    if (hasShopAccess) {
        try {
            const result = await requestOverviewData(
                withPeriod('/api/agent-portal/my-shop/cashier-activity'),
                'Cashier activity'
            );
            if (!result.pagination || !Number.isFinite(Number(result.pagination.total))) {
                throw new Error('Cashier activity returned incomplete data');
            }
            if (childActivityCount === null) throw new Error('Could not load child-user activity');
            const cashierActivityCount = Number(result.pagination.total) || 0;
            setOverviewValue(
                'agent-overview-period-activity', 'agent-overview-period-activity-detail',
                (cashierActivityCount + childActivityCount).toLocaleString(),
                `${cashierActivityCount.toLocaleString()} cashier entries · ${childActivityCount.toLocaleString()} settled child bets`
            );
        } catch (error) {
            console.error('Could not load period account activity:', error);
            setOverviewValue(
                'agent-overview-period-activity', 'agent-overview-period-activity-detail',
                'Unavailable', error.message
            );
        }
    } else if (childActivityCount !== null) {
        setOverviewValue(
            'agent-overview-period-activity', 'agent-overview-period-activity-detail',
            childActivityCount.toLocaleString(),
            'Settled bets from your child users in this period'
        );
    } else {
        setOverviewValue(
            'agent-overview-period-activity', 'agent-overview-period-activity-detail',
            'Unavailable', 'Could not load period child-user activity'
        );
    }
}

function appendText(parent, tag, value, className) {
    const element = document.createElement(tag);
    element.textContent = value == null ? '' : String(value);
    if (className) element.className = className;
    parent.appendChild(element);
    return element;
}

function renderFinanceRequests(requests) {
    financeRequests.replaceChildren();
    if (!requests.length) {
        appendText(financeRequests, 'p', 'No COREPAY requests are assigned to you yet.', 'finance-empty');
        return;
    }
    requests.forEach(request => {
        const card = document.createElement('article');
        card.className = `finance-request-card${request.refunded_at ? ' is-refunded' : ''}`;
        const heading = document.createElement('div');
        heading.className = 'finance-request-heading';
        appendText(heading, 'h3', `#${request.id} · ${request.type} · ${Number(request.amount).toLocaleString()} ETB`);
        appendText(heading, 'span', request.refunded_at ? 'refunded by root' : request.status, `request-status ${request.refunded_at ? 'rejected' : request.status}`);
        card.appendChild(heading);
        if (request.refunded_at) {
            appendText(card, 'div',
                `Root refunded this withdrawal. Reason: ${request.refund_reason || 'No reason provided.'}`,
                'finance-refund-alert'
            ).setAttribute('role', 'alert');
        }
        appendText(card, 'p', `Customer: ${request.customer_full_name || request.customer_username || 'Customer'} · ${request.customer_phone || 'No phone on file'}`);
        if (request.type === 'withdraw') {
            appendText(card, 'p', `Payout method: ${request.method} · Bank/wallet: ${request.bank_name || '—'} · Account/wallet number: ${request.account_number || '—'} · Account holder: ${request.account_holder || '—'}`);
            if (request.transaction_id) appendText(card, 'p', `Payout transaction ID: ${request.transaction_id}`);
        } else {
            appendText(card, 'p',
                `Payment account: ${request.bank_name || request.method} · ${request.account_holder || '—'} · ${request.account_number || '—'} · Transaction ID: ${request.transaction_id || '—'}`
            );
        }
        appendText(card, 'p', `Submitted: ${request.created_at || '—'}`);
        if (request.type === 'withdraw' && Number(request.profit_amount) > 0) {
            appendText(card, 'p',
                    `Agent profit (${Number(request.profit_percent)}%): ${formatMoney(request.profit_amount)} · Funded by the platform pool.`,
                'agent-message'
            );
        }
        if (request.type === 'deposit' && Number(request.profit_amount) > 0) {
            const profitStatus = request.status !== 'accepted'
                ? `Expected customer deposit profit (${Number(request.profit_percent)}%): ${formatMoney(request.profit_amount)}.`
                : request.profit_settled
                    ? `Customer deposit profit credited (${Number(request.profit_percent)}%): ${formatMoney(request.profit_amount)} from the platform pool.`
                    : `Customer deposit profit settlement review needed (${Number(request.profit_percent)}%): ${formatMoney(request.profit_amount)}.`;
            appendText(card, 'p', profitStatus, 'agent-message');
        }
            if (request.status === 'accepted') {
                appendText(card, 'p', request.type === 'deposit'
                    ? `${formatMoney(request.amount)} was deducted from your available agent wallet and credited to the customer wallet.`
                    : request.agent_wallet_transfer_applied
                        ? `${formatMoney(request.amount)} was deducted from the customer wallet and credited to your agent wallet.`
                        : 'This is a historical withdrawal request; its wallet transfer direction was not recorded.');
            }
        if (request.has_receipt) {
            const receipt = document.createElement('button');
            receipt.type = 'button';
            receipt.className = 'view-receipt-button';
            receipt.textContent = request.type === 'withdraw' ? 'View payout receipt' : 'View receipt image';
            receipt.addEventListener('click', () => openReceiptPreview(request.id, request.receipt_mime));
            const receiptLink = document.createElement('a');
            receiptLink.className = 'view-receipt-button';
            receiptLink.href = `/api/agent-portal/corepay/requests/${encodeURIComponent(request.id)}/receipt`;
            receiptLink.target = '_blank';
            receiptLink.rel = 'noopener noreferrer';
            receiptLink.textContent = 'Open receipt in new tab';
            card.append(receipt, receiptLink);
        }
        if (request.agent_message) appendText(card, 'p', `Previous message: ${request.agent_message}`, 'agent-message');
        if (request.finance_message) appendText(card, 'p', `Previous message from Root: ${request.finance_message}`, 'agent-message');

        if (request.status === 'pending') {
            const actions = document.createElement('div');
            actions.className = 'finance-request-actions';
            const accept = document.createElement('button');
            accept.type = 'button';
            accept.className = 'accept-button';
            accept.textContent = request.type === 'deposit' ? 'Accept and credit deposit' : 'Upload payout receipt & accept';
            accept.addEventListener('click', () => {
                if (request.type === 'withdraw') openWithdrawalPayoutForm(request);
                else reviewRequest(request);
            });
            actions.append(accept);
            card.appendChild(actions);
        }
        const messageActions = document.createElement('div');
        messageActions.className = 'finance-request-actions';
        [['Message customer', 'customer'], ['Message Root', 'root']].forEach(([label, recipientRole]) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'message-button corepay-message-action';
            button.textContent = label;
            button.addEventListener('click', () => openAgentCorepayConversation(request.id, recipientRole));
            messageActions.appendChild(button);
        });
        card.appendChild(messageActions);
        financeRequests.appendChild(card);
    });
}

function formatMoney(amount) {
    return `${Number(amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ETB`;
}

function applyFinanceFilters() {
    const summary = financeSummary;
    document.getElementById('finance-count-all').textContent = String(summary.totalCount || 0);
    document.getElementById('finance-count-pending').textContent = String(summary.pendingCount || 0);
    document.getElementById('finance-count-accepted').textContent = String(summary.acceptedCount || 0);
    document.getElementById('finance-count-rejected').textContent = String(summary.rejectedCount || 0);
    const financeBadge = document.getElementById('finance-nav-badge');
    financeBadge.textContent = String(summary.pendingCount || 0);
    financeBadge.hidden = Number(summary.pendingCount) === 0;
    document.getElementById('finance-deposit-total').textContent = formatMoney(summary.depositAmount);
    document.getElementById('finance-deposit-count').textContent = `${Number(summary.depositCount || 0)} requests`;
    document.getElementById('finance-withdraw-total').textContent = formatMoney(summary.withdrawAmount);
    document.getElementById('finance-withdraw-count').textContent = `${Number(summary.withdrawCount || 0)} requests`;
    document.getElementById('finance-pending-total').textContent = formatMoney(summary.pendingAmount);
    document.getElementById('finance-pending-count').textContent = `${Number(summary.pendingCount || 0)} requests`;
    document.getElementById('finance-withdraw-profit').textContent = formatMoney(summary.withdrawProfit);
    document.getElementById('finance-customer-deposit-profit').textContent =
        formatMoney(summary.totalCustomerDepositProfit);
    document.getElementById('finance-pending-customer-deposit-profit').textContent =
        formatMoney(summary.pendingCustomerDepositProfit);
    document.getElementById('finance-wallet-deposit-profit').textContent =
        formatMoney(summary.depositProfitEarned);
    document.querySelector('#finance-withdraw-profit + small').textContent =
        `${Number(financeSummary.withdrawProfitPercent || 0)}% rate · profit on accepted customer withdrawals`;
    document.querySelector('#finance-wallet-deposit-profit + small').textContent =
        `Includes ${formatMoney(summary.customerDepositProfit)} COREPAY customer-deposit profit`;
    document.querySelector('#finance-customer-deposit-profit + small').textContent =
        `${Number(financeSummary.customerDepositProfitPercent || 0)}% rate · Credited to the wallet on acceptance`;
    renderFinanceRequests(financeRequestData);
    renderFinancePagination();
}

function renderFinancePagination() {
    const container = document.getElementById('finance-pagination');
    container.replaceChildren();
    if (financeTotalPages <= 1) return;
    const addButton = (label, page, disabled = false, active = false) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = label;
        button.disabled = disabled;
        if (active) button.classList.add('active');
        button.addEventListener('click', () => {
            financePage = page;
            saveAgentDashboardFilters();
            loadFinanceRequests();
        });
        container.appendChild(button);
    };
    addButton('Previous', Math.max(1, financePage - 1), financePage <= 1);
    const first = Math.max(1, financePage - 2);
    const last = Math.min(financeTotalPages, first + 4);
    for (let page = first; page <= last; page += 1) addButton(String(page), page, false, page === financePage);
    addButton('Next', Math.min(financeTotalPages, financePage + 1), financePage >= financeTotalPages);
    const info = document.createElement('span');
    info.textContent = `Page ${financePage} of ${financeTotalPages}`;
    container.appendChild(info);
}

function renderWalletPagination(pagination) {
    const container = document.getElementById('wallet-pagination');
    container.replaceChildren();
    walletTotalPages = Number(pagination.totalPages) || 1;
    walletPage = Number(pagination.page) || 1;
    if (walletTotalPages <= 1) return;
    const addButton = (label, page, disabled = false) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = label;
        button.disabled = disabled;
        button.addEventListener('click', () => {
            walletPage = page;
            saveAgentDashboardFilters();
            loadWallet();
        });
        container.appendChild(button);
    };
    addButton('Previous', Math.max(1, walletPage - 1), walletPage <= 1);
    const info = document.createElement('span');
    info.textContent = `Page ${walletPage} of ${walletTotalPages} · ${Number(pagination.total || 0)} requests`;
    container.appendChild(info);
    addButton('Next', Math.min(walletTotalPages, walletPage + 1), walletPage >= walletTotalPages);
}

function financeDateRange(prefix = 'finance') {
    const period = document.getElementById(`${prefix}-period`).value;
    if (period === 'all') return {};
    const formatDateTime = date => {
        const utcDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString();
        return `${utcDate.slice(0, 10)} ${utcDate.slice(11, 19)}`;
    };
    if (period === 'custom') {
        const from = document.getElementById(`${prefix}-from`).value;
        const to = document.getElementById(`${prefix}-to`).value;
        if (!from || !to) throw new Error('Choose both dates for the calendar period');
        if (to < from) throw new Error('The end date must be on or after the start date');
        const start = new Date(`${from}T00:00:00`);
        const end = new Date(`${to}T00:00:00`);
        end.setDate(end.getDate() + 1);
        return { from: formatDateTime(start), to: formatDateTime(end) };
    }
    const today = new Date();
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    if (period === 'week') start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    const end = period === 'week'
        ? new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7)
        : new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1);
    return { from: formatDateTime(start), to: formatDateTime(end) };
}

function updateFinanceDateControls() {
    const custom = document.getElementById('finance-period').value === 'custom';
    document.querySelectorAll('.finance-custom-date').forEach(field => { field.hidden = !custom; });
}

function updateWalletDateControls() {
    const custom = document.getElementById('wallet-period').value === 'custom';
    document.querySelectorAll('.wallet-custom-date').forEach(field => { field.hidden = !custom; });
}

function updateAgentTicketReportDateControls() {
    const custom = document.getElementById('agent-report-period').value === 'custom';
    document.querySelectorAll('.agent-ticket-custom-date').forEach(field => { field.hidden = !custom; });
}

function updateAgentGrandReportDateControls() {
    const custom = document.getElementById('agent-grand-report-period').value === 'custom';
    document.querySelectorAll('.agent-grand-report-custom-date').forEach(field => { field.hidden = !custom; });
}

function agentTicketReportParams(page) {
    const range = financeDateRange('agent-report');
    const params = new URLSearchParams({ page: String(page) });
    if (range.from) params.set('from', range.from);
    if (range.to) params.set('to', range.to);
    const cashierFilter = document.getElementById('agent-report-cashier');
    let cashierId = cashierFilter.value;
    if (!cashierId) {
        try {
            const savedFilters = JSON.parse(sessionStorage.getItem(agentDashboardFiltersKey) || '{}');
            if (typeof savedFilters.agentReportCashier === 'string') cashierId = savedFilters.agentReportCashier;
        } catch (error) {
            console.warn('Could not restore saved ticket report cashier filter:', error);
        }
    }
    const game = document.getElementById('agent-report-game').value;
    const search = document.getElementById('agent-report-search').value.trim();
    if (cashierId) params.set('cashierId', cashierId);
    if (game) params.set('game', game);
    if (search) params.set('search', search);
    if (agentTicketClaimFilter === 'unclaimed') params.set('claimStatus', agentTicketClaimFilter);
    return { params, cashierId };
}

async function fetchAgentTicketReportPage(page, filterSnapshot) {
    const params = filterSnapshot
        ? new URLSearchParams(filterSnapshot)
        : agentTicketReportParams(page).params;
    params.set('page', String(page));
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    try {
        const response = await fetch(`/api/agent-portal/ticket-reports?${params}`, {
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { Accept: 'application/json' },
            signal: controller.signal
        });
        const result = await response.json();
        if (!response.ok || !result.success || !Array.isArray(result.tickets) ||
            !Array.isArray(result.cashierOptions)) {
            if (response.status === 401) window.location.replace('/agent/login.html');
            throw new Error(result.message || `Request failed (${response.status})`);
        }
        return result;
    } catch (error) {
        if (controller.signal.aborted) {
            throw new Error('Ticket report request timed out. Please try again.');
        }
        throw error;
    } finally {
        clearTimeout(timeout);
    }
}

async function loadAgentTicketReports(page = agentTicketReportPage) {
    const status = document.getElementById('agent-ticket-report-status');
    const body = document.getElementById('agent-ticket-report-rows');
    if (status) status.textContent = 'Loading cashier reports…';
    try {
        const { cashierId } = agentTicketReportParams(page);
        const result = await fetchAgentTicketReportPage(page);
        const cashierFilter = document.getElementById('agent-report-cashier');
        cashierFilter.replaceChildren(new Option('All cashiers', ''));
        result.cashierOptions.forEach(cashier => {
            cashierFilter.add(new Option(`${cashier.full_name} · @${cashier.username}`, String(cashier.id)));
        });
        cashierFilter.value = result.cashierOptions.some(cashier => String(cashier.id) === cashierId)
            ? cashierId
            : '';

        body.replaceChildren();
        if (!result.tickets.length) {
            const row = body.insertRow();
            const cell = row.insertCell();
            cell.colSpan = 14;
            cell.textContent = agentTicketClaimFilter === 'unclaimed'
                ? 'No unclaimed or unredeemed winning tickets match these filters.'
                : 'No tickets match these filters.';
        } else {
            const gameNames = {
                sportsbook: 'Sportsbook',
                'red-keno': 'Red Keno',
                'spin-win-vr': 'Spin Win',
                bingo: 'Bingo',
                'virtual-football': 'Virtual Football',
                'dog-racing': 'Dog Racing',
                'horse-racing': 'Horse Racing',
                'car-racing': 'Car Racing'
            };
            result.tickets.forEach(ticket => {
                const row = body.insertRow();
                [
                    gameNames[ticket.game] || ticket.game,
                    ticket.ticketCode || '—',
                    ticket.cardNumber ? `#${ticket.cardNumber}` : '—',
                    ticket.ticketId,
                    ticket.round || '—',
                    ticket.customer || '—',
                    ticket.cashier || '—',
                    formatMoney(ticket.stake),
                    formatMoney(ticket.payout),
                    formatMoney(ticket.winAmount),
                    ticket.claimStatus === 'unclaimed' ? 'Unclaimed — redeem' : ticket.claimStatus || '—',
                    ticket.expired ? 'Expired — redemption blocked' : ticket.status || '—',
                    ticket.createdAt || '—',
                    ticket.expired ? `Expired ${ticket.redemptionDeadline}` : ticket.redemptionDeadline || '—'
                ].forEach(value => { row.insertCell().textContent = String(value); });
            });
        }

        document.getElementById('agent-report-ticket-count').textContent =
            Number(result.summary.ticketCount || 0).toLocaleString();
        document.getElementById('agent-report-stake').textContent = formatMoney(result.summary.stake);
        document.getElementById('agent-report-payout').textContent = formatMoney(result.summary.payout);
        document.getElementById('agent-report-net').textContent = formatMoney(result.summary.net);
        document.getElementById('agent-report-package-balance').textContent =
            formatMoney(result.currentBalances.packageBalance);
        document.getElementById('agent-report-grand-package-balance').textContent =
            formatMoney(result.currentBalances.grandPackageBalance);
        document.getElementById('agent-report-cash-balance').textContent =
            formatMoney(result.currentBalances.cashBalance);
        agentTicketReportPage = result.pagination.page;
        agentTicketReportTotalPages = Math.max(1, result.pagination.totalPages);
        const pagination = document.getElementById('agent-ticket-report-pagination');
        pagination.replaceChildren();
        const addButton = (label, targetPage, disabled) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = label;
            button.disabled = disabled;
            button.addEventListener('click', () => loadAgentTicketReports(targetPage));
            pagination.appendChild(button);
        };
        addButton('Previous', Math.max(1, agentTicketReportPage - 1), agentTicketReportPage <= 1);
        const info = document.createElement('span');
        info.textContent = `Page ${agentTicketReportPage} of ${agentTicketReportTotalPages} · ${Number(result.pagination.total || 0)} tickets`;
        pagination.appendChild(info);
        addButton('Next', Math.min(agentTicketReportTotalPages, agentTicketReportPage + 1),
            agentTicketReportPage >= agentTicketReportTotalPages);
        const reportKind = agentTicketClaimFilter === 'unclaimed'
            ? 'unclaimed or unredeemed winning ticket(s)'
            : 'ticket(s)';
        if (status) status.textContent = `${result.pagination.total} ${reportKind} match these filters.`;
        saveAgentDashboardFilters();
    } catch (error) {
        console.error('Could not load agent cashier reports:', error);
        const message = error && error.message ? error.message : 'Please try again.';
        const displayMessage = `Could not load ticket reports: ${message}`;
        if (body) {
            body.replaceChildren();
            const row = body.insertRow();
            const cell = row.insertCell();
            cell.colSpan = 14;
            cell.textContent = displayMessage;
        }
        [
            'agent-report-ticket-count',
            'agent-report-stake',
            'agent-report-payout',
            'agent-report-net',
            'agent-report-package-balance',
            'agent-report-grand-package-balance',
            'agent-report-cash-balance'
        ].forEach(id => {
            const element = document.getElementById(id);
            if (element) element.textContent = '—';
        });
        const pagination = document.getElementById('agent-ticket-report-pagination');
        if (pagination) pagination.replaceChildren();
        if (status) status.textContent = displayMessage;
    }
}

function agentReportCsvCell(value) {
    let text = String(value == null ? '' : value);
    if (/^[\s]*[=+\-@]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
}

async function loadAllAgentTicketReports() {
    const filterSnapshot = agentTicketReportParams(1).params;
    const first = await fetchAgentTicketReportPage(1, filterSnapshot);
    const tickets = [...first.tickets];
    for (let page = 2; page <= first.pagination.totalPages; page += 1) {
        tickets.push(...(await fetchAgentTicketReportPage(page, filterSnapshot)).tickets);
    }
    return { first, tickets };
}

async function loadAllAgentGrandReportTickets() {
    const range = financeDateRange('agent-grand-report');
    const period = document.getElementById('agent-grand-report-period');
    let periodLabel = period.selectedOptions[0]?.text || period.value;
    if (period.value === 'custom') {
        periodLabel = `${document.getElementById('agent-grand-report-from').value} to ${document.getElementById('agent-grand-report-to').value} (inclusive)`;
    } else if (range.from && range.to) {
        const lastDay = new Date(`${range.to.slice(0, 10)}T00:00:00`);
        lastDay.setDate(lastDay.getDate() - 1);
        const endDate = `${lastDay.getFullYear()}-${String(lastDay.getMonth() + 1).padStart(2, '0')}-${String(lastDay.getDate()).padStart(2, '0')}`;
        periodLabel = `${range.from.slice(0, 10)} to ${endDate} (inclusive)`;
    }
    const filterSnapshot = new URLSearchParams({ page: '1' });
    if (range.from) filterSnapshot.set('from', range.from);
    if (range.to) filterSnapshot.set('to', range.to);
    const cashierFilter = document.getElementById('agent-grand-report-cashier');
    const selectedCashierId = cashierFilter.value;
    if (selectedCashierId) filterSnapshot.set('cashierId', selectedCashierId);
    const first = await fetchAgentTicketReportPage(1, filterSnapshot);
    const tickets = [...first.tickets];
    for (let page = 2; page <= first.pagination.totalPages; page += 1) {
        tickets.push(...(await fetchAgentTicketReportPage(page, filterSnapshot)).tickets);
    }
    const options = first.cashierOptions || [];
    const validSelection = options.some(cashier => String(cashier.id) === selectedCashierId);
    cashierFilter.replaceChildren(new Option('All cashiers', ''));
    options.forEach(cashier => {
        cashierFilter.add(new Option(`${cashier.full_name} · @${cashier.username}`, String(cashier.id)));
    });
    cashierFilter.value = validSelection ? selectedCashierId : '';
    const reportCashiers = validSelection
        ? options.filter(cashier => String(cashier.id) === selectedCashierId)
        : options;
    const byCashier = new Map();
    reportCashiers.forEach(cashier => {
        byCashier.set(String(cashier.id), {
            cashierId: String(cashier.id),
            cashier: cashier.full_name || cashier.username || 'Cashier',
            count: 0,
            stake: 0,
            payout: 0,
            packageBalance: 0,
            grandPackageBalance: 0,
            packageMode: cashier.package_mode || 'per_game',
            cashBalance: 0
        });
    });
    tickets.forEach(ticket => {
        const cashier = options.find(item => item.full_name === ticket.cashier);
        const cashierId = cashier ? String(cashier.id) : `unknown:${ticket.cashier || ''}`;
        const totals = byCashier.get(cashierId) || {
            cashierId,
            cashier: ticket.cashier || 'Unknown cashier',
            count: 0,
            stake: 0,
            payout: 0,
            packageBalance: 0,
            grandPackageBalance: 0,
            packageMode: 'per_game',
            cashBalance: 0
        };
        totals.count += 1;
        totals.stake += Number(ticket.stake) || 0;
        totals.payout += Number(ticket.payout) || 0;
        byCashier.set(cashierId, totals);
    });
    let balances;
    if (selectedCashierId && validSelection) {
        balances = new Map([[selectedCashierId, first.currentBalances || {}]]);
    } else {
        const balanceResults = await Promise.all(reportCashiers.map(async cashier => {
            const params = new URLSearchParams({ page: '1', cashierId: String(cashier.id) });
            if (range.from) params.set('from', range.from);
            if (range.to) params.set('to', range.to);
            const result = await fetchAgentTicketReportPage(1, params);
            return [String(cashier.id), result.currentBalances || {}];
        }));
        balances = new Map(balanceResults);
    }
    [...byCashier.values()].forEach(row => {
        const current = balances.get(row.cashierId) || {};
        row.packageBalance = Number(current.packageBalance) || 0;
        row.grandPackageBalance = Number(current.grandPackageBalance) || 0;
        row.packageMode = options.find(cashier => String(cashier.id) === row.cashierId)?.package_mode || 'per_game';
        row.cashBalance = Number(current.cashBalance) || 0;
    });
    const cashierRows = [...byCashier.values()].sort((a, b) => a.cashier.localeCompare(b.cashier));
    const summary = cashierRows.reduce((totals, row) => {
        totals.count += row.count;
        totals.stake += row.stake;
        totals.payout += row.payout;
        totals.packageBalance += row.packageBalance;
        totals.grandPackageBalance += row.grandPackageBalance;
        totals.cashBalance += row.cashBalance;
        return totals;
    }, { count: 0, stake: 0, payout: 0, packageBalance: 0, grandPackageBalance: 0, cashBalance: 0 });
    return { range, periodLabel, agentName: currentAgentName, cashierRows, summary };
}

function renderAgentGrandReport(report) {
    const { cashierRows, summary } = report;
    document.getElementById('agent-grand-report-agent-name').textContent = `Agent: ${report.agentName || '—'}`;
    document.getElementById('agent-grand-report-count').textContent = summary.count.toLocaleString();
    document.getElementById('agent-grand-report-stake').textContent = formatMoney(summary.stake);
    document.getElementById('agent-grand-report-payout').textContent = formatMoney(summary.payout);
    document.getElementById('agent-grand-report-net').textContent = formatMoney(summary.stake - summary.payout);
    document.getElementById('agent-grand-report-package-balance').textContent = formatMoney(summary.packageBalance);
    document.getElementById('agent-grand-report-grand-package-balance').textContent = formatMoney(summary.grandPackageBalance);
    document.getElementById('agent-grand-report-cash-balance').textContent = formatMoney(summary.cashBalance);
    const body = document.getElementById('agent-grand-report-rows');
    body.replaceChildren();
    if (!cashierRows.length) {
        const cell = body.insertRow().insertCell();
        cell.colSpan = 11;
        cell.textContent = 'No cashier accounts are available for this report.';
    } else {
        cashierRows.forEach(cashier => {
            const row = body.insertRow();
            [cashier.cashier, report.periodLabel, cashier.count.toLocaleString(), formatMoney(cashier.stake),
                formatMoney(cashier.payout), formatMoney(cashier.stake - cashier.payout), formatMoney(cashier.packageBalance),
                formatMoney(cashier.grandPackageBalance),
                cashier.packageMode === 'shared' ? 'Shared across all games' : 'Separate game packages',
                formatMoney(cashier.cashBalance)].forEach(value => { row.insertCell().textContent = value; });
            const printCell = row.insertCell();
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'logout-button';
            button.textContent = 'Print row';
            button.addEventListener('click', () => printAgentGrandReportRow(cashier));
            printCell.appendChild(button);
        });
    }
    const footer = document.getElementById('agent-grand-report-totals');
    footer.replaceChildren();
    const totalRow = footer.insertRow();
    ['Grand total', report.periodLabel, summary.count.toLocaleString(), formatMoney(summary.stake), formatMoney(summary.payout),
        formatMoney(summary.stake - summary.payout), formatMoney(summary.packageBalance),
        formatMoney(summary.grandPackageBalance), 'Mixed', formatMoney(summary.cashBalance), '']
        .forEach(value => { totalRow.insertCell().textContent = value; });
}

async function refreshAgentGrandReport() {
    const status = document.getElementById('agent-grand-report-status');
    status.textContent = 'Loading grand sales report…';
    try {
        const report = await loadAllAgentGrandReportTickets();
        renderAgentGrandReport(report);
        status.textContent = `${report.cashierRows.length} cashier(s) summarized; ${report.summary.count.toLocaleString()} tickets included for the selected period.`;
        return report;
    } catch (error) {
        console.error('Could not load agent grand report:', error);
        status.textContent = `Could not load grand report: ${error.message}`;
        throw error;
    }
}

function agentGrandReportPeriodLabel(report) {
    if (report.periodLabel) return report.periodLabel;
    const period = document.getElementById('agent-grand-report-period');
    return period.value === 'custom'
        ? `${document.getElementById('agent-grand-report-from').value || '—'} to ${document.getElementById('agent-grand-report-to').value || '—'} (inclusive)`
        : period.selectedOptions[0]?.text || period.value;
}

function agentGrandReportTotals(rows) {
    return rows.reduce((totals, row) => {
        totals.count += row.count;
        totals.stake += row.stake;
        totals.payout += row.payout;
        totals.packageBalance += row.packageBalance;
        totals.grandPackageBalance += row.grandPackageBalance;
        totals.cashBalance += row.cashBalance;
        return totals;
    }, { count: 0, stake: 0, payout: 0, packageBalance: 0, grandPackageBalance: 0, cashBalance: 0 });
}

async function exportAgentGrandReport() {
    const button = document.getElementById('export-agent-grand-report');
    const status = document.getElementById('agent-grand-report-status');
    button.disabled = true;
    try {
        const report = await refreshAgentGrandReport();
        const rows = [
            ['Agent Grand Sales Report'],
            ['Agent', report.agentName || '—'],
            ['Period', agentGrandReportPeriodLabel(report)],
            ['Total tickets', report.summary.count],
            ['Total stakes / sales ETB', report.summary.stake.toFixed(2)],
            ['Total payouts ETB', report.summary.payout.toFixed(2)],
            ['Net sales ETB', (report.summary.stake - report.summary.payout).toFixed(2)],
            ['Current package balance ETB', report.summary.packageBalance.toFixed(2)],
            ['Grand package balance ETB', report.summary.grandPackageBalance.toFixed(2)],
            ['Current cash balance ETB', report.summary.cashBalance.toFixed(2)],
            [],
            ['Cashier', 'Report period', 'Tickets sold', 'Total stakes / sales ETB', 'Total payouts ETB', 'Net sales ETB',
                'Current package balance ETB', 'Grand package balance ETB', 'Package mode', 'Current cash balance ETB'],
            ...report.cashierRows.map(cashier => [
                cashier.cashier, report.periodLabel, cashier.count, cashier.stake.toFixed(2), cashier.payout.toFixed(2),
                (cashier.stake - cashier.payout).toFixed(2), cashier.packageBalance.toFixed(2),
                cashier.grandPackageBalance.toFixed(2),
                cashier.packageMode === 'shared' ? 'Shared across all games' : 'Separate game packages',
                cashier.cashBalance.toFixed(2)
            ]),
            ['Grand total', report.periodLabel, report.summary.count, report.summary.stake.toFixed(2), report.summary.payout.toFixed(2),
                (report.summary.stake - report.summary.payout).toFixed(2), report.summary.packageBalance.toFixed(2),
                report.summary.grandPackageBalance.toFixed(2), 'Mixed',
                report.summary.cashBalance.toFixed(2)]
        ];
        const blob = new Blob(['\uFEFF' + rows.map(row => row.map(agentReportCsvCell).join(',')).join('\r\n')], {
            type: 'text/csv;charset=utf-8'
        });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `agent-grand-sales-${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(link);
        link.click();
        window.setTimeout(() => {
            link.remove();
            URL.revokeObjectURL(url);
        }, 1000);
        status.textContent = `Exported grand sales report for ${report.summary.count.toLocaleString()} tickets.`;
    } catch (error) {
        status.textContent = `Could not export grand report: ${error.message}`;
    } finally {
        button.disabled = false;
    }
}

function writeAgentGrandReportPrint(printWindow, report, rows) {
    const brand = document.querySelector('[data-site-brand-name]')?.textContent || 'Games report';
    const clean = value => String(value == null ? '' : value).replace(/[&<>"']/g, character => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[character]);
    const totals = agentGrandReportTotals(rows);
    const cashierRows = rows.map(cashier => `
        <tr class="section"><th colspan="2">${clean(cashier.cashier)}</th></tr>
        <tr><th>Report period</th><td>${clean(agentGrandReportPeriodLabel(report))}</td></tr>
        <tr><th>Tickets sold</th><td>${cashier.count.toLocaleString()}</td></tr>
        <tr><th>Total stakes / sales</th><td>${clean(formatMoney(cashier.stake))}</td></tr>
        <tr><th>Total payouts</th><td>${clean(formatMoney(cashier.payout))}</td></tr>
        <tr><th>Net sales</th><td>${clean(formatMoney(cashier.stake - cashier.payout))}</td></tr>
        <tr><th>Current package balance</th><td>${clean(formatMoney(cashier.packageBalance))}</td></tr>
        <tr><th>Grand package balance</th><td>${clean(formatMoney(cashier.grandPackageBalance))}</td></tr>
        <tr><th>Package mode</th><td>${clean(cashier.packageMode === 'shared' ? 'Shared across all games' : 'Separate game packages')}</td></tr>
        <tr><th>Current cash balance</th><td>${clean(formatMoney(cashier.cashBalance))}</td></tr>
    `).join('');
    const preview = `<!doctype html><html><head><meta charset="utf-8"><title>${clean(brand)} grand sales report</title>
        <style>
            *{box-sizing:border-box}
            html,body{width:76mm;max-width:76mm;margin:0 auto;padding:0;background:#fff;color:#111;font:8pt/1.35 Arial,Helvetica,sans-serif}
            body{padding:2mm}table{width:100%;border-collapse:collapse;table-layout:fixed}
            th,td{padding:1.5mm;border-bottom:1px solid #bbb;text-align:left;overflow-wrap:anywhere;vertical-align:top}
            th{width:48%;font-weight:600}td{text-align:right}
            .title th{font-size:10pt;border-bottom:1px solid #222}
            .section th{padding-top:2mm;border-top:1px dashed #555;font-size:8pt}
            @page{size:80mm auto;margin:2mm}
            @media print{html,body{width:76mm;max-width:76mm;margin:0;padding:0}}
        </style></head><body><table>
            <tbody>
                <tr class="title"><th colspan="2">${clean(brand)} · Agent Grand Sales Report</th></tr>
                <tr><th>Agent</th><td>${clean(report.agentName || '—')}</td></tr>
                <tr><th>Report period</th><td>${clean(agentGrandReportPeriodLabel(report))}</td></tr>
                <tr class="section"><th colspan="2">Grand total</th></tr>
                <tr><th>Total tickets</th><td>${totals.count.toLocaleString()}</td></tr>
                <tr><th>Total stakes / sales</th><td>${clean(formatMoney(totals.stake))}</td></tr>
                <tr><th>Total payouts</th><td>${clean(formatMoney(totals.payout))}</td></tr>
                <tr><th>Net sales</th><td>${clean(formatMoney(totals.stake - totals.payout))}</td></tr>
                <tr><th>Current package balance</th><td>${clean(formatMoney(totals.packageBalance))}</td></tr>
                <tr><th>Grand package balance</th><td>${clean(formatMoney(totals.grandPackageBalance))}</td></tr>
                <tr><th>Current cash balance</th><td>${clean(formatMoney(totals.cashBalance))}</td></tr>
                ${cashierRows || '<tr><th colspan="2">No cashier accounts are available for this report.</th></tr>'}
            </tbody>
        </table></body></html>`;
    printWindow.onload = () => {
        printWindow.focus();
        printWindow.print();
    };
    printWindow.document.open();
    printWindow.document.write(preview);
    printWindow.document.close();
}

async function printAgentGrandReportRow(cashier) {
    const status = document.getElementById('agent-grand-report-status');
    const printWindow = window.open('about:blank', '_blank', 'popup=yes,width=420,height=720');
    if (!printWindow) {
        status.textContent = 'Allow pop-ups to print this cashier row.';
        return;
    }
    status.textContent = 'Loading this cashier report from the database…';
    try {
        const report = await refreshAgentGrandReport();
        const matchingCashier = report.cashierRows.find(row =>
            String(row.cashierId) === String(cashier.cashierId)
        );
        if (!matchingCashier) {
            printWindow.close();
            status.textContent = 'This cashier is not included in the current report filters. Refresh the report and try again.';
            return;
        }
        writeAgentGrandReportPrint(printWindow, report, [matchingCashier]);
        status.textContent = `Prepared ${matchingCashier.cashier}'s report using the current filters.`;
    } catch (error) {
        printWindow.close();
        status.textContent = `Could not print cashier report: ${error.message}`;
    }
}

async function printAgentGrandReport() {
    const status = document.getElementById('agent-grand-report-status');
    const printWindow = window.open('about:blank', '_blank', 'popup=yes,width=420,height=720');
    if (!printWindow) {
        status.textContent = 'Allow pop-ups to print the grand report.';
        return;
    }
    try {
        const report = await refreshAgentGrandReport();
        writeAgentGrandReportPrint(printWindow, report, report.cashierRows);
        status.textContent = 'Grand sales report is ready to print.';
    } catch (error) {
        printWindow.close();
        status.textContent = `Could not print grand report: ${error.message}`;
    }
}

async function exportAgentTicketReports() {
    const status = document.getElementById('agent-ticket-report-status');
    const button = document.getElementById('export-agent-ticket-reports');
    button.disabled = true;
    status.textContent = 'Preparing filtered Excel-compatible report…';
    try {
        const { first, tickets } = await loadAllAgentTicketReports();
        const stake = tickets.reduce((sum, ticket) => sum + Number(ticket.stake || 0), 0);
        const payout = tickets.reduce((sum, ticket) =>
            sum + Number(agentTicketClaimFilter === 'unclaimed' ? ticket.winAmount || 0 : ticket.payout || 0), 0);
        const rows = [
            [agentTicketClaimFilter === 'unclaimed' ? 'Agent unclaimed ticket report' : 'Agent cashier ticket report'],
            ['Filtered ticket count', tickets.length],
            ['Total stake ETB', stake.toFixed(2)],
            [agentTicketClaimFilter === 'unclaimed' ? 'Unclaimed prize ETB' : 'Total payout ETB', payout.toFixed(2)],
            ['Net ETB', (stake - payout).toFixed(2)],
            ['Current package balance ETB', Number(first.currentBalances?.packageBalance || 0).toFixed(2)],
            ['Grand package balance ETB', Number(first.currentBalances?.grandPackageBalance || 0).toFixed(2)],
            [],
            ['Game', 'Ticket / booking', 'Cartela card', 'Ticket ID', 'Round', 'Customer', 'Cashier',
                'Stake ETB', 'Payout ETB', 'Win amount ETB', 'Claim status', 'Status', 'Date', 'Redeem by'],
            ...tickets.map(ticket => [
                ticket.game, ticket.ticketCode, ticket.cardNumber ? `#${ticket.cardNumber}` : '',
                ticket.ticketId, ticket.round, ticket.customer, ticket.cashier, ticket.stake,
                ticket.payout, ticket.winAmount, ticket.claimStatus,
                agentTicketClaimFilter === 'unclaimed' && ticket.expired ? 'Expired — redemption blocked' : ticket.status,
                ticket.createdAt,
                ticket.redemptionDeadline
            ])
        ];
        const blob = new Blob(['\uFEFF' + rows.map(row => row.map(agentReportCsvCell).join(',')).join('\r\n')], {
            type: 'text/csv;charset=utf-8'
        });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `agent-${agentTicketClaimFilter}-report-${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(link);
        link.click();
        window.setTimeout(() => {
            link.remove();
            URL.revokeObjectURL(url);
        }, 1000);
        status.textContent = `Exported ${tickets.length} filtered ticket(s); totals include every matching page.`;
        void first;
    } catch (error) {
        console.error('Could not export agent ticket report:', error);
        status.textContent = `Could not export report: ${error.message}`;
    } finally {
        button.disabled = false;
    }
}

async function printAgentTicketReports() {
    const status = document.getElementById('agent-ticket-report-status');
    const period = document.getElementById('agent-report-period');
    const periodLabel = period.value === 'custom'
        ? `${document.getElementById('agent-report-from').value || '—'} to ${document.getElementById('agent-report-to').value || '—'}`
        : period.selectedOptions[0]?.text || period.value;
    const cashier = document.getElementById('agent-report-cashier').selectedOptions[0]?.text || 'All cashiers';
    const game = document.getElementById('agent-report-game').selectedOptions[0]?.text || 'All games';
    const search = document.getElementById('agent-report-search').value.trim() || 'None';
    const isUnclaimed = agentTicketClaimFilter === 'unclaimed';
    const claim = isUnclaimed ? 'Unclaimed / unredeemed' : 'All tickets';
    const printWindow = window.open('', '_blank', 'popup=yes,width=1200,height=900');
    if (!printWindow) {
        status.textContent = 'Allow pop-ups to print this report.';
        return;
    }
    status.textContent = 'Preparing the filtered table for printing…';
    try {
        const { first, tickets } = await loadAllAgentTicketReports();
        const stake = tickets.reduce((sum, ticket) => sum + Number(ticket.stake || 0), 0);
        const totalPayout = tickets.reduce((sum, ticket) => sum + Number(ticket.payout || 0), 0);
        const totalWinAmount = tickets.reduce((sum, ticket) => sum + Number(ticket.winAmount || 0), 0);
        const payout = tickets.reduce((sum, ticket) =>
            sum + Number(isUnclaimed ? ticket.winAmount || 0 : ticket.payout || 0), 0);
        const balances = first.currentBalances || {};
        const brand = document.querySelector('[data-site-brand-name]')?.textContent || 'Games report';
        const poweredByName = document.documentElement.dataset.sitePoweredByName || '';
        const clean = value => String(value == null ? '' : value).replace(/[&<>"']/g, character => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        })[character]);
        const gameNames = {
            sportsbook: 'Sportsbook',
            'red-keno': 'Red Keno',
            'spin-win-vr': 'Spin Win',
            bingo: 'Bingo',
            'virtual-football': 'Virtual Football',
            'dog-racing': 'Dog Racing',
            'horse-racing': 'Horse Racing',
            'car-racing': 'Car Racing'
        };
        const tableRows = tickets.map(ticket => {
            const values = [
                gameNames[ticket.game] || ticket.game || '—',
                ticket.ticketCode || '—',
                ticket.cardNumber ? `#${ticket.cardNumber}` : '—',
                ticket.ticketId || '—',
                ticket.round || '—',
                ticket.customer || '—',
                ticket.cashier || '—',
                formatMoney(ticket.stake),
                formatMoney(ticket.payout),
                formatMoney(ticket.winAmount),
                ticket.claimStatus || '—',
                isUnclaimed && ticket.expired ? 'Expired — redemption blocked' : ticket.status || '—',
                ticket.createdAt || '—',
                ticket.redemptionDeadline || '—'
            ];
            return `<tr>${values.map(value => `<td>${clean(value)}</td>`).join('')}</tr>`;
        }).join('');
        const rowsHtml = tableRows || '<tr><td class="empty" colspan="14">No tickets match these filters.</td></tr>';
        const filtersHtml = [
            ['Period', periodLabel],
            ['Cashier', cashier],
            ['Game', game],
            ['Search', search],
            ['Claim filter', claim],
            ['Tickets', String(tickets.length)],
            ['Total stake', formatMoney(stake)],
            [isUnclaimed ? 'Unclaimed prize' : 'Total payout', formatMoney(payout)],
            ['Net', formatMoney(stake - payout)],
            ['Current package balance', formatMoney(balances.packageBalance)],
            ['Grand package balance', formatMoney(balances.grandPackageBalance)],
            ['Current cash balance', formatMoney(balances.cashBalance)]
        ].map(([label, value]) => `<div class="meta-row"><span>${clean(label)}</span><strong>${clean(value)}</strong></div>`).join('');
        const headers = ['Game', 'Ticket / booking', 'Cartela card', 'Ticket ID', 'Round', 'Customer', 'Cashier',
            'Stake', 'Payout', 'Win amount', 'Claim status', 'Status', 'Date', 'Redeem by'];
        const previewHtml = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${clean(brand)} agent report</title>
            <style>
                *{box-sizing:border-box}
                body{margin:0;padding:12px;background:#fff;color:#111;font:9pt/1.3 Arial,Helvetica,sans-serif}
                .print-page{width:100%;margin:0 auto}
                .toolbar{display:flex;gap:8px;margin:0 0 12px;padding:8px;background:#eee}
                .toolbar button{padding:6px 12px}
                .report-top{margin-bottom:8px;padding-bottom:8px;border-bottom:1px solid #222}
                h1{margin:0;font-size:16pt;line-height:1.2}
                .report-date{margin:4px 0 0;font-size:8pt}
                .report-meta{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px 12px;padding:8px 0;border-bottom:1px solid #777}
                .meta-row{display:flex;justify-content:space-between;gap:6px;font-size:8pt}
                .meta-row strong{text-align:right;overflow-wrap:anywhere}
                .ticket-table{width:100%;margin-top:12px;border-collapse:collapse;table-layout:fixed;font-size:7pt}
                th,td{border:1px solid #777;padding:4px;text-align:left;overflow-wrap:anywhere;vertical-align:top}
                th{background:#eee}
                tfoot{font-weight:bold;background:#f3f3f3}
                .empty{text-align:center;padding:12px}
                .powered-by{margin-top:12px;padding-top:8px;border-top:1px solid #777;font-size:7pt;text-align:center}
                @page{size:A4 landscape;margin:10mm}
                @media print{body{padding:0}.toolbar{display:none!important}thead{display:table-header-group}tr{break-inside:avoid;page-break-inside:avoid}}
            </style></head><body>
            <main class="print-page">
                <div class="toolbar"><button type="button" onclick="window.print()">Print report</button>
                <button type="button" onclick="window.close()">Close preview</button></div>
                <header class="report-top">
                    <h1>${clean(brand)} · ${isUnclaimed ? 'Unclaimed tickets' : 'Agent ticket report'}</h1>
                    <p class="report-date">${clean(new Date().toLocaleString())}</p>
                </header>
                <section class="report-meta">${filtersHtml}</section>
                <table class="ticket-table">
                    <thead><tr>${headers.map(header => `<th>${clean(header)}</th>`).join('')}</tr></thead>
                    <tbody>${rowsHtml}</tbody>
                    <tfoot><tr><td colspan="7">Totals (${tickets.length} tickets)</td><td>${clean(formatMoney(stake))}</td>
                        <td>${clean(formatMoney(totalPayout))}</td><td>${clean(formatMoney(totalWinAmount))}</td>
                        <td colspan="4">Net: ${clean(formatMoney(stake - payout))}</td></tr></tfoot>
                </table>
                ${poweredByName ? `<footer class="powered-by">Powered by ${clean(poweredByName)}</footer>` : ''}
            </main>
            </body></html>`;
        printWindow.document.open();
        printWindow.document.write(previewHtml);
        printWindow.document.close();
        printWindow.focus();
        status.textContent = `Prepared ${tickets.length} filtered ticket(s) for printing.`;
    } catch (error) {
        console.error('Could not print agent ticket report:', error);
        status.textContent = `Could not prepare print report: ${error.message}`;
        printWindow.close();
    }
}

function updateAgentControlDateControls() {
    const custom = document.getElementById('agent-control-period').value === 'custom';
    document.querySelectorAll('.agent-control-custom-date').forEach(field => { field.hidden = !custom; });
}

function agentSavedFilter(name) {
    try {
        const state = JSON.parse(sessionStorage.getItem(agentDashboardFiltersKey) || '{}');
        return typeof state[name] === 'string' ? state[name] : '';
    } catch (error) {
        console.warn('Could not restore saved Agent Control filters:', error);
        return '';
    }
}

function updateAgentControlPermissionSelection() {
    const cashierId = document.getElementById('agent-control-cashier').value;
    const cashier = agentControlCashierOptions.find(item => String(item.id) === cashierId);
    const checkbox = document.getElementById('agent-control-deposits-enabled');
    const unclaimedCheckbox = document.getElementById('agent-control-unclaimed-reports-enabled');
    const button = document.getElementById('save-agent-control-permission');
    const status = document.getElementById('agent-control-permission-status');
    checkbox.checked = Boolean(cashier && Number(cashier.customer_deposits_enabled) === 1);
    unclaimedCheckbox.checked = Boolean(cashier && Number(cashier.unclaimed_reports_enabled) === 1);
    button.disabled = !cashier;
    status.textContent = cashier
        ? `Customer deposits are ${checkbox.checked ? 'enabled' : 'disabled'}; unclaimed reports are ${
            unclaimedCheckbox.checked ? 'enabled' : 'disabled'
        } for ${cashier.full_name}.`
        : 'Select a cashier to manage cashier permissions.';
}

function updateAgentControlPackageSelection() {
    const cashierId = document.getElementById('agent-control-package-cashier').value;
    const cashier = agentControlCashierOptions.find(item => String(item.id) === cashierId);
    const status = document.getElementById('agent-control-package-status');
    if (!cashier) {
        status.textContent = 'Choose one cashier or all active cashiers.';
        return;
    }
    document.getElementById('agent-control-package-mode').value =
        cashier.package_mode === 'shared' ? 'grand' : 'normal';
    status.textContent = `${cashier.full_name} is currently in ${
        cashier.package_mode === 'shared' ? 'Grand' : 'Normal'
    } package mode.`;
}

function updateAgentControlWalletSelection() {
    const cashierId = document.getElementById('agent-control-wallet-cashier').value;
    const gameKey = document.getElementById('agent-control-wallet-game').value;
    const cashier = agentControlCashierOptions.find(item => String(item.id) === cashierId);
    const status = document.getElementById('agent-control-wallet-status');
    if (!cashier) {
        status.textContent = 'Choose one cashier or all active cashiers.';
        return;
    }
    let mode = cashier.wallet_mode || 'package';
    if (gameKey !== 'all' && Array.isArray(cashier.wallet_modes)) {
        mode = cashier.wallet_modes[gameKey] || mode;
    }
    document.getElementById('agent-control-wallet-mode').value = mode;
    status.textContent = `${cashier.full_name} is currently in ${
        mode === 'cash' ? 'Cash' : 'Package'
    } mode${gameKey === 'all' ? ' for all games' : ` for ${gameKey}`}.`;
}

function renderAgentControlActivity(entries) {
    const body = document.getElementById('agent-control-rows');
    body.replaceChildren();
    if (!entries.length) {
        const row = body.insertRow();
        const cell = row.insertCell();
        cell.colSpan = 8;
        cell.textContent = 'No cashier financial activity matches these filters.';
        return;
    }
    entries.forEach(entry => {
        const row = body.insertRow();
        [
            entry.created_at || '—',
            entry.cashier_name || '—',
            entry.game || '—',
            String(entry.entry_type || '').replace(/[_-]+/g, ' '),
            formatMoney(entry.amount),
            entry.balance_after == null ? '—' : formatMoney(entry.balance_after),
            entry.actor_name || '—',
            entry.description || '—'
        ].forEach(value => { row.insertCell().textContent = String(value); });
    });
}

function renderAgentControlPagination(pagination) {
    const container = document.getElementById('agent-control-pagination');
    container.replaceChildren();
    agentControlPage = Number(pagination.page) || 1;
    agentControlTotalPages = Math.max(1, Number(pagination.totalPages) || 1);
    const addButton = (label, targetPage, disabled) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = label;
        button.disabled = disabled;
        button.addEventListener('click', () => loadAgentControl(targetPage));
        container.appendChild(button);
    };
    addButton('Previous', Math.max(1, agentControlPage - 1), agentControlPage <= 1);
    const info = document.createElement('span');
    info.textContent = `Page ${agentControlPage} of ${agentControlTotalPages} · ${Number(pagination.total || 0)} activities`;
    container.appendChild(info);
    addButton('Next', Math.min(agentControlTotalPages, agentControlPage + 1),
        agentControlPage >= agentControlTotalPages);
}

async function loadAgentControl(page = agentControlPage) {
    if (!['master_agent', 'own_shop'].includes(currentAgentRole)) return;
    const status = document.getElementById('agent-control-status');
    status.textContent = 'Loading cashier activity…';
    try {
        const range = financeDateRange('agent-control');
        const params = new URLSearchParams({ page: String(page) });
        if (range.from) params.set('from', range.from);
        if (range.to) params.set('to', range.to);
        const activityCashier = document.getElementById('agent-control-cashier-filter');
        const permissionCashier = document.getElementById('agent-control-cashier');
        const savedActivityCashier = activityCashier.value || agentSavedFilter('agentControlCashierFilter');
        const savedPermissionCashier = permissionCashier.value || agentSavedFilter('agentControlCashier');
        if (savedActivityCashier) params.set('cashierId', savedActivityCashier);
        const response = await fetch(`/api/agent-portal/my-shop/cashier-activity?${params}`, {
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { Accept: 'application/json' }
        });
        const result = await response.json();
        if (!response.ok || !result.success || !Array.isArray(result.entries) ||
            !Array.isArray(result.cashierOptions)) {
            if (response.status === 401) window.location.replace('/agent/login.html');
            throw new Error(result.message || `Request failed (${response.status})`);
        }
        agentControlCashierOptions = result.cashierOptions;
        [permissionCashier, activityCashier].forEach((select, index) => {
            const selected = index === 0 ? savedPermissionCashier : savedActivityCashier;
            select.replaceChildren(new Option(index === 0 ? 'Select a cashier' : 'All cashiers', ''));
            result.cashierOptions.forEach(cashier => {
                select.add(new Option(`${cashier.full_name} · @${cashier.username}`, String(cashier.id)));
            });
            select.value = result.cashierOptions.some(cashier => String(cashier.id) === selected) ? selected : '';
        });
        ['agent-control-package-cashier', 'agent-control-wallet-cashier'].forEach(selectId => {
            const select = document.getElementById(selectId);
            select.replaceChildren(new Option(selectId.includes('package') ? 'All active cashiers' : 'All active cashiers', ''));
            result.cashierOptions.forEach(cashier => {
                select.add(new Option(`${cashier.full_name} · @${cashier.username}`, String(cashier.id)));
            });
        });
        updateAgentControlPermissionSelection();
        renderAgentControlActivity(result.entries);
        renderAgentControlPagination(result.pagination);
        status.textContent = `${result.pagination.total} financial activity record(s) match these filters.`;
        saveAgentDashboardFilters();
    } catch (error) {
        console.error('Could not load agent cashier activity:', error);
        status.textContent = `Could not load cashier activity: ${error.message}`;
        const body = document.getElementById('agent-control-rows');
        body.replaceChildren();
        const row = body.insertRow();
        const cell = row.insertCell();
        cell.colSpan = 8;
        cell.textContent = error.message;
    }
}

async function saveAgentControlPermission() {
    const cashierId = document.getElementById('agent-control-cashier').value;
    const button = document.getElementById('save-agent-control-permission');
    const status = document.getElementById('agent-control-permission-status');
    if (!cashierId) return;
    button.disabled = true;
    status.textContent = 'Saving cashier permissions…';
    try {
        const response = await fetch(`/api/agent-portal/my-shop/cashiers/${encodeURIComponent(cashierId)}/customer-deposits-permission`, {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({
                enabled: document.getElementById('agent-control-deposits-enabled').checked,
                unclaimedReportsEnabled: document.getElementById('agent-control-unclaimed-reports-enabled').checked
            })
        });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || `Request failed (${response.status})`);
        status.textContent = result.message;
        await loadAgentControl(agentControlPage);
    } catch (error) {
        console.error('Could not save cashier permissions:', error);
        status.textContent = `Could not save permission: ${error.message}`;
    } finally {
        button.disabled = !document.getElementById('agent-control-cashier').value;
    }
}

async function saveAgentControlPackageMode() {
    const button = document.getElementById('save-agent-control-package-mode');
    const status = document.getElementById('agent-control-package-status');
    button.disabled = true;
    status.textContent = 'Saving Grand / Normal package mode…';
    try {
        const response = await fetch('/api/agent-portal/my-shop/package-mode', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({
                cashierId: document.getElementById('agent-control-package-cashier').value,
                packageMode: document.getElementById('agent-control-package-mode').value
            })
        });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || `Request failed (${response.status})`);
        status.textContent = result.message;
        await loadMyShop();
        await loadAgentControl(agentControlPage);
    } catch (error) {
        console.error('Could not save package mode:', error);
        status.textContent = `Could not save package mode: ${error.message}`;
    } finally {
        button.disabled = false;
    }
}

async function saveAgentControlWalletMode() {
    const button = document.getElementById('save-agent-control-wallet-mode');
    const status = document.getElementById('agent-control-wallet-status');
    button.disabled = true;
    status.textContent = 'Saving Cash / Package mode…';
    try {
        const response = await fetch('/api/agent-portal/my-shop/wallet-mode', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({
                cashierId: document.getElementById('agent-control-wallet-cashier').value,
                gameKey: document.getElementById('agent-control-wallet-game').value,
                walletMode: document.getElementById('agent-control-wallet-mode').value
            })
        });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || `Request failed (${response.status})`);
        status.textContent = result.message;
        await loadAgentControl(agentControlPage);
    } catch (error) {
        console.error('Could not save wallet mode:', error);
        status.textContent = `Could not save wallet mode: ${error.message}`;
    } finally {
        button.disabled = false;
    }
}

function renderWalletRequests(requests, profitPayoutRequests = []) {
    const container = document.getElementById('wallet-requests');
    container.replaceChildren();
    if (!requests.length && !profitPayoutRequests.length) {
        appendText(container, 'p', 'No wallet requests submitted yet.', 'finance-empty');
        return;
    }
    requests.forEach(request => {
        const card = document.createElement('article');
        card.className = 'wallet-request-card';
        appendText(card, 'h4',
            `#${request.id} · ${request.type}${request.profit_withdrawal ? ' · Earned-profit withdrawal' : ''} · ${formatMoney(request.amount)}`);
        appendText(card, 'p', `Method: ${request.method} · Submitted: ${request.created_at || '—'}`);
        if (request.profit_withdrawal) {
            appendText(card, 'p', request.status === 'accepted'
                ? `${formatMoney(request.amount)} earned profit was paid out and deducted from your available profit.`
                : request.status === 'pending'
                    ? `${formatMoney(request.amount)} earned profit is reserved while this withdrawal awaits admin review.`
                    : `The ${formatMoney(request.amount)} profit withdrawal was not completed; the amount is available again.`,
            'agent-message');
        }
        if (request.type === 'deposit' && request.status === 'pending' && Number(request.profit_amount) > 0) {
            appendText(card, 'p',
                `Expected deposit profit: ${Number(request.profit_percent)}% · ${formatMoney(request.profit_amount)} · Total credit if approved: ${formatMoney(Number(request.amount) + Number(request.profit_amount))}`,
                'agent-message'
            );
        }
        if (request.transaction_id) appendText(card, 'p', `Transaction ID: ${request.transaction_id}`);
        if (request.bank_name) appendText(card, 'p', `Bank: ${request.bank_name}`);
        if (request.account_holder) appendText(card, 'p', `Account holder: ${request.account_holder}`);
        if (request.recipient_account) appendText(card, 'p', `Withdrawal account: ${request.recipient_account}`);
        if (request.type === 'deposit' && request.status === 'accepted' && Number(request.profit_amount) > 0) {
            appendText(card, 'p',
                `Deposit profit: ${Number(request.profit_percent)}% · ${formatMoney(request.profit_amount)} · Total credited: ${formatMoney(Number(request.amount) + Number(request.profit_amount))}`,
                'agent-message'
            );
        }
        if (request.has_receipt) {
            const receipt = document.createElement('button');
            receipt.type = 'button';
            receipt.className = 'view-receipt-button';
            receipt.textContent = 'View receipt image';
            receipt.addEventListener('click', () => openWalletReceiptPreview(request.id));
            card.appendChild(receipt);
        }
        if (request.agent_message) appendText(card, 'p', `Message to admin: ${request.agent_message}`);
        appendText(card, 'span', request.status, `request-status ${request.status}`);
        if (request.review_message) appendText(card, 'p', `Admin message: ${request.review_message}`);
        container.appendChild(card);
    });
    profitPayoutRequests.forEach(request => {
        const card = document.createElement('article');
        card.className = 'wallet-request-card';
        appendText(card, 'h4', `#${request.id} · Own Shop wallet withdrawal · ${formatMoney(request.amount)}`);
        appendText(card, 'p',
            `Own Shop reviewer: ${request.own_shop_full_name || request.own_shop_username || 'Own Shop'} · ${request.own_shop_username ? `@${request.own_shop_username} · ` : ''}Submitted: ${request.created_at || '—'}`);
        appendText(card, 'p', request.status === 'accepted'
            ? `Transfer receipt: ${formatMoney(request.amount)} ETB deducted from your wallet and credited to the Own Shop. Master Agent balance: ${formatMoney(request.balance_after)} ETB; Own Shop balance: ${formatMoney(request.own_shop_balance_after)} ETB.`
            : request.status === 'pending'
                ? `${formatMoney(request.amount)} is reserved from your available wallet balance while the Own Shop reviews the withdrawal.`
                : `The request was rejected; ${formatMoney(request.amount)} is available again.`,
        'agent-message');
        appendText(card, 'p',
            `Withdrawal method: ${request.method}`);
        appendText(card, 'span', request.status, `request-status ${request.status}`);
        if (request.review_message) appendText(card, 'p', `Own Shop review: ${request.review_message}`);
        container.appendChild(card);
    });
}

function renderOwnShopProfitPayoutRequests(requests) {
    const container = document.getElementById('ownShopProfitPayoutRequests');
    container.replaceChildren();
    if (!requests.length) {
        appendText(container, 'p', 'No Master Agent payout requests have been sent to this Own Shop.', 'finance-empty');
        return;
    }
    requests.forEach(request => {
        const card = document.createElement('article');
        card.className = 'finance-request-card';
        appendText(card, 'h4',
            `Master Agent wallet withdrawal #${request.id} · ${formatMoney(request.amount)}`);
        appendText(card, 'p',
            `${request.agent_full_name || request.agent_username || 'Master Agent'}${request.agent_username ? ` · @${request.agent_username}` : ''}${request.agent_phone ? ` · ${request.agent_phone}` : ''}`);
        appendText(card, 'p',
            `Withdrawal method: ${request.method}`);
        appendText(card, 'p', `Submitted: ${request.created_at || '—'}`);
        appendText(card, 'p', request.status === 'accepted'
            ? `Transfer receipt: ${formatMoney(request.amount)} ETB credited to your Own Shop wallet and deducted from the Master Agent. Master Agent balance: ${formatMoney(request.balance_after)} ETB; Own Shop balance: ${formatMoney(request.own_shop_balance_after)} ETB.`
            : request.status === 'pending'
                ? `If approved, ${formatMoney(request.amount)} will be added to your Own Shop available wallet and deducted from the Master Agent’s wallet.`
                : 'The request was rejected; no amount was added to your Own Shop wallet.',
        'agent-message');
        appendText(card, 'span', request.status, `request-status ${request.status}`);
        if (request.review_message) appendText(card, 'p', request.review_message, 'agent-message');
        if (request.status === 'pending') {
            const actions = document.createElement('div');
            actions.className = 'finance-request-actions';
            const approve = document.createElement('button');
            approve.type = 'button';
            approve.className = 'accept-button';
            approve.textContent = 'Approve payout';
            approve.addEventListener('click', () => reviewOwnShopProfitPayoutRequest(request, 'accept', approve));
            const reject = document.createElement('button');
            reject.type = 'button';
            reject.className = 'reject-button';
            reject.textContent = 'Reject';
            reject.addEventListener('click', () => reviewOwnShopProfitPayoutRequest(request, 'reject', reject));
            actions.append(approve, reject);
            card.appendChild(actions);
        }
        container.appendChild(card);
    });
}

async function loadOwnShopProfitPayoutRequests() {
    const status = document.getElementById('ownShopProfitPayoutStatus');
    if (currentAgentRole !== 'own_shop') return;
    status.textContent = 'Loading Master Agent payout requests…';
    try {
        const response = await fetch('/api/agent-portal/profit-payout/requests', {
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { Accept: 'application/json' }
        });
        const result = await response.json();
        if (!response.ok || !result.success || !Array.isArray(result.requests)) {
            throw new Error(result.message || `Request failed (${response.status})`);
        }
        renderOwnShopProfitPayoutRequests(result.requests);
        const pending = result.requests.filter(request => request.status === 'pending').length;
        status.textContent = `${pending} pending · ${result.requests.length} recent wallet withdrawal request(s).`;
    } catch (error) {
        console.error('Could not load Own Shop profit payout requests:', error);
        status.textContent = `Could not load payout requests: ${error.message}`;
        document.getElementById('ownShopProfitPayoutRequests').replaceChildren();
    }
}

async function reviewOwnShopProfitPayoutRequest(request, decision, button) {
    const prompt = decision === 'accept'
        ? `Approve the ${formatMoney(request.amount)} wallet withdrawal? It will be deducted from the Master Agent’s available wallet balance and credited to your Own Shop wallet.`
        : `Reject this ${formatMoney(request.amount)} Master Agent wallet withdrawal? The reserved amount will be released.`;
    const confirmed = typeof window.confirmAction === 'function'
        ? await window.confirmAction(prompt, {
            kind: decision === 'accept' ? 'primary' : 'danger',
            confirmLabel: decision === 'accept' ? 'Approve payout' : 'Reject request'
        })
        : window.confirm(prompt);
    if (!confirmed) return;
    button.disabled = true;
    try {
        const response = await fetch(
            `/api/agent-portal/profit-payout/requests/${encodeURIComponent(request.id)}/review`,
            {
                method: 'POST',
                credentials: 'same-origin',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({ decision })
            }
        );
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || `Request failed (${response.status})`);
        document.getElementById('ownShopProfitPayoutStatus').textContent = result.message;
        await loadOwnShopProfitPayoutRequests();
        await loadWallet();
    } catch (error) {
        console.error('Could not review Own Shop profit payout request:', error);
        document.getElementById('ownShopProfitPayoutStatus').textContent =
            `Could not ${decision === 'accept' ? 'approve' : 'reject'} payout request: ${error.message}`;
    } finally {
        button.disabled = false;
    }
}

async function loadAgentProfitSummary() {
    const status = document.getElementById('agent-profit-withdrawal-status');
    status.textContent = 'Loading earned-profit analysis…';
    try {
        const response = await fetch('/api/agent-portal/wallet/profit-summary', {
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { Accept: 'application/json' }
        });
        const result = await response.json();
        if (!response.ok || !result.success || !result.summary) {
            throw new Error(result.message || `Profit analysis failed (${response.status})`);
        }
        currentAgentProfitSummary = result.summary;
        const summary = result.summary;
        document.getElementById('profit-withdrawal-account-role').textContent =
            `${summary.role === 'own_shop' ? 'Own Shop' : 'Master Agent'} account`;
        document.getElementById('agent-earned-withdrawal-profit').textContent = formatMoney(summary.customerWithdrawalProfit);
        document.getElementById('agent-earned-customer-deposit-profit').textContent =
            formatMoney(summary.totalCustomerDepositProfit);
        document.querySelector('#agent-earned-customer-deposit-profit + small').textContent =
            `Credited to the wallet on acceptance · Pool shortfalls are recorded in the shared fund pool`;
        document.getElementById('agent-pending-customer-deposit-profit').textContent =
            formatMoney(summary.pendingCustomerDepositProfit);
        document.getElementById('agent-earned-deposit-profit').textContent =
            formatMoney(summary.depositProfitEarned);
        document.getElementById('agent-earned-child-profit').textContent = formatMoney(summary.childUserProfit);
        document.getElementById('agent-earned-total-profit').textContent = formatMoney(summary.totalProfitEarned);
        document.getElementById('agent-profit-wallet-balance').textContent = formatMoney(summary.balance);
        document.getElementById('bulk-package-agent-balance').textContent = `${formatMoney(summary.balance)} ETB`;
        const overviewWallet = document.getElementById('agent-overview-wallet-balance');
        if (overviewWallet) {
            overviewWallet.textContent = `${formatMoney(summary.balance)} ETB`;
            document.getElementById('agent-overview-wallet-detail').textContent =
                `${summary.role === 'own_shop' ? 'Own Shop' : 'Master Agent'} wallet balance`;
        }
        const availableFundsLabel = document.getElementById('agent-available-funds-label');
        if (summary.role === 'master_agent') {
            availableFundsLabel.textContent = 'Available wallet balance to send to Own Shop';
            document.getElementById('agent-available-profit').textContent =
                formatMoney(summary.availableWalletBalance);
            document.getElementById('agent-profit-withdrawal-reserved').textContent =
                `Pending wallet withdrawals reserved: ${formatMoney(summary.pendingWalletWithdrawals)}`;
            status.textContent = Number(summary.availableWalletBalance) >= 10
                ? 'Your available wallet balance can be sent to an online or offline Own Shop for approval.'
                : 'At least 10 ETB of available wallet balance is required to send a withdrawal request.';
        } else {
            availableFundsLabel.textContent = 'Available profit to withdraw';
            document.getElementById('agent-available-profit').textContent = formatMoney(summary.availableProfit);
            document.getElementById('agent-profit-withdrawal-reserved').textContent =
                `Pending / completed profit withdrawals: ${formatMoney(summary.committedProfitWithdrawals)}`;
            status.textContent = Number(summary.availableProfit) >= 10
                ? 'Your available profit can be requested for payout through COREPAY.'
                : 'At least 10 ETB of available earned profit is required to request a payout.';
        }
    } catch (error) {
        console.error('Could not load agent earned-profit summary:', error);
        currentAgentProfitSummary = null;
        status.textContent = `Could not load earned-profit analysis: ${error.message}`;
    }
}

async function loadWallet() {
    const status = document.getElementById('wallet-status');
    status.textContent = 'Loading agent wallet…';
    try {
        const range = financeDateRange('wallet');
        const params = new URLSearchParams({ page: String(walletPage) });
        if (range.from) params.set('from', range.from);
        if (range.to) params.set('to', range.to);
        const search = document.getElementById('wallet-search').value.trim();
        const type = document.getElementById('wallet-type-filter').value;
        const requestStatus = document.getElementById('wallet-status-filter').value;
        if (search) params.set('search', search);
        if (type) params.set('type', type);
        if (requestStatus) params.set('status', requestStatus);
        const response = await fetch(`/api/agent-portal/wallet/requests?${params}`, {
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { Accept: 'application/json' }
        });
        const result = await response.json();
        if (!response.ok || !result.success || !Array.isArray(result.requests)) {
            throw new Error(result.message || `Wallet request failed (${response.status})`);
        }
        document.getElementById('wallet-balance').textContent = formatMoney(result.balance);
        document.getElementById('wallet-profit-rate-note').textContent =
            `Deposit profit rate: ${Number(result.profitSettings?.depositProfitPercent || 0)}%. This rate is fixed when you submit a deposit request.`;
        document.getElementById('agent-profit-wallet-balance').textContent = formatMoney(result.balance);
        document.getElementById('bulk-package-agent-balance').textContent = `${formatMoney(result.balance)} ETB`;
        const summary = result.summary || {};
        document.getElementById('wallet-deposit-total').textContent = formatMoney(summary.depositAmount);
        document.getElementById('wallet-deposit-count').textContent = `${Number(summary.depositCount || 0)} requests`;
        document.getElementById('wallet-withdraw-total').textContent = formatMoney(summary.withdrawAmount);
        document.getElementById('wallet-withdraw-count').textContent = `${Number(summary.withdrawCount || 0)} requests`;
        document.getElementById('wallet-deposit-profit').textContent = formatMoney(summary.depositProfit);
        document.getElementById('wallet-pending-total').textContent = formatMoney(summary.pendingAmount);
        document.getElementById('wallet-pending-count').textContent = `${Number(summary.pendingCount || 0)} requests`;
        await loadAgentProfitSummary();
        let profitPayoutRequests = [];
        if (currentAgentRole === 'master_agent') {
            try {
                const payoutResponse = await fetch('/api/agent-portal/profit-payout/requests', {
                    credentials: 'same-origin',
                    cache: 'no-store',
                    headers: { Accept: 'application/json' }
                });
                const payoutResult = await payoutResponse.json();
                if (!payoutResponse.ok || !payoutResult.success || !Array.isArray(payoutResult.requests)) {
                    throw new Error(payoutResult.message || `Request failed (${payoutResponse.status})`);
                }
                profitPayoutRequests = payoutResult.requests;
            } catch (error) {
                console.error('Could not load Master Agent profit payout history:', error);
                document.getElementById('wallet-profit-payout-status').textContent =
                    `Could not load payout history: ${error.message}`;
            }
        }
        renderWalletRequests(result.requests, profitPayoutRequests);
        const childProfitParams = new URLSearchParams();
        if (range.from) childProfitParams.set('from', range.from);
        if (range.to) childProfitParams.set('to', range.to);
        try {
            const childProfitResponse = await fetch(`/api/agent-portal/children/earnings?${childProfitParams}`, {
                credentials: 'same-origin',
                cache: 'no-store',
                headers: { Accept: 'application/json' }
            });
            const childProfitResult = await childProfitResponse.json();
            if (!childProfitResponse.ok || !childProfitResult.success) {
                throw new Error(childProfitResult.message || `Child earnings request failed (${childProfitResponse.status})`);
            }
            document.getElementById('wallet-child-profit').textContent = formatMoney(childProfitResult.summary.agentProfit);
            document.getElementById('wallet-child-profit-count').textContent =
                `${Number(childProfitResult.summary.betCount || 0)} settled bets · positive net only`;
        } catch (error) {
            console.error('Could not load child-player earnings for wallet:', error);
            document.getElementById('wallet-child-profit').textContent = 'Unavailable';
            document.getElementById('wallet-child-profit-count').textContent = `Earnings error: ${error.message}`;
        }
        walletPage = Number(result.pagination?.page) || walletPage;
        saveAgentDashboardFilters();
        const payoutHistoryNote = profitPayoutRequests.length
            ? ` ${profitPayoutRequests.length} recent Own Shop wallet withdrawal request(s) are also shown.`
            : '';
        status.textContent = `Showing ${result.requests.length} of ${Number(result.pagination?.total || 0)} wallet requests. Summary follows the selected filters.${payoutHistoryNote}`;
        renderWalletPagination(result.pagination || { page: 1, totalPages: 1, total: result.requests.length });
    } catch (error) {
        console.error('Could not load agent wallet:', error);
        status.textContent = `Could not load wallet: ${error.message}`;
        document.getElementById('wallet-balance').textContent = 'Unavailable';
        document.getElementById('wallet-requests').replaceChildren();
        document.getElementById('wallet-pagination').replaceChildren();
    }
}

async function loadWalletPayoutAccounts() {
    const select = document.getElementById('wallet-saved-account');
    const status = document.getElementById('wallet-account-status');
    const selectedId = select.value;
    status.textContent = 'Loading saved bank accounts…';
    try {
        const response = await fetch('/api/agent-portal/wallet/payout-accounts', {
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { Accept: 'application/json' }
        });
        const result = await response.json();
        if (!response.ok || !result.success || !Array.isArray(result.accounts)) {
            throw new Error(result.message || `Payout account request failed (${response.status})`);
        }
        walletPayoutAccounts = result.accounts;
        select.replaceChildren(new Option('Select a saved account', ''));
        walletPayoutAccounts.forEach(account => {
            const option = new Option(
                `${account.bank_name} · ${account.account_holder} · ${account.account_number}`,
                String(account.id)
            );
            select.add(option);
        });
        if (walletPayoutAccounts.some(account => String(account.id) === selectedId)) {
            select.value = selectedId;
        }
        status.textContent = walletPayoutAccounts.length
            ? ''
            : 'No saved accounts yet. Add a bank account to request a withdrawal.';
        select.dispatchEvent(new Event('change'));
        return true;
    } catch (error) {
        console.error('Could not load agent payout accounts:', error);
        status.textContent = `Could not load saved accounts: ${error.message}`;
        return false;
    }
}

async function loadProfitPayoutRecipients() {
    const select = document.getElementById('wallet-profit-payout-recipient');
    const status = document.getElementById('wallet-profit-payout-status');
    if (currentAgentRole !== 'master_agent') return;
    const selectedId = select.value;
    status.textContent = 'Loading Own Shop accounts…';
    try {
        const response = await fetch('/api/agent-portal/profit-payout/recipients', {
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { Accept: 'application/json' }
        });
        const result = await response.json();
        if (!response.ok || !result.success || !Array.isArray(result.recipients)) {
            throw new Error(result.message || `Recipient request failed (${response.status})`);
        }
        select.replaceChildren(new Option('Select an Own Shop', ''));
        result.recipients.forEach(recipient => {
            const details = [
                recipient.fullname || recipient.username,
                recipient.username ? `@${recipient.username}` : '',
                recipient.phone || ''
            ].filter(Boolean).join(' · ');
            const isOnline = recipient.is_online === true;
            const option = new Option(
                `${details} · ${isOnline ? 'Online' : 'Offline'}`,
                String(recipient.id)
            );
            select.add(option);
        });
        if (result.recipients.some(recipient => String(recipient.id) === selectedId)) {
            select.value = selectedId;
        }
        status.textContent = result.recipients.length
            ? 'Select an online or offline Own Shop, then confirm the withdrawal.'
            : 'No active Own Shop accounts are available.';
        select.disabled = result.recipients.length === 0;
    } catch (error) {
        console.error('Could not load Own Shop payout recipients:', error);
        select.replaceChildren(new Option('Select an Own Shop', ''));
        select.disabled = true;
        status.textContent = `Could not load Own Shops: ${error.message}`;
    }
}

async function loadChildAccounts() {
    const status = document.getElementById('child-account-list-status');
    const body = document.getElementById('child-account-list');
    if (!status || !body) return;
    status.textContent = 'Loading your child player accounts…';
    try {
        const response = await fetch('/api/agent-portal/children', {
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { Accept: 'application/json' }
        });
        const result = await response.json();
        if (!response.ok || !result.success || !Array.isArray(result.children)) {
            throw new Error(result.message || `Request failed (${response.status})`);
        }
        document.getElementById('child-account-count').textContent = String(result.summary.childCount);
        document.getElementById('child-earned-profit').textContent = formatMoney(result.summary.earnedProfit);
        document.getElementById('child-profit-rate').textContent = result.settings.enabled
            ? `Enabled · ${Number(result.settings.profitPercent).toFixed(2)}% of positive settled net profit`
            : 'Profit sharing is disabled by Root';
        body.replaceChildren();
        if (!result.children.length) {
            const row = body.insertRow();
            const cell = row.insertCell();
            cell.colSpan = 7;
            cell.textContent = 'No player accounts have been created under your account yet.';
        } else {
            result.children.forEach(child => {
                const row = body.insertRow();
                [
                    child.fullname || '—',
                    child.username || '—',
                    child.phone || '—',
                    formatMoney(child.balance),
                    formatMoney(child.earned_profit),
                    child.status || 'active',
                    child.created_at || '—'
                ].forEach(value => {
                    row.insertCell().textContent = String(value);
                });
            });
        }
        status.textContent = `${result.children.length} child player account(s). Earned profit totals include settled positive platform profit only.`;
    } catch (error) {
        console.error('Could not load child player accounts:', error);
        status.textContent = `Could not load child accounts: ${error.message}`;
        body.replaceChildren();
        const row = body.insertRow();
        const cell = row.insertCell();
        cell.colSpan = 7;
        cell.textContent = error.message;
    }
}

function updateMyShopDateControls() {
    const custom = document.getElementById('my-shop-period').value === 'custom';
    document.querySelectorAll('.my-shop-custom-date').forEach(field => { field.hidden = !custom; });
}

function updateOverviewDateControls() {
    const custom = document.getElementById('overview-period').value === 'custom';
    document.querySelectorAll('.overview-custom-date').forEach(field => { field.hidden = !custom; });
}

function openCashierPasswordModal(cashier) {
    selectedCashierForPasswordReset = cashier;
    document.getElementById('cashierPasswordForm').reset();
    document.getElementById('cashierPasswordName').textContent =
        `${cashier.full_name || cashier.username} · @${cashier.username}`;
    document.getElementById('cashierPasswordStatus').textContent = '';
    document.getElementById('cashierPasswordModal').hidden = false;
    document.getElementById('cashierNewPassword').focus();
}

function closeCashierPasswordModal() {
    document.getElementById('cashierPasswordModal').hidden = true;
    document.getElementById('cashierPasswordForm').reset();
    selectedCashierForPasswordReset = null;
}

async function loadMyShop() {
    if (!['master_agent', 'own_shop'].includes(currentAgentRole)) return;
    const status = document.getElementById('my-shop-status');
    const body = document.getElementById('my-shop-cashier-list');
    const cashierFilter = document.getElementById('my-shop-cashier-filter');
    status.textContent = 'Loading shop cashiers…';
    try {
        const range = financeDateRange('my-shop');
        const params = new URLSearchParams();
        if (range.from) params.set('from', range.from);
        if (range.to) params.set('to', range.to);
        let selectedCashier = cashierFilter.value;
        if (!selectedCashier) {
            try {
                const savedFilters = JSON.parse(sessionStorage.getItem(agentDashboardFiltersKey) || '{}');
                if (typeof savedFilters.myShopCashier === 'string') selectedCashier = savedFilters.myShopCashier;
            } catch (error) {
                console.warn('Could not restore saved My Shop cashier filter:', error);
            }
        }
        if (selectedCashier) params.set('cashierId', selectedCashier);
        const response = await fetch(`/api/agent-portal/my-shop/cashiers?${params}`, {
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { Accept: 'application/json' }
        });
        const result = await response.json();
        if (!response.ok || !result.success || !Array.isArray(result.cashiers) ||
            !Array.isArray(result.cashierOptions)) {
            throw new Error(result.message || `Request failed (${response.status})`);
        }

        cashierFilter.replaceChildren(new Option('All cashiers', ''));
        result.cashierOptions.forEach(cashier => {
            cashierFilter.add(new Option(`${cashier.full_name} · @${cashier.username}`, String(cashier.id)));
        });
        cashierFilter.value = result.cashierOptions.some(cashier => String(cashier.id) === selectedCashier)
            ? selectedCashier
            : '';
        const riskCashierSelect = document.getElementById('my-shop-risk-cashier');
        if (riskCashierSelect) {
            const selectedRiskCashier = riskCashierSelect.value;
            riskCashierSelect.replaceChildren(new Option('Select a cashier', ''));
            result.cashierOptions.forEach(cashier => {
                riskCashierSelect.add(new Option(`${cashier.full_name} · @${cashier.username}`, String(cashier.id)));
            });
            riskCashierSelect.value = result.cashierOptions.some(cashier => String(cashier.id) === selectedRiskCashier)
                ? selectedRiskCashier
                : '';
        }
        const bulkCashierSelect = document.getElementById('bulk-package-cashiers');
        if (bulkCashierSelect) {
            const selectedBulkCashier = bulkCashierSelect.value;
            bulkCashierSelect.replaceChildren();
            bulkCashierSelect.add(new Option('All active cashiers', ''));
            result.cashierOptions.filter(cashier => cashier.status === 'active').forEach(cashier => {
                const option = new Option(`${cashier.full_name} · @${cashier.username}`, String(cashier.id));
                bulkCashierSelect.add(option);
            });
            bulkCashierSelect.value = result.cashierOptions.some(cashier =>
                String(cashier.id) === selectedBulkCashier && cashier.status === 'active')
                ? selectedBulkCashier
                : '';
        }

        document.getElementById('my-shop-cashier-count').textContent = String(result.summary.cashierCount);
        document.getElementById('my-shop-active-count').textContent = String(result.summary.activeCount);
        document.getElementById('my-shop-total-float').textContent = formatMoney(result.summary.totalFloat);
        document.getElementById('my-shop-total-redkeno').textContent = formatMoney(result.summary.totalRedKenoBalance);
        document.getElementById('my-shop-sportsbook-tax').textContent = formatMoney(result.summary.sportsbookTax);
        document.getElementById('my-shop-taxable-stake').textContent = formatMoney(result.summary.sportsbookTaxableStake);
        document.getElementById('my-shop-stake-tax').textContent = formatMoney(result.summary.sportsbookStakeTax);
        document.getElementById('my-shop-taxable-win').textContent = formatMoney(result.summary.sportsbookTaxableWins);
        document.getElementById('my-shop-win-tax').textContent = formatMoney(result.summary.sportsbookWinTax);
        document.getElementById('my-shop-tax-rate').textContent = String(result.summary.taxRatePercent);
        document.getElementById('my-shop-win-tax-rate').textContent = String(result.summary.winTaxRatePercent);
        body.replaceChildren();
        if (!result.cashiers.length) {
            const row = body.insertRow();
            const cell = row.insertCell();
            cell.colSpan = 12;
            cell.textContent = 'No cashier accounts match these filters.';
        } else {
            result.cashiers.forEach(cashier => {
                const row = body.insertRow();
                [
                    cashier.full_name || '—',
                    cashier.username || '—',
                    cashier.phone || '—',
                    cashier.shop_name || '—',
                    cashier.location || '—',
                    formatMoney(cashier.float_balance),
                    formatMoney(cashier.red_keno_balance)
                ].forEach(value => { row.insertCell().textContent = String(value); });
                const gameBalancesCell = row.insertCell();
                gameBalancesCell.textContent = `${cashier.package_mode === 'shared' ? 'Grand package' : 'Per-game'} · ${formatMoney(cashier.package_balance)} ETB`;
                const individualBalancesCell = row.insertCell();
                const gameWallets = Array.isArray(cashier.gameWallets) ? cashier.gameWallets : [];
                if (!gameWallets.length) {
                    individualBalancesCell.textContent = 'No per-game package funds';
                } else {
                    individualBalancesCell.textContent = gameWallets.map(wallet =>
                        `${cashierGameLabels[wallet.gameKey] || wallet.gameKey}: ${formatMoney(wallet.packageBalance)}`
                    ).join(' · ');
                }
                [cashier.status || 'active', cashier.created_at || '—']
                    .forEach(value => { row.insertCell().textContent = String(value); });
                const actionCell = row.insertCell();
                const resetButton = document.createElement('button');
                resetButton.type = 'button';
                resetButton.className = 'my-shop-action';
                resetButton.textContent = 'Change password';
                resetButton.addEventListener('click', () => openCashierPasswordModal(cashier));
                actionCell.appendChild(resetButton);
                const corepayButton = document.createElement('button');
                corepayButton.type = 'button';
                corepayButton.className = 'my-shop-action';
                corepayButton.textContent = Number(cashier.corepay_enabled) === 1 ? 'COREPAY: on' : 'COREPAY: off';
                corepayButton.setAttribute('aria-pressed', String(Number(cashier.corepay_enabled) === 1));
                corepayButton.disabled = cashier.status !== 'active';
                corepayButton.addEventListener('click', async () => {
                    corepayButton.disabled = true;
                    try {
                        const response = await fetch(`/api/agent-portal/my-shop/cashiers/${encodeURIComponent(cashier.id)}/corepay-access`, {
                            method: 'PUT',
                            credentials: 'same-origin',
                            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                            body: JSON.stringify({ enabled: Number(cashier.corepay_enabled) !== 1 })
                        });
                        const result = await response.json();
                        if (!response.ok || !result.success) throw new Error(result.message || `Request failed (${response.status})`);
                        await loadMyShop();
                    } catch (error) {
                        console.error('Could not update cashier COREPAY access:', error);
                        document.getElementById('my-shop-status').textContent = `Could not update cashier COREPAY access: ${error.message}`;
                        corepayButton.disabled = false;
                    }
                });
                actionCell.appendChild(corepayButton);
                const fundButton = document.createElement('button');
                fundButton.type = 'button';
                fundButton.className = 'my-shop-action';
                fundButton.textContent = 'Add game package funds';
                fundButton.disabled = cashier.status !== 'active';
                if (fundButton.disabled) fundButton.title = 'Only active cashiers can receive funds.';
                fundButton.addEventListener('click', () => openCashierGameFundModal(cashier));
                actionCell.appendChild(fundButton);
            });
        }
        status.textContent = `${result.cashiers.length} cashier account(s) shown. Game package balances are listed per game; allocations are deducted from your agent wallet.`;
        await loadMyShopCashierRisk();
        saveAgentDashboardFilters();
    } catch (error) {
        console.error('Could not load Own Shop cashiers:', error);
        status.textContent = `Could not load shop cashiers: ${error.message}`;
        body.replaceChildren();
        const row = body.insertRow();
        const cell = row.insertCell();
        cell.colSpan = 12;
        cell.textContent = error.message;
    }
}

async function loadMyShopCashierRisk() {
    const cashierId = document.getElementById('my-shop-risk-cashier')?.value;
    const gameKey = document.getElementById('my-shop-risk-game')?.value;
    const maxTicketInput = document.getElementById('my-shop-risk-max-ticket');
    const maxDailyInput = document.getElementById('my-shop-risk-max-daily');
    const status = document.getElementById('my-shop-risk-status');
    if (!maxTicketInput || !maxDailyInput || !status) return;
    if (!cashierId || !gameKey) {
        maxTicketInput.value = '';
        maxDailyInput.value = '';
        status.textContent = 'Select a cashier and game.';
        return;
    }

    status.textContent = 'Loading Root and agent limits…';
    try {
        const response = await fetch(
            `/api/agent-portal/my-shop/cashiers/${encodeURIComponent(cashierId)}/game-risk?gameKey=${encodeURIComponent(gameKey)}`,
            { credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json' } }
        );
        const result = await response.json();
        if (!response.ok || !result.success || !result.limits) {
            throw new Error(result.message || `Could not load cashier limits (${response.status}).`);
        }
        maxTicketInput.value = result.limits.agentMaxTicketStake == null ? '' : String(result.limits.agentMaxTicketStake);
        maxDailyInput.value = result.limits.agentMaxDailyStake == null ? '' : String(result.limits.agentMaxDailyStake);
        const rootTicket = result.limits.rootMaxTicketStake == null
            ? 'no Root ticket cap'
            : `Root ticket cap ${Number(result.limits.rootMaxTicketStake).toFixed(2)} ETB`;
        const rootDaily = result.limits.rootMaxDailyStake == null
            ? 'no Root daily cap'
            : `Root daily cap ${Number(result.limits.rootMaxDailyStake).toFixed(2)} ETB`;
        status.textContent = `Agent limits are optional and cannot exceed ${rootTicket} or ${rootDaily}. Blank uses Root's cap.`;
    } catch (error) {
        console.error('Could not load cashier game risk limits:', error);
        status.textContent = error.message;
    }
}

async function saveMyShopCashierRisk() {
    const cashierId = document.getElementById('my-shop-risk-cashier')?.value;
    const gameKey = document.getElementById('my-shop-risk-game')?.value;
    const maxTicketValue = document.getElementById('my-shop-risk-max-ticket')?.value.trim();
    const maxDailyValue = document.getElementById('my-shop-risk-max-daily')?.value.trim();
    const status = document.getElementById('my-shop-risk-status');
    if (!cashierId || !gameKey || !status) {
        if (status) status.textContent = 'Select a cashier and game before saving.';
        return;
    }
    const parseLimit = value => {
        if (value === '') return null;
        const amount = Number(value);
        return Number.isFinite(amount) && amount > 0 && amount <= 1_000_000_000 &&
            Math.round(amount * 100) === amount * 100 ? amount : NaN;
    };
    const maxTicketStake = parseLimit(maxTicketValue);
    const maxDailyStake = parseLimit(maxDailyValue);
    if (Number.isNaN(maxTicketStake) || Number.isNaN(maxDailyStake)) {
        status.textContent = 'Enter positive ETB caps with up to two decimals, or leave blank to use Root caps.';
        return;
    }
    status.textContent = 'Saving cashier limits…';
    try {
        const response = await fetch(
            `/api/agent-portal/my-shop/cashiers/${encodeURIComponent(cashierId)}/game-risk`,
            {
                method: 'PUT',
                credentials: 'same-origin',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({ gameKey, maxTicketStake, maxDailyStake })
            }
        );
        const result = await response.json();
        if (!response.ok || !result.success) {
            throw new Error(result.message || `Could not save cashier limits (${response.status}).`);
        }
        status.textContent = result.message;
        await loadMyShopCashierRisk();
        await loadMyShop();
    } catch (error) {
        console.error('Could not save cashier game risk limits:', error);
        status.textContent = error.message;
    }
}

function openCashierGameFundModal(cashier) {
    selectedCashierForGameFunding = cashier;
    document.getElementById('cashierGameFundForm').reset();
    document.getElementById('cashierGameFundSubmit').disabled = false;
    document.getElementById('cashierGameFundCashier').textContent =
        `${cashier.full_name || cashier.username} · @${cashier.username}`;
    document.getElementById('cashierGameFundSource').textContent =
        'Grand package funds are shared by all games; a game package can only fund that game. The amount is deducted from your agent wallet.';
    document.getElementById('cashierGameFundAgentBalance').textContent =
        `Available from agent wallet: ${document.getElementById('agent-profit-wallet-balance').textContent}`;
    document.getElementById('cashierGameFundStatus').textContent = '';
    document.getElementById('cashierGameFundModal').hidden = false;
    document.getElementById('cashierGameFundGame').focus();
}

function closeCashierGameFundModal() {
    if (cashierGameFundingPending) return;
    document.getElementById('cashierGameFundModal').hidden = true;
    document.getElementById('cashierGameFundForm').reset();
    selectedCashierForGameFunding = null;
}

document.getElementById('cashierGameFundForm').addEventListener('submit', async event => {
    event.preventDefault();
    if (cashierGameFundingPending || !selectedCashierForGameFunding) return;
    const submit = document.getElementById('cashierGameFundSubmit');
    const status = document.getElementById('cashierGameFundStatus');
    const gameKey = document.getElementById('cashierGameFundGame').value;
    const amount = Number(document.getElementById('cashierGameFundAmount').value);
    const reason = document.getElementById('cashierGameFundReason').value.trim();
    cashierGameFundingPending = true;
    let transferSucceeded = false;
    submit.disabled = true;
    status.textContent = 'Transferring package funds…';
    try {
        const response = await fetch(`/api/agent-portal/my-shop/cashiers/${Number(selectedCashierForGameFunding.id)}/game-fund`, {
            method: 'POST',
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ gameKey, amount, reason })
        });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || `Transfer failed (${response.status})`);
        transferSucceeded = true;
        document.getElementById('agent-profit-wallet-balance').textContent = formatMoney(result.agentBalance);
        document.getElementById('bulk-package-agent-balance').textContent = `${formatMoney(result.agentBalance)} ETB`;
        status.textContent = result.message;
        await loadMyShop();
        window.setTimeout(closeCashierGameFundModal, 900);
    } catch (error) {
        console.error('Could not fund cashier game package:', error);
        status.textContent = `Could not transfer package funds: ${error.message}`;
    } finally {
        cashierGameFundingPending = false;
        submit.disabled = transferSucceeded;
    }
});

document.getElementById('cashierGameFundClose').addEventListener('click', closeCashierGameFundModal);
document.getElementById('cashierGameFundCancel').addEventListener('click', closeCashierGameFundModal);
document.getElementById('cashierGameFundModal').addEventListener('click', event => {
    if (event.target === event.currentTarget) closeCashierGameFundModal();
});

document.getElementById('cashierPasswordForm').addEventListener('submit', async event => {
    event.preventDefault();
    if (cashierPasswordResetPending || !selectedCashierForPasswordReset) return;
    const form = event.currentTarget;
    const password = document.getElementById('cashierNewPassword').value;
    const confirmation = document.getElementById('cashierConfirmPassword').value;
    const status = document.getElementById('cashierPasswordStatus');
    const submit = form.querySelector('button[type="submit"]');
    if (password !== confirmation) {
        status.textContent = 'The passwords do not match.';
        return;
    }
    cashierPasswordResetPending = true;
    submit.disabled = true;
    status.textContent = 'Saving the new password…';
    try {
        const response = await fetch(`/api/agent-portal/my-shop/cashiers/${selectedCashierForPasswordReset.id}/password`, {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ password })
        });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || `Request failed (${response.status})`);
        closeCashierPasswordModal();
        document.getElementById('my-shop-status').textContent = result.message;
    } catch (error) {
        console.error('Could not reset cashier password:', error);
        status.textContent = `Could not reset password: ${error.message}`;
    } finally {
        cashierPasswordResetPending = false;
        submit.disabled = false;
    }
});

document.getElementById('cashierPasswordClose').addEventListener('click', closeCashierPasswordModal);
document.getElementById('cashierPasswordCancel').addEventListener('click', closeCashierPasswordModal);
document.getElementById('cashierPasswordModal').addEventListener('click', event => {
    if (event.target === event.currentTarget) closeCashierPasswordModal();
});

document.getElementById('child-account-form').addEventListener('submit', async event => {
    event.preventDefault();
    if (childAccountCreatePending) return;
    const form = event.currentTarget;
    const submit = form.querySelector('button[type="submit"]');
    const status = document.getElementById('child-account-status');
    const values = Object.fromEntries(new FormData(form).entries());
    childAccountCreatePending = true;
    submit.disabled = true;
    status.textContent = 'Creating player account…';
    try {
        const response = await fetch('/api/agent-portal/children', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify(values)
        });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || `Request failed (${response.status})`);
        form.reset();
        status.textContent = `Player account @${result.user.username} created. The password is not stored in readable form; provide the password you entered to the player securely.`;
        await loadChildAccounts();
    } catch (error) {
        console.error('Could not create child player account:', error);
        status.textContent = `Could not create player account: ${error.message}`;
    } finally {
        childAccountCreatePending = false;
        submit.disabled = false;
    }
});

function openWalletReceiptPreview(requestId) {
    const modal = document.getElementById('agentReceiptModal');
    const image = document.getElementById('agentReceiptImage');
    const error = document.getElementById('agentReceiptError');
    if (!modal || !image) return;
    modal.remove();
    document.body.appendChild(modal);
    if (error) error.hidden = true;
    image.hidden = false;
    image.src = `/api/agent-portal/wallet/requests/${encodeURIComponent(requestId)}/receipt`;
    image.alt = `Receipt image for wallet request ${requestId}`;
    modal.hidden = false;
    document.body.classList.add('receipt-modal-open');
}

function openReceiptPreview(requestId, mime = '') {
    const modal = document.getElementById('agentReceiptModal');
    const image = document.getElementById('agentReceiptImage');
    const pdf = document.getElementById('agentReceiptPdf');
    const error = document.getElementById('agentReceiptError');
    if (!modal || !image || !pdf) return;
    if (error) error.hidden = true;
    image.hidden = mime === 'application/pdf';
    pdf.hidden = mime !== 'application/pdf';
    if (mime === 'application/pdf') {
        pdf.src = `/api/agent-portal/corepay/requests/${encodeURIComponent(requestId)}/receipt`;
    } else {
        image.src = `/api/agent-portal/corepay/requests/${encodeURIComponent(requestId)}/receipt`;
        image.alt = `Receipt image for COREPAY request ${requestId}`;
    }
    modal.hidden = false;
    document.body.classList.add('receipt-modal-open');
}

function closeReceiptPreview() {
    const modal = document.getElementById('agentReceiptModal');
    const image = document.getElementById('agentReceiptImage');
    const pdf = document.getElementById('agentReceiptPdf');
    const error = document.getElementById('agentReceiptError');
    if (modal) modal.hidden = true;
    if (image) image.removeAttribute('src');
    if (pdf) pdf.removeAttribute('src');
    if (image) image.hidden = false;
    if (pdf) pdf.hidden = true;
    if (error) error.hidden = true;
    document.body.classList.remove('receipt-modal-open');
}

document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeReceiptPreview();
});

function activateFinancePanel(panelName, load = true) {
    const selected = panelName === 'merchant' ? 'merchant' : 'corepay';
    const selectedTab = document.querySelector(`.finance-subtab[data-finance-panel="${selected}"]`);
    if (!selectedTab || selectedTab.hidden) return;
    activeFinancePanel = selected;
    document.querySelectorAll('.finance-subtab').forEach(tab => {
        const active = tab === selectedTab;
        tab.classList.toggle('active', active);
        tab.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('[data-finance-panel-content]').forEach(panel => {
        panel.hidden = panel.dataset.financePanelContent !== selected;
    });
    if (!load || document.getElementById('finance').hidden) return;
    if (selected === 'merchant') loadMerchantRequests();
    else {
        loadFinanceRequests();
        loadCorepayPaymentAccounts();
    }
}

function renderMerchantRequests(requests) {
    const container = document.getElementById('merchant-finance-requests');
    container.replaceChildren();
    if (!requests.length) {
        appendText(container, 'p', 'No Merchant ID requests found.', 'finance-empty');
        return;
    }
    requests.forEach(request => {
        const card = document.createElement('article');
        card.className = 'finance-request-card';
        const heading = document.createElement('div');
        heading.className = 'finance-request-heading';
        appendText(heading, 'h3', `#${request.id} · ${request.type} · ${formatMoney(request.amount)}`);
        appendText(heading, 'span', request.status, `request-status ${request.status}`);
        card.appendChild(heading);
        appendText(card, 'p',
            `Customer: ${request.customer_fullname || request.customer_username || 'Customer'} · @${request.customer_username || '—'}`);
        appendText(card, 'p', `Phone: ${request.customer_phone || 'No phone on file'} · Customer ID: ${request.customer_id}`);
        appendText(card, 'p', `Merchant ID: ${request.merchant_id} · Submitted: ${request.created_at || '—'}`);
        if (Number(request.profit_amount) > 0) {
            appendText(card, 'p',
                request.status === 'accepted'
                    ? request.profit_settled
                        ? `Agent profit credited: ${Number(request.profit_percent) || 0}% (${formatMoney(request.profit_amount)}) from the shared platform fund pool.`
                        : `Agent profit pending: ${Number(request.profit_percent) || 0}% (${formatMoney(request.profit_amount)}). It will be credited when the shared platform fund pool has enough funds.`
                    : `Expected agent profit: ${Number(request.profit_percent) || 0}% (${formatMoney(request.profit_amount)}), payable from the shared platform fund pool when funds are available.`);
        }
        if (request.status === 'accepted') {
            appendText(card, 'p', request.type === 'deposit'
                ? `Transferred ${formatMoney(request.amount)} from merchant wallet (${formatMoney(request.agent_balance_before)} → ${formatMoney(request.agent_balance_after)}) to customer (${formatMoney(request.customer_balance_before)} → ${formatMoney(request.customer_balance_after)}).`
                : `Transferred ${formatMoney(request.amount)} from customer (${formatMoney(request.customer_balance_before)} → ${formatMoney(request.customer_balance_after)}) to merchant wallet (${formatMoney(request.agent_balance_before)} → ${formatMoney(request.agent_balance_after)}).`);
        }
        if (request.reviewed_by) appendText(card, 'p', `Reviewed by: ${request.reviewed_by}`);
        if (request.status === 'pending') {
            const actions = document.createElement('div');
            actions.className = 'finance-request-actions';
            const accept = document.createElement('button');
            accept.type = 'button';
            accept.className = 'accept-button';
            accept.textContent = 'Confirm request';
            accept.addEventListener('click', () => reviewMerchantRequest(request, 'accept', accept));
            const reject = document.createElement('button');
            reject.type = 'button';
            reject.className = 'reject-button';
            reject.textContent = 'Reject';
            reject.addEventListener('click', () => reviewMerchantRequest(request, 'reject', reject));
            actions.append(accept, reject);
            card.appendChild(actions);
        }
        container.appendChild(card);
    });
}

function renderMerchantFinancePagination(pagination) {
    const container = document.getElementById('merchant-finance-pagination');
    container.replaceChildren();
    merchantFinancePage = Number(pagination.page) || 1;
    merchantFinanceTotalPages = Number(pagination.totalPages) || 1;
    if (merchantFinanceTotalPages <= 1) return;
    const addButton = (label, page, disabled = false, active = false) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = label;
        button.disabled = disabled;
        if (active) button.classList.add('active');
        button.addEventListener('click', () => {
            merchantFinancePage = page;
            loadMerchantRequests();
        });
        container.appendChild(button);
    };
    addButton('Previous', Math.max(1, merchantFinancePage - 1), merchantFinancePage <= 1);
    const first = Math.max(1, merchantFinancePage - 2);
    const last = Math.min(merchantFinanceTotalPages, first + 4);
    for (let page = first; page <= last; page += 1) {
        addButton(String(page), page, false, page === merchantFinancePage);
    }
    addButton('Next', Math.min(merchantFinanceTotalPages, merchantFinancePage + 1),
        merchantFinancePage >= merchantFinanceTotalPages);
    appendText(container, 'span',
        `Page ${merchantFinancePage} of ${merchantFinanceTotalPages} · ${Number(pagination.total) || 0} requests`);
}

async function loadMerchantRequests() {
    const status = document.getElementById('merchant-finance-status');
    const container = document.getElementById('merchant-finance-requests');
    status.textContent = 'Loading Merchant ID requests…';
    try {
        const params = new URLSearchParams({
            page: String(merchantFinancePage),
            status: document.getElementById('merchant-status-filter').value,
            type: document.getElementById('merchant-type-filter').value
        });
        const response = await fetch(`/api/agent-portal/merchant/requests?${params}`, {
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { Accept: 'application/json' }
        });
        const result = await response.json();
        if (!response.ok || !result.success || !Array.isArray(result.requests) || !result.pagination) {
            throw new Error(result.message || `Request failed (${response.status})`);
        }
        renderMerchantRequests(result.requests);
        renderMerchantFinancePagination(result.pagination);
        status.textContent = `Showing ${result.requests.length} of ${Number(result.pagination.total) || 0} Merchant ID requests.`;
        if (result.merchantId) {
            document.getElementById('agent-merchant-id').textContent = result.merchantId;
            document.getElementById('merchant-finance-id').textContent = result.merchantId;
        }
        const note = document.getElementById('merchant-finance-access-note');
        if (note) {
            note.textContent = result.merchantAccessEnabled
                ? 'Customers can submit requests using your Merchant ID.'
                : 'Merchant requests are disabled by Root. You can still review existing requests.';
        }
    } catch (error) {
        console.error('Could not load agent merchant requests:', error);
        status.textContent = `Could not load Merchant ID requests: ${error.message}`;
        container.replaceChildren();
        document.getElementById('merchant-finance-pagination').replaceChildren();
    }
}

async function reviewMerchantRequest(request, decision, button) {
    const profitAmount = Number(request.profit_amount) || 0;
    const profit = profitAmount > 0
        ? ` The configured ${Number(request.profit_percent) || 0}% agent profit (${formatMoney(profitAmount)}) will be credited from the shared platform fund pool if funds are available; otherwise it will remain payable until the pool is funded.`
        : '';
    const effect = request.type === 'deposit'
        ? `${formatMoney(request.amount)} will move from your agent wallet to the customer`
        : `${formatMoney(request.amount)} will move from the customer to your agent wallet`;
    const prompt = decision === 'accept'
        ? `Confirm merchant request #${request.id}? ${effect}.${profit}`
        : `Reject merchant request #${request.id}? No balance will change.`;
    const confirmed = typeof window.confirmAction === 'function'
        ? await window.confirmAction(prompt, {
            kind: decision === 'accept' ? 'primary' : 'danger',
            confirmLabel: decision === 'accept' ? 'Confirm transfer' : 'Reject request'
        })
        : window.confirm(prompt);
    if (!confirmed) return;
    button.disabled = true;
    try {
        const response = await fetch(`/api/agent-portal/merchant/requests/${encodeURIComponent(request.id)}/review`, {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ decision })
        });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || `Request failed (${response.status})`);
        document.getElementById('merchant-finance-status').textContent = result.message;
        await loadMerchantRequests();
        await loadAgentOverview({
            role: currentAgentRole,
            fullname: currentAgentName,
            username: currentAgentUsername
        });
    } catch (error) {
        console.error('Could not review agent merchant request:', error);
        document.getElementById('merchant-finance-status').textContent =
            `Could not ${decision === 'accept' ? 'confirm' : 'reject'} merchant request: ${error.message}`;
    } finally {
        button.disabled = false;
    }
}

async function loadFinanceRequests() {
    financeStatus.textContent = 'Loading assigned COREPAY requests…';
    if (currentAgentRole === 'own_shop') loadOwnShopProfitPayoutRequests();
    try {
        const range = financeDateRange();
        const params = new URLSearchParams({ page: String(financePage) });
        if (range.from) params.set('from', range.from);
        if (range.to) params.set('to', range.to);
        const search = document.getElementById('finance-search').value.trim();
        const type = document.getElementById('finance-type-filter').value;
        if (search) params.set('search', search);
        if (type !== 'all') params.set('type', type);
        if (activeFinanceStatus !== 'all') params.set('status', activeFinanceStatus);
        const response = await fetch(`/api/agent-portal/corepay/requests?${params}`, {
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { Accept: 'application/json' },
            method: 'GET'
        });
        const result = await response.json();
        if (!response.ok || !result.success || !Array.isArray(result.requests)) {
            throw new Error(result.message || `Request failed (${response.status})`);
        }
        financeRequestData = result.requests;
        const refundAlert = document.getElementById('agentFinanceRefundAlert');
        const refundedCount = Number(result.summary?.refundedCount) || 0;
        if (refundAlert) {
            refundAlert.hidden = refundedCount === 0;
            refundAlert.textContent = refundedCount
                ? `Root has refunded ${refundedCount} withdrawal request(s). Open the Rejected tab to review the refill reason and request details.`
                : '';
        }
        financeSummary = {
            ...(result.summary || {}),
            withdrawProfitPercent: result.profitSettings?.withdrawProfitPercent || 0,
            depositProfitPercent: result.profitSettings?.depositProfitPercent || 0,
            customerDepositProfitPercent: result.profitSettings?.customerDepositProfitPercent || 0
        };
        financePage = Number(result.pagination?.page) || 1;
        financeTotalPages = Number(result.pagination?.totalPages) || 1;
        saveAgentDashboardFilters();
        financeStatus.textContent = `Showing ${financeRequestData.length} of ${Number(result.pagination?.total || 0)} requests. Approved COREPAY customer deposit and withdrawal profits are funded from the platform pool.`;
        applyFinanceFilters();
    } catch (error) {
        console.error('Could not load agent COREPAY requests:', error);
        financeStatus.textContent = `Could not load requests: ${error.message}`;
        financeRequests.replaceChildren();
    }
}

function openWithdrawalPayoutForm(request) {
    withdrawalRequestToComplete = request;
    document.getElementById('withdrawPayoutSummary').textContent =
        `Request #${request.id}: deduct ${formatMoney(request.amount)} from the customer wallet and credit it to your agent wallet after payout is verified. Attach proof of payout before accepting.`;
    document.getElementById('withdrawPayoutReceipt').value = '';
    document.getElementById('withdrawPayoutTransactionId').value = '';
    document.getElementById('withdrawPayoutStatus').textContent = '';
    document.getElementById('withdrawPayoutModal').hidden = false;
}

function closeWithdrawalPayoutForm() {
    document.getElementById('withdrawPayoutModal').hidden = true;
    document.getElementById('withdrawPayoutForm').reset();
    withdrawalRequestToComplete = null;
}

async function reviewRequest(request, payoutReceipt = null, transactionId = '') {
    let payoutData = null;
    if (request.type === 'withdraw') {
        const file = document.getElementById('withdrawPayoutReceipt').files[0];
        if (!file) {
            document.getElementById('withdrawPayoutStatus').textContent = 'Attach the payout receipt to continue.';
            return;
        }
        if (!['image/jpeg', 'image/png', 'application/pdf'].includes(file.type) || file.size > 1_500_000) {
            document.getElementById('withdrawPayoutStatus').textContent = 'Choose a JPG, PNG, or PDF receipt smaller than 1.5 MB.';
            return;
        }
        try {
            payoutData = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(String(reader.result || ''));
                reader.onerror = () => reject(new Error('Could not read the payout receipt'));
                reader.readAsDataURL(file);
            });
        } catch (error) {
            document.getElementById('withdrawPayoutStatus').textContent = error.message;
            return;
        }
        payoutReceipt = payoutData;
        transactionId = document.getElementById('withdrawPayoutTransactionId').value.trim();
    }
    const effect = request.type === 'deposit' ? 'credit' : 'deduct';
    const fee = Number(request.profit_amount) || 0;
    const depositFunding = request.type === 'deposit'
        ? ` ${formatMoney(request.amount)} will be deducted from your agent wallet.`
        : '';
    const feeDetails = request.type === 'withdraw' && fee > 0
        ? ` ${formatMoney(request.amount)} will be credited to your agent wallet after it is paid to the customer. Your ${request.profit_percent}% agent profit (${formatMoney(fee)}) is tracked separately.`
        : request.type === 'withdraw'
            ? ` ${formatMoney(request.amount)} will be credited to your agent wallet after it is paid to the customer.`
            : fee > 0
                ? ` Your ${request.profit_percent}% customer-deposit profit (${formatMoney(fee)}) will be paid from the platform pool if funds are available; otherwise it will remain pending until the pool is funded.`
                : '';
    const depositProfitDetails = request.type === 'deposit' && fee > 0
        ? ` Your ${Number(request.profit_percent)}% customer deposit profit (${formatMoney(fee)}) will be credited to your agent wallet on acceptance; any pool shortfall will be recorded in the shared fund pool balance.`
        : '';
    if (!(await window.confirmAction(`Accept request #${request.id}? This will ${effect} ${Number(request.amount).toLocaleString()} ETB ${request.type === 'deposit' ? 'to' : 'from'} the customer wallet.${depositFunding}${feeDetails}${depositProfitDetails}`, { kind: 'primary', confirmLabel: 'Accept request' }))) return;
    try {
        const response = await fetch(`/api/agent-portal/corepay/requests/${request.id}/review`, {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({
                decision: 'accept',
                payoutReceipt,
                transactionId
            })
        });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || `Request failed (${response.status})`);
        financeStatus.textContent = result.message;
        if (request.type === 'withdraw') closeWithdrawalPayoutForm();
        await loadFinanceRequests();
        if (document.getElementById('wallet')) await loadWallet();
    } catch (error) {
        console.error('Could not review COREPAY request:', error);
        if (request.type === 'withdraw') document.getElementById('withdrawPayoutStatus').textContent = `Could not accept withdrawal: ${error.message}`;
        else financeStatus.textContent = `Could not accept request: ${error.message}`;
    }
}

document.getElementById('withdrawPayoutForm').addEventListener('submit', event => {
    event.preventDefault();
    if (withdrawalRequestToComplete) {
        const submit = event.currentTarget.querySelector('button[type="submit"]');
        submit.disabled = true;
        reviewRequest(withdrawalRequestToComplete).finally(() => {
            submit.disabled = false;
        });
    }
});
document.getElementById('withdrawPayoutClose').addEventListener('click', closeWithdrawalPayoutForm);
document.getElementById('withdrawPayoutCancel').addEventListener('click', closeWithdrawalPayoutForm);

async function messageCustomer(id) {
    const message = window.prompt('Message for the customer:');
    if (!message || !message.trim()) return;
    try {
        const response = await fetch(`/api/agent-portal/corepay/requests/${id}/message`, {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ message: message.trim() })
        });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || `Request failed (${response.status})`);
        await loadFinanceRequests();
    } catch (error) {
        financeStatus.textContent = `Could not send message: ${error.message}`;
    }
}

function openAgentCorepayConversation(requestId, recipientRole) {
    if (agentConversationRefreshTimer) window.clearInterval(agentConversationRefreshTimer);
    const modal = document.getElementById('agentCorepayConversationModal');
    const recipient = recipientRole === 'root' ? 'Root' : 'customer';
    const title = document.getElementById('agentCorepayConversationTitle');
    const form = document.getElementById('agentCorepayConversationForm');
    if (!modal || !title || !form) return;
    modal.dataset.requestId = String(requestId);
    modal.dataset.recipientRole = recipientRole;
    title.textContent = `Messages with ${recipient} · Request #${requestId}`;
    document.getElementById('agentCorepayConversationInput').value = '';
    document.getElementById('agentCorepayConversationStatus').textContent = '';
    modal.hidden = false;
    document.body.classList.add('receipt-modal-open');
    form.onsubmit = event => {
        event.preventDefault();
        sendAgentCorepayMessage();
    };
    loadAgentCorepayMessages(requestId);
    agentConversationRefreshTimer = window.setInterval(() => {
        if (!modal.hidden) loadAgentCorepayMessages(requestId);
    }, 5000);
}

function closeAgentCorepayConversation() {
    const modal = document.getElementById('agentCorepayConversationModal');
    if (modal) modal.hidden = true;
    if (agentConversationRefreshTimer) {
        window.clearInterval(agentConversationRefreshTimer);
        agentConversationRefreshTimer = null;
    }
    document.body.classList.remove('receipt-modal-open');
}

async function loadAgentCorepayMessages(requestId) {
    const list = document.getElementById('agentCorepayConversationList');
    if (!list) return;
    list.textContent = 'Loading messages…';
    try {
        const response = await fetch(`/api/agent-portal/corepay/requests/${requestId}/messages`, {
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { Accept: 'application/json' }
        });
        const result = await response.json();
        if (!response.ok || !result.success || !Array.isArray(result.messages)) {
            throw new Error(result.message || `Request failed (${response.status})`);
        }
        list.replaceChildren();
        if (!result.messages.length) {
            list.textContent = 'No messages yet.';
            return;
        }
        result.messages.forEach(message => {
            const item = document.createElement('article');
            item.className = `corepay-message-bubble${message.sender_role === 'agent' ? ' is-sent' : ''}`;
            const heading = document.createElement('strong');
            heading.textContent = `${message.sender_name} · ${message.sender_role} → ${message.recipient_role}`;
            const text = document.createElement('p');
            text.textContent = message.message;
            const time = document.createElement('time');
            time.textContent = message.created_at || '';
            item.append(heading, text, time);
            list.appendChild(item);
        });
        list.scrollTop = list.scrollHeight;
    } catch (error) {
        console.error('Could not load COREPAY messages:', error);
        list.textContent = `Could not load messages: ${error.message}`;
    }
}

async function sendAgentCorepayMessage() {
    const modal = document.getElementById('agentCorepayConversationModal');
    const requestId = Number(modal && modal.dataset.requestId);
    const recipientRole = modal && modal.dataset.recipientRole;
    const input = document.getElementById('agentCorepayConversationInput');
    const status = document.getElementById('agentCorepayConversationStatus');
    const button = document.getElementById('agentCorepayConversationSend');
    const message = input ? input.value.trim() : '';
    if (!requestId || !message) return;
    button.disabled = true;
    try {
        const response = await fetch(`/api/agent-portal/corepay/requests/${requestId}/messages`, {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ recipientRole, message })
        });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || `Request failed (${response.status})`);
        input.value = '';
        status.textContent = 'Message sent.';
        await loadAgentCorepayMessages(requestId);
    } catch (error) {
        console.error('Could not send COREPAY message:', error);
        status.textContent = `Could not send message: ${error.message}`;
    } finally {
        button.disabled = false;
    }
}

function showDashboardSection(requestedSection, persist = true) {
    let section = ['overview', 'finance', 'account-opener', 'my-shop', 'reports', 'agent-control', 'withdrawals', 'wallet'].includes(requestedSection) ? requestedSection : 'overview';
    if (['my-shop', 'reports', 'agent-control'].includes(section) &&
        !['master_agent', 'own_shop'].includes(currentAgentRole)) section = 'overview';
    const selectedLink = document.querySelector(`.nav-link[data-section="${section}"]`);
    if (!selectedLink || selectedLink.hidden || selectedLink.style.display === 'none') section = 'overview';
    const activeLink = document.querySelector(`.nav-link[data-section="${section}"]`);
    document.querySelectorAll('.nav-link[data-section]').forEach(link => {
        const active = link === activeLink;
        link.classList.toggle('active', active);
        if (active) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
    });
    document.querySelectorAll('main .content').forEach(content => {
        content.hidden = content.id !== section;
    });
    const activeContent = document.getElementById(section);
    if (activeContent && activeContent.classList.contains('content')) activeContent.hidden = false;
    document.querySelector('.topbar h1').textContent = section === 'finance'
        ? 'Finance'
        : section === 'wallet' ? 'Online Wallet'
            : section === 'withdrawals' ? 'Withdrawals'
            : section === 'account-opener' ? 'Account Opener'
            : section === 'my-shop' ? 'My Shop'
                : section === 'reports' ? 'Cashier Reports'
                    : section === 'agent-control' ? 'Agent Control' : 'Overview';
    if (persist) sessionStorage.setItem(agentDashboardSectionKey, section);
    if (window.location.hash !== `#${section}`) {
        window.history.replaceState(null, '', `#${section}`);
    }
    if (section === 'finance') {
        if (currentAgentRole === 'own_shop' && activeFinancePanel === 'merchant') {
            loadOwnShopProfitPayoutRequests();
        }
        if (activeFinancePanel === 'merchant') {
            loadMerchantRequests();
        } else {
            loadFinanceRequests();
            loadCorepayPaymentAccounts();
        }
    }
    if (section === 'account-opener') loadChildAccounts();
    if (section === 'my-shop') loadMyShop();
    if (section === 'reports') loadAgentTicketReports(1);
    if (section === 'agent-control') loadAgentControl(1);
    if (section === 'withdrawals') loadAgentProfitSummary();
    if (section === 'wallet') {
        loadWalletPayoutAccounts();
        if (currentAgentRole === 'master_agent') loadProfitPayoutRecipients();
        loadWallet();
    }
    return section;
}

document.querySelectorAll('.nav-link[data-section]').forEach(link => {
    link.addEventListener('click', event => {
        event.preventDefault();
        showDashboardSection(link.dataset.section);
    });
});

document.querySelectorAll('.finance-subtab').forEach(button => {
    button.addEventListener('click', () => activateFinancePanel(button.dataset.financePanel));
});
['merchant-status-filter', 'merchant-type-filter'].forEach(id => {
    document.getElementById(id).addEventListener('change', () => {
        merchantFinancePage = 1;
        if (activeFinancePanel === 'merchant') loadMerchantRequests();
    });
});
document.getElementById('refresh-finance').addEventListener('click', () => {
    if (activeFinancePanel === 'merchant') loadMerchantRequests();
    else {
        loadFinanceRequests();
        loadCorepayPaymentAccounts();
    }
});
const corepayAccountProvider = document.getElementById('corepay-account-provider');
const corepayBankField = document.getElementById('corepay-bank-field');
const corepayBankSelect = document.getElementById('corepay-account-bank');
function updateCorepayBankField() {
    const isBank = corepayAccountProvider.value === 'bank';
    corepayBankField.hidden = !isBank;
    corepayBankSelect.required = isBank;
}
corepayAccountProvider.addEventListener('change', updateCorepayBankField);
updateCorepayBankField();
document.getElementById('corepay-account-form').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const status = document.getElementById('corepay-account-status');
    const values = new FormData(form);
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    status.textContent = 'Saving payment account…';
    try {
        const response = await fetch('/api/agent-portal/corepay/payment-accounts', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({
                provider: values.get('provider'),
                bankName: values.get('bankName'),
                accountHolder: values.get('accountHolder'),
                accountNumber: values.get('accountNumber')
            })
        });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || `Request failed (${response.status})`);
        form.reset();
        updateCorepayBankField();
        await loadCorepayPaymentAccounts();
        status.textContent = result.message;
    } catch (error) {
        console.error('Could not save COREPAY payment account:', error);
        status.textContent = `Could not save payment account: ${error.message}`;
    } finally {
        submit.disabled = false;
    }
});
document.getElementById('refresh-my-shop').addEventListener('click', loadMyShop);
document.getElementById('bulk-game-package-form').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = document.getElementById('bulk-package-submit');
    const status = document.getElementById('bulk-package-status');
    const amount = Number(document.getElementById('bulk-package-amount').value);
    if (!Number.isFinite(amount) || amount <= 0 || Math.round(amount * 100) !== amount * 100) {
        status.textContent = 'Enter a positive amount with up to two decimal places.';
        return;
    }

    const selectedCashierId = Number(document.getElementById('bulk-package-cashiers').value);
    const cashierIds = selectedCashierId ? [selectedCashierId] : [];
    button.disabled = true;
    status.textContent = 'Allocating package funds…';
    try {
        const response = await fetch('/api/agent-portal/my-shop/cashiers/game-fund/bulk', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({
                gameKey: document.getElementById('bulk-package-game').value,
                amountPerCashier: amount,
                cashierIds,
                allActive: cashierIds.length === 0,
                reason: document.getElementById('bulk-package-reason').value.trim()
            })
        });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || `Request failed (${response.status})`);
        status.textContent = result.message;
        form.reset();
        await Promise.all([loadMyShop(), loadWallet()]);
    } catch (error) {
        console.error('Could not bulk fund cashier game packages:', error);
        status.textContent = `Could not allocate package funds: ${error.message}`;
    } finally {
        button.disabled = false;
    }
});
async function updateBulkCashierCorepayAccess(enabled) {
    const status = document.getElementById('bulk-package-status');
    const buttons = [
        document.getElementById('bulk-corepay-enable'),
        document.getElementById('bulk-corepay-disable')
    ];
    const selectedCashierId = Number(document.getElementById('bulk-package-cashiers').value);
    const cashierIds = selectedCashierId ? [selectedCashierId] : [];
    buttons.forEach(button => { button.disabled = true; });
    status.textContent = `Updating COREPAY access for ${cashierIds.length ? 'selected cashiers' : 'all active cashiers'}…`;
    try {
        const response = await fetch('/api/agent-portal/my-shop/cashiers/corepay-access/bulk', {
            method: 'PUT',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ enabled, cashierIds, allActive: cashierIds.length === 0 })
        });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || `Request failed (${response.status})`);
        status.textContent = result.message;
        await loadMyShop();
    } catch (error) {
        console.error('Could not update bulk cashier COREPAY access:', error);
        status.textContent = `Could not update COREPAY access: ${error.message}`;
    } finally {
        buttons.forEach(button => { button.disabled = false; });
    }
}
document.getElementById('bulk-corepay-enable').addEventListener('click', () => updateBulkCashierCorepayAccess(true));
document.getElementById('bulk-corepay-disable').addEventListener('click', () => updateBulkCashierCorepayAccess(false));
document.getElementById('my-shop-risk-cashier')?.addEventListener('change', loadMyShopCashierRisk);
document.getElementById('my-shop-risk-game')?.addEventListener('change', loadMyShopCashierRisk);
document.getElementById('my-shop-risk-save')?.addEventListener('click', saveMyShopCashierRisk);
document.getElementById('refresh-agent-ticket-reports').addEventListener('click', () => loadAgentTicketReports(1));
document.getElementById('export-agent-ticket-reports').addEventListener('click', exportAgentTicketReports);
document.getElementById('print-agent-ticket-reports').addEventListener('click', printAgentTicketReports);
document.getElementById('refresh-agent-control').addEventListener('click', () => loadAgentControl(1));
document.getElementById('save-agent-control-permission').addEventListener('click', saveAgentControlPermission);
document.getElementById('save-agent-control-package-mode').addEventListener('click', saveAgentControlPackageMode);
document.getElementById('save-agent-control-wallet-mode').addEventListener('click', saveAgentControlWalletMode);
document.getElementById('agent-control-cashier').addEventListener('change', updateAgentControlPermissionSelection);
document.getElementById('agent-control-package-cashier').addEventListener('change', updateAgentControlPackageSelection);
document.getElementById('agent-control-wallet-cashier').addEventListener('change', updateAgentControlWalletSelection);
document.getElementById('agent-control-wallet-game').addEventListener('change', updateAgentControlWalletSelection);
document.getElementById('agent-control-cashier-filter').addEventListener('change', () => {
    agentControlPage = 1;
    saveAgentDashboardFilters();
    loadAgentControl(1);
});
document.getElementById('agent-control-period').addEventListener('change', () => {
    updateAgentControlDateControls();
    agentControlPage = 1;
    saveAgentDashboardFilters();
    loadAgentControl(1);
});
['agent-control-from', 'agent-control-to'].forEach(id => {
    document.getElementById(id).addEventListener('change', () => {
        agentControlPage = 1;
        saveAgentDashboardFilters();
        loadAgentControl(1);
    });
});
document.getElementById('apply-agent-control-filters').addEventListener('click', () => {
    agentControlPage = 1;
    saveAgentDashboardFilters();
    loadAgentControl(1);
});
document.getElementById('agent-report-period').addEventListener('change', () => {
    updateAgentTicketReportDateControls();
    saveAgentDashboardFilters();
});
document.getElementById('agent-grand-report-period').addEventListener('change', updateAgentGrandReportDateControls);
document.getElementById('agent-grand-report-cashier').addEventListener('change', () => {
    refreshAgentGrandReport().catch(error => console.error('Grand report cashier filter failed:', error.message));
});
document.getElementById('apply-agent-grand-report-filters').addEventListener('click', () => {
    refreshAgentGrandReport().catch(error => console.error('Grand report filter failed:', error.message));
});
document.getElementById('refresh-agent-grand-report').addEventListener('click', () => {
    refreshAgentGrandReport().catch(error => console.error('Grand report refresh failed:', error.message));
});
document.getElementById('export-agent-grand-report').addEventListener('click', exportAgentGrandReport);
document.getElementById('print-agent-grand-report').addEventListener('click', printAgentGrandReport);
document.querySelectorAll('[data-agent-report-view]').forEach(tab => {
    tab.addEventListener('click', () => {
        agentReportView = tab.dataset.agentReportView;
        const grand = agentReportView === 'grand';
        document.getElementById('agent-ticket-detail-view').hidden = grand;
        document.getElementById('agent-grand-report-view').hidden = !grand;
        document.querySelectorAll('[data-agent-report-view]').forEach(item => {
            const active = item === tab;
            item.classList.toggle('active', active);
            item.setAttribute('aria-selected', String(active));
        });
        if (grand) {
            refreshAgentGrandReport().catch(error => console.error('Grand report load failed:', error.message));
        }
    });
});
['agent-report-from', 'agent-report-to', 'agent-report-cashier', 'agent-report-game'].forEach(id => {
    document.getElementById(id).addEventListener('change', () => {
        agentTicketReportPage = 1;
        saveAgentDashboardFilters();
        loadAgentTicketReports(1);
    });
});
document.getElementById('agent-report-search').addEventListener('keydown', event => {
    if (event.key === 'Enter') {
        agentTicketReportPage = 1;
        saveAgentDashboardFilters();
        loadAgentTicketReports(1);
    }
});
document.querySelectorAll('[data-agent-report-claim-filter]').forEach(tab => {
    tab.addEventListener('click', () => {
        agentTicketClaimFilter = tab.dataset.agentReportClaimFilter;
        document.querySelectorAll('[data-agent-report-claim-filter]').forEach(item => {
            const active = item === tab;
            item.classList.toggle('active', active);
            item.setAttribute('aria-selected', String(active));
        });
        agentTicketReportPage = 1;
        saveAgentDashboardFilters();
        loadAgentTicketReports(1);
    });
});
document.getElementById('apply-agent-ticket-filters').addEventListener('click', () => {
    agentTicketReportPage = 1;
    saveAgentDashboardFilters();
    loadAgentTicketReports(1);
});
document.getElementById('my-shop-cashier-filter').addEventListener('change', () => {
    saveAgentDashboardFilters();
    loadMyShop();
});
document.getElementById('my-shop-period').addEventListener('change', () => {
    updateMyShopDateControls();
    saveAgentDashboardFilters();
    loadMyShop();
});
['my-shop-from', 'my-shop-to'].forEach(id => {
    document.getElementById(id).addEventListener('change', () => {
        saveAgentDashboardFilters();
        loadMyShop();
    });
});
document.getElementById('my-shop-clear-filters').addEventListener('click', () => {
    document.getElementById('my-shop-cashier-filter').value = '';
    document.getElementById('my-shop-period').value = 'all';
    document.getElementById('my-shop-from').value = '';
    document.getElementById('my-shop-to').value = '';
    updateMyShopDateControls();
    saveAgentDashboardFilters();
    loadMyShop();
});
document.getElementById('refresh-wallet').addEventListener('click', loadWallet);
document.getElementById('refresh-agent-profits').addEventListener('click', loadAgentProfitSummary);
document.querySelectorAll('.finance-status-tab').forEach(button => {
    button.addEventListener('click', () => {
        activeFinanceStatus = button.dataset.statusFilter;
        saveAgentDashboardFilters();
        document.querySelectorAll('.finance-status-tab').forEach(tab => {
            const active = tab === button;
            tab.classList.toggle('active', active);
            tab.setAttribute('aria-selected', String(active));
        });
        financePage = 1;
        loadFinanceRequests();
    });
});

document.getElementById('finance-search').addEventListener('input', () => {
    saveAgentDashboardFilters();
    window.clearTimeout(financeSearchTimer);
    financeSearchTimer = window.setTimeout(() => {
        financePage = 1;
        loadFinanceRequests();
    }, 250);
});
document.getElementById('finance-type-filter').addEventListener('change', () => {
    financePage = 1;
    saveAgentDashboardFilters();
    loadFinanceRequests();
});
document.getElementById('finance-period').addEventListener('change', () => {
    updateFinanceDateControls();
    financePage = 1;
    saveAgentDashboardFilters();
    loadFinanceRequests();
});
['finance-from', 'finance-to'].forEach(id => {
    document.getElementById(id).addEventListener('change', () => {
        financePage = 1;
        saveAgentDashboardFilters();
        loadFinanceRequests();
    });
});

document.getElementById('finance-clear-filters').addEventListener('click', () => {
    document.getElementById('finance-search').value = '';
    document.getElementById('finance-type-filter').value = 'all';
    document.getElementById('finance-period').value = 'all';
    document.getElementById('finance-from').value = '';
    document.getElementById('finance-to').value = '';
    updateFinanceDateControls();
    activeFinanceStatus = 'all';
    document.querySelectorAll('.finance-status-tab').forEach(tab => {
        const active = tab.dataset.statusFilter === 'all';
        tab.classList.toggle('active', active);
        tab.setAttribute('aria-selected', String(active));
    });
    financePage = 1;
    saveAgentDashboardFilters();
    loadFinanceRequests();
});

document.getElementById('wallet-search').addEventListener('input', () => {
    saveAgentDashboardFilters();
    window.clearTimeout(walletSearchTimer);
    walletSearchTimer = window.setTimeout(() => {
        walletPage = 1;
        loadWallet();
    }, 250);
});
['wallet-type-filter', 'wallet-status-filter'].forEach(id => {
    document.getElementById(id).addEventListener('change', () => {
        walletPage = 1;
        saveAgentDashboardFilters();
        loadWallet();
    });
});
document.getElementById('wallet-period').addEventListener('change', () => {
    updateWalletDateControls();
    walletPage = 1;
    saveAgentDashboardFilters();
    loadWallet();
});
['wallet-from', 'wallet-to'].forEach(id => {
    document.getElementById(id).addEventListener('change', () => {
        walletPage = 1;
        saveAgentDashboardFilters();
        loadWallet();
    });
});
document.getElementById('wallet-clear-filters').addEventListener('click', () => {
    document.getElementById('wallet-search').value = '';
    document.getElementById('wallet-type-filter').value = '';
    document.getElementById('wallet-status-filter').value = '';
    document.getElementById('wallet-period').value = 'all';
    document.getElementById('wallet-from').value = '';
    document.getElementById('wallet-to').value = '';
    updateWalletDateControls();
    walletPage = 1;
    saveAgentDashboardFilters();
    loadWallet();
});

document.getElementById('wallet-request-type').addEventListener('change', event => {
    const withdraw = event.target.value === 'withdraw';
    const ownShopWithdrawal = withdraw && currentAgentRole === 'master_agent';
    document.getElementById('wallet-method-label-text').textContent =
        withdraw ? 'Withdrawal method' : 'Payment method';
    document.getElementById('wallet-reference-field').hidden = withdraw;
    document.getElementById('wallet-recipient-field').hidden = !withdraw || ownShopWithdrawal;
    document.getElementById('wallet-bank-name-field').hidden = !withdraw || ownShopWithdrawal;
    document.getElementById('wallet-account-holder-field').hidden = !withdraw || ownShopWithdrawal;
    document.getElementById('wallet-account-number-field').hidden = !withdraw || ownShopWithdrawal;
    document.getElementById('wallet-account-status').hidden = !withdraw || ownShopWithdrawal;
    document.getElementById('wallet-receipt-field').hidden = withdraw;
    const profitWithdrawalField = document.getElementById('wallet-profit-withdrawal-field');
    const profitWithdrawalInput = document.querySelector('#wallet-profit-withdrawal-field input');
    profitWithdrawalField.hidden = !withdraw || currentAgentRole === 'master_agent';
    profitWithdrawalInput.checked = withdraw && currentAgentRole !== 'master_agent';
    if (!withdraw) document.querySelector('#wallet-request-form input[name="amount"]').removeAttribute('max');
    document.querySelector('#wallet-reference-field input').required = !withdraw;
    document.getElementById('wallet-saved-account').required = withdraw && !ownShopWithdrawal;
    document.getElementById('wallet-receipt').disabled = withdraw;
    updateWalletProfitPayoutVisibility();
});
document.getElementById('wallet-request-type').dispatchEvent(new Event('change'));

function updateWalletProfitPayoutVisibility() {
    const withdraw = document.getElementById('wallet-request-type').value === 'withdraw';
    const useOwnShopPayout = currentAgentRole === 'master_agent' && withdraw;
    const recipientField = document.getElementById('wallet-profit-payout-recipient-field');
    const recipientSelect = document.getElementById('wallet-profit-payout-recipient');
    const submitButton = document.getElementById('wallet-request-submit-button');
    recipientField.hidden = !useOwnShopPayout;
    recipientSelect.required = useOwnShopPayout;
    submitButton.textContent = useOwnShopPayout ? 'Send to Own Shop for review' : 'Submit for review';
    if (useOwnShopPayout) loadProfitPayoutRecipients();
}

document.getElementById('wallet-saved-account').addEventListener('change', event => {
    const account = walletPayoutAccounts.find(item => String(item.id) === event.target.value);
    document.getElementById('wallet-bank-name').value = account ? account.bank_name : '';
    document.getElementById('wallet-account-holder').value = account ? account.account_holder : '';
    document.getElementById('wallet-account-number').value = account ? account.account_number : '';
});

const walletAccountModal = document.getElementById('walletAccountModal');
function closeWalletAccountModal() {
    walletAccountModal.hidden = true;
    document.body.classList.remove('receipt-modal-open');
}
document.getElementById('wallet-add-account').addEventListener('click', () => {
    document.getElementById('walletAccountStatus').textContent = '';
    walletAccountModal.hidden = false;
    document.body.classList.add('receipt-modal-open');
    document.getElementById('walletAccountBank').focus();
});
document.getElementById('walletAccountClose').addEventListener('click', closeWalletAccountModal);
document.getElementById('walletAccountCancel').addEventListener('click', closeWalletAccountModal);
walletAccountModal.addEventListener('click', event => {
    if (event.target === walletAccountModal) closeWalletAccountModal();
});
document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !walletAccountModal.hidden) closeWalletAccountModal();
});
document.getElementById('walletAccountForm').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const submit = form.querySelector('button[type="submit"]');
    const status = document.getElementById('walletAccountStatus');
    const values = Object.fromEntries(new FormData(form).entries());
    submit.disabled = true;
    status.textContent = 'Saving bank account…';
    try {
        const response = await fetch('/api/agent-portal/wallet/payout-accounts', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify(values)
        });
        const result = await response.json();
        if (!response.ok || !result.success || !result.account) {
            throw new Error(result.message || `Payout account save failed (${response.status})`);
        }
        const accountsLoaded = await loadWalletPayoutAccounts();
        const accountId = String(result.account.id);
        const accountSelect = document.getElementById('wallet-saved-account');
        if (!walletPayoutAccounts.some(account => String(account.id) === accountId)) {
            walletPayoutAccounts.push(result.account);
        }
        if (!Array.from(accountSelect.options).some(option => option.value === accountId)) {
            accountSelect.add(new Option(
                `${result.account.bank_name} · ${result.account.account_holder} · ${result.account.account_number}`,
                accountId
            ));
        }
        accountSelect.value = accountId;
        accountSelect.dispatchEvent(new Event('change'));
        form.reset();
        closeWalletAccountModal();
        document.getElementById('wallet-account-status').textContent = accountsLoaded
            ? result.message
            : `${result.message}. Saved, but the account list could not be refreshed. Refresh the wallet before submitting.`;
    } catch (error) {
        console.error('Could not save agent payout account:', error);
        status.textContent = `Could not save account: ${error.message}`;
    } finally {
        submit.disabled = false;
    }
});

document.getElementById('wallet-request-form').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const submit = form.querySelector('button[type="submit"]');
    const status = document.getElementById('wallet-status');
    const values = Object.fromEntries(new FormData(form).entries());
    values.amount = Number(values.amount);
    values.profitWithdrawal = currentAgentRole !== 'master_agent' && form.elements.profitWithdrawal.checked;
    const receiptFile = values.type === 'deposit' ? document.getElementById('wallet-receipt').files[0] : null;
    if (receiptFile) {
        if (!['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/bmp'].includes(receiptFile.type) || receiptFile.size > 1_500_000) {
            status.textContent = 'Choose a JPG, PNG, GIF, WEBP, or BMP receipt smaller than 1.5 MB.';
            return;
        }
        values.receipt = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(new Error('Could not read the receipt photo'));
            reader.readAsDataURL(receiptFile);
        }).catch(error => {
            status.textContent = error.message;
            return null;
        });
        if (receiptFile && !values.receipt) return;
    }
    submit.disabled = true;
    status.textContent = 'Submitting wallet request…';
    try {
        const useOwnShopPayout = values.type === 'withdraw' && currentAgentRole === 'master_agent';
        const endpoint = useOwnShopPayout
            ? '/api/agent-portal/profit-payout/requests'
            : '/api/agent-portal/wallet/requests';
        if (useOwnShopPayout) {
            values.ownShopId = Number(values.profitPayoutRecipientId);
            const recipientOption = document.getElementById('wallet-profit-payout-recipient').selectedOptions[0];
            const recipientName = recipientOption ? recipientOption.textContent : 'the selected Own Shop';
            const confirmed = typeof window.confirmAction === 'function'
                ? await window.confirmAction(`Send ${values.amount.toFixed(2)} ETB to ${recipientName}? The request reserves this amount until the Own Shop approves or rejects it.`, {
                    kind: 'primary',
                    confirmLabel: 'Confirm and send'
                })
                : window.confirm(`Send ${values.amount.toFixed(2)} ETB to ${recipientName}?`);
            if (!confirmed) {
                status.textContent = 'Sending cancelled. Confirm a recipient and amount to continue.';
                submit.disabled = false;
                return;
            }
            delete values.profitPayoutRecipientId;
            delete values.payoutAccountId;
            delete values.profitWithdrawal;
        }
        const response = await fetch(endpoint, {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify(values)
        });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || `Request failed (${response.status})`);
        form.reset();
        document.getElementById('wallet-receipt').value = '';
        document.getElementById('wallet-saved-account').dispatchEvent(new Event('change'));
        document.getElementById('wallet-request-type').dispatchEvent(new Event('change'));
        document.getElementById('wallet-profit-payout-recipient').value = '';
        status.textContent = result.message;
        walletPage = 1;
        await loadWallet();
    } catch (error) {
        console.error('Could not submit agent wallet request:', error);
        status.textContent = `Could not submit wallet request: ${error.message}`;
    } finally {
        submit.disabled = false;
    }
});

const sidebarToggle = document.getElementById('sidebar-toggle');
if (localStorage.getItem('agentSidebarCollapsed') === 'true') {
    document.body.classList.add('sidebar-collapsed');
    sidebarToggle.setAttribute('aria-label', 'Show sidebar');
    sidebarToggle.setAttribute('aria-expanded', 'false');
}
sidebarToggle.addEventListener('click', () => {
    const collapsed = document.body.classList.toggle('sidebar-collapsed');
    localStorage.setItem('agentSidebarCollapsed', String(collapsed));
    sidebarToggle.setAttribute('aria-label', collapsed ? 'Show sidebar' : 'Hide sidebar');
    sidebarToggle.setAttribute('aria-expanded', String(!collapsed));
});

document.getElementById('logout-button').addEventListener('click', async () => {
    const button = document.getElementById('logout-button');
    button.disabled = true;
    try {
        await updatePresence(false);
        const response = await fetch('/api/agent-portal/logout', {
            method: 'POST',
            credentials: 'same-origin'
        });
        const result = await response.json();
        if (!response.ok || !result.success) {
            throw new Error(result.message || 'Could not sign out');
        }
        window.location.replace('/agent/login.html');
    } catch (error) {
        console.error('Agent portal sign-out failed:', error);
        button.disabled = false;
        button.textContent = 'Sign out failed';
    }
});

loadAgentSession().catch(error => {
    console.error('Could not load the agent dashboard:', error);
    nameElement.textContent = 'Unavailable';
    financeStatus.textContent = `Could not load the agent workspace: ${error.message}`;
    financeRequests.replaceChildren();
});
