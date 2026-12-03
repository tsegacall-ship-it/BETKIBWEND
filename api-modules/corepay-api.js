const express = require('express');
const authToken = require('./auth-token');
const store = require('./corepay-store');
const { sendInlineFile } = require('./inline-file');
const paymentLimits = require('./payment-limits');
const merchantLimits = require('./merchant-limits');

const router = express.Router();
const ROOT_ROLES = new Set(['superroot', 'admin', 'finisher']);
const FINANCE_READ_ROLES = new Set(['superroot', 'admin', 'finance', 'finisher']);
const MAX_RECEIPT_BYTES = 1_500_000;

router.use(express.json({ limit: '2mb' }));

function verifyToken(token) {
    return new Promise(resolve => authToken.verify(token, (claims, error) => {
        resolve(error ? null : claims);
    }));
}

async function appUser(req, res) {
    const token = String(req.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
    const claims = await verifyToken(token);
    const userId = Number(claims && claims.uid);
    if (!claims || claims.scope !== 'app' || !Number.isSafeInteger(userId) || userId < 1) {
        res.status(401).json({ success: false, message: 'Sign in to continue' });
        return null;
    }
    const userResult = await store.db.query(`
        SELECT id, username, phone, balance FROM users
        WHERE id = $1::bigint AND COALESCE(status, 'active') = 'active'
    `, [userId]);
    const user = userResult.rows[0];
    if (!user) {
        res.status(403).json({ success: false, message: 'Active customer account not found' });
        return null;
    }
    return user;
}

async function optionalAppUser(req, res) {
    const token = String(req.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
    if (!token) return { id: null };
    const claims = await verifyToken(token);
    const userId = Number(claims && claims.uid);
    if (!claims || claims.scope !== 'app' || !Number.isSafeInteger(userId) || userId < 1) {
        res.status(401).json({ success: false, message: 'Sign in again to load your preferred agents' });
        return null;
    }
    const userResult = await store.db.query(`
        SELECT id FROM users
        WHERE id = $1::bigint AND COALESCE(status, 'active') = 'active'
    `, [userId]);
    const user = userResult.rows[0];
    if (!user) {
        res.status(403).json({ success: false, message: 'Active customer account not found' });
        return null;
    }
    return user;
}

async function rootAdmin(req, res, allowedRoles = ROOT_ROLES) {
    const cookie = (req.headers.cookie || '').split(';').map(part => part.trim())
        .find(part => part.startsWith('root_admin_session='));
    if (!cookie) {
        res.status(401).json({ success: false, message: 'Admin sign-in required' });
        return null;
    }
    let token;
    try {
        token = decodeURIComponent(cookie.slice('root_admin_session='.length));
    } catch (error) {
        res.status(401).json({ success: false, message: 'Invalid admin session' });
        return null;
    }
    const claims = await verifyToken(token);
    if (!claims || claims.scope !== 'root-admin' || !allowedRoles.has(claims.role)) {
        res.status(403).json({ success: false, message: 'Finance admin permission required' });
        return null;
    }
    return { username: claims.uname, role: claims.role };
}

function parseReceipt(value) {
    if (value == null || value === '') return { mime: null, data: null };
    if (typeof value !== 'string' || value.length > Math.ceil(MAX_RECEIPT_BYTES * 4 / 3) + 128) {
        throw new Error('Choose a JPG or PNG receipt smaller than 1.5 MB');
    }
    const match = value.match(/^data:(image\/(?:jpeg|png));base64,([A-Za-z0-9+/]+={0,2})$/);
    if (!match) throw new Error('Receipt must be a JPG or PNG image');
    const data = Buffer.from(match[2], 'base64');
    if (!data.length || data.length > MAX_RECEIPT_BYTES) throw new Error('Receipt must be smaller than 1.5 MB');
    const isJpeg = match[1] === 'image/jpeg' &&
        data[0] === 0xff && data[1] === 0xd8 && data[data.length - 2] === 0xff && data[data.length - 1] === 0xd9;
    const isPng = match[1] === 'image/png' &&
        data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    if (!isJpeg && !isPng) throw new Error('The uploaded image does not match its JPG or PNG file type');
    return { mime: match[1], data };
}

function validateId(value) {
    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function validateDateTime(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value)) return null;
    const parsed = Date.parse(`${value.replace(' ', 'T')}Z`);
    if (!Number.isFinite(parsed)) return null;
    return new Date(parsed).toISOString().slice(0, 19).replace('T', ' ') === value ? value : null;
}

router.get('/agents', async (req, res) => {
    try {
        const user = await optionalAppUser(req, res);
        if (!user) return;
        const agents = await store.getOnlineAgents(user.id);
        const cashierResult = await store.db.query(`SELECT id, owner_user_id, full_name, username
            FROM agent_cashiers WHERE status = 'active'
              AND corepay_enabled::text IN ('1', 'true')
            ORDER BY LOWER(full_name), id`);
        const cashierOptions = cashierResult.rows;
        await Promise.all(agents.map(async agent => {
            agent.paymentAccounts = await store.listAgentCorepayPaymentAccounts(agent.id);
            agent.cashierOptions = cashierOptions
                .filter(cashier => String(cashier.owner_user_id) === String(agent.id))
                .map(cashier => ({ id: cashier.id, full_name: cashier.full_name, username: cashier.username }));
        }));
        const onlineOwnShopOnly = req.query.recipientRule === 'online-own-shop';
        res.json({
            success: true,
            agents: onlineOwnShopOnly
                ? agents.filter(agent => agent.role === 'own_shop')
                : agents
        });
    } catch (error) {
        console.error('Could not load online COREPAY agents:', error.message);
        res.status(500).json({ success: false, message: 'Could not load online agents' });
    }
});

router.get('/merchant/availability', async (req, res) => {
    try {
        res.json({ success: true, available: await store.merchantRequestsAvailable() });
    } catch (error) {
        console.error('Could not check merchant request availability:', error.message);
        res.status(500).json({ success: false, message: 'Could not check Merchant ID availability.' });
    }
});

router.get('/wallet/balance', async (req, res) => {
    try {
        const user = await appUser(req, res);
        if (!user) return;
        res.set('Cache-Control', 'no-store');
        res.json({
            success: true,
            userId: user.id,
            balance: Number(user.balance) || 0
        });
    } catch (error) {
        console.error('Could not refresh customer wallet balance:', error.message);
        if (!res.headersSent) {
            res.status(500).json({ success: false, message: 'Could not refresh wallet balance' });
        }
    }
});

router.get('/merchant/lookup/:merchantId', async (req, res) => {
    try {
        res.set('Cache-Control', 'no-store');
        const user = await appUser(req, res);
        if (!user) return;
        const merchantId = String(req.params.merchantId || '');
        if (!/^\d{6}$/.test(merchantId)) {
            return res.status(400).json({ success: false, message: 'Enter a valid six-digit Merchant ID.' });
        }
        const merchant = await store.getMerchantById(merchantId);
        if (!merchant) {
            return res.status(404).json({ success: false, message: 'Merchant was not found or is not accepting requests.' });
        }
        const globalLimits = await paymentLimits.getWalletPaymentLimits();
        const applicableLimits = merchantLimits.getEffectiveMerchantLimits(globalLimits, {
            depositMinimum: merchant.merchant_deposit_min_amount == null ? null : Number(merchant.merchant_deposit_min_amount),
            depositMaximum: merchant.merchant_deposit_max_amount == null ? null : Number(merchant.merchant_deposit_max_amount),
            withdrawalMinimum: merchant.merchant_withdraw_min_amount == null ? null : Number(merchant.merchant_withdraw_min_amount),
            withdrawalMaximum: merchant.merchant_withdraw_max_amount == null ? null : Number(merchant.merchant_withdraw_max_amount)
        });
        res.json({
            success: true,
            merchant: {
                merchantId: merchant.merchant_id,
                fullname: merchant.fullname,
                username: merchant.username,
                phone: merchant.phone || '',
                role: merchant.role,
                depositEnabled: merchant.merchant_deposit_enabled === true,
                withdrawEnabled: merchant.merchant_withdraw_enabled === true,
                depositMinimum: applicableLimits.depositMinimum,
                depositMaximum: applicableLimits.depositMaximum,
                withdrawalMinimum: applicableLimits.withdrawalMinimum,
                withdrawalMaximum: applicableLimits.withdrawalMaximum
            }
        });
    } catch (error) {
        console.error('Could not look up merchant ID:', error.message);
        if (!res.headersSent) {
            res.status(500).json({ success: false, message: 'Could not verify this Merchant ID.' });
        }
    }
});

router.post('/merchant/requests', async (req, res) => {
    try {
        const user = await appUser(req, res);
        if (!user) return;
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const merchantId = typeof body.merchantId === 'string' ? body.merchantId.trim() : '';
        const type = body.type === 'deposit' || body.type === 'withdraw' ? body.type : '';
        const amount = Number(body.amount);
        if (!/^\d{6}$/.test(merchantId) || !type || !Number.isFinite(amount) ||
            amount <= 0 || !merchantLimits.hasAtMostTwoDecimalPlaces(amount)) {
            return res.status(400).json({ success: false, message: 'Enter a valid Merchant ID, request type, and amount.' });
        }
        const globalLimits = await paymentLimits.getWalletPaymentLimits();
        const amountLimitError = await paymentLimits.walletAmountLimitMessage(type, amount, globalLimits);
        if (amountLimitError) return res.status(400).json({ success: false, message: amountLimitError });
        const merchant = await store.getMerchantById(merchantId);
        if (!merchant) {
            return res.status(404).json({ success: false, message: 'Merchant was not found or is not accepting requests.' });
        }
        const applicableLimits = merchantLimits.getEffectiveMerchantLimits(globalLimits, {
            depositMinimum: merchant.merchant_deposit_min_amount == null ? null : Number(merchant.merchant_deposit_min_amount),
            depositMaximum: merchant.merchant_deposit_max_amount == null ? null : Number(merchant.merchant_deposit_max_amount),
            withdrawalMinimum: merchant.merchant_withdraw_min_amount == null ? null : Number(merchant.merchant_withdraw_min_amount),
            withdrawalMaximum: merchant.merchant_withdraw_max_amount == null ? null : Number(merchant.merchant_withdraw_max_amount)
        });
        const merchantLimitError = merchantLimits.amountLimitMessage(type, amount, applicableLimits);
        if (merchantLimitError) return res.status(400).json({ success: false, message: merchantLimitError });
        if (type === 'withdraw' && amount > (Number(user.balance) || 0)) {
            return res.status(409).json({
                success: false,
                code: 'INSUFFICIENT_USER_BALANCE',
                message: 'Your wallet balance is not enough for this withdrawal. Add funds or choose a smaller amount.'
            });
        }
        const requestId = await store.createMerchantRequest({
            userId: user.id,
            merchantId,
            type,
            amount,
            globalLimits
        });
        res.status(201).json({
            success: true,
            requestId,
            message: 'Merchant request sent for review.'
        });
    } catch (error) {
        if (error.status && error.status < 500) {
            return res.status(error.status).json({
                success: false,
                ...(error.code ? { code: error.code } : {}),
                message: error.message
            });
        }
        console.error('Could not submit merchant wallet request:', error.message);
        if (!res.headersSent) {
            res.status(500).json({ success: false, message: 'Could not submit the merchant request.' });
        }
    }
});

router.get('/my-requests', async (req, res) => {
    const user = await appUser(req, res);
    if (!user) return;
    try {
        const page = Number(req.query.page || 1);
        const limit = Number(req.query.limit || 10);
        const safePage = Number.isSafeInteger(page) && page > 0 ? page : 1;
        const safeLimit = Number.isSafeInteger(limit) && limit > 0 ? Math.min(limit, 50) : 10;
        const result = await store.listCustomerRequests(user.id, { page: safePage, limit: safeLimit });
        res.json({
            success: true,
            requests: result.requests,
            total: result.total,
            page: result.page,
            totalPages: result.totalPages,
            limit: result.limit
        });
    } catch (error) {
        console.error('Could not load customer COREPAY requests:', error.message);
        res.status(500).json({ success: false, message: 'Could not load your COREPAY requests' });
    }
});

router.get('/requests/:id/messages', async (req, res) => {
    const user = await appUser(req, res);
    if (!user) return;
    const id = validateId(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: 'Invalid COREPAY request ID' });
    try {
        const request = await store.getRequestParticipants(id);
        if (!request || Number(request.user_id) !== Number(user.id)) {
            return res.status(404).json({ success: false, message: 'COREPAY request not found' });
        }
        const messages = (await store.listRequestMessages(id, 'customer', user.id)).map(message => ({
            ...message,
            sender_name: message.sender_role === 'agent'
                ? 'COREPAY Agent'
                : message.sender_role === 'root' ? 'COREPAY Support' : 'You'
        }));
        res.json({ success: true, messages });
    } catch (error) {
        console.error('Could not load customer COREPAY conversation:', error.message);
        res.status(500).json({ success: false, message: 'Could not load request messages' });
    }
});

router.post('/requests/:id/messages', async (req, res) => {
    const user = await appUser(req, res);
    if (!user) return;
    const id = validateId(req.params.id);
    const recipientRole = req.body && req.body.recipientRole;
    const message = typeof (req.body && req.body.message) === 'string' ? req.body.message.trim().slice(0, 1000) : '';
    if (!id || !message || !['agent', 'root'].includes(recipientRole)) {
        return res.status(400).json({ success: false, message: 'Choose a recipient and enter a message' });
    }
    try {
        const request = await store.getRequestParticipants(id);
        if (!request || Number(request.user_id) !== Number(user.id)) {
            return res.status(404).json({ success: false, message: 'COREPAY request not found' });
        }
        const sent = await store.addRequestMessage({
            requestId: id,
            senderRole: 'customer',
            senderId: user.id,
            senderName: user.username,
            recipientRole,
            recipientId: recipientRole === 'agent' ? Number(request.agent_id) : null,
            message
        });
        res.status(201).json({ success: true, message: 'Message sent', sent });
    } catch (error) {
        console.error('Could not send customer COREPAY message:', error.message);
        res.status(500).json({ success: false, message: error.message || 'Could not send message' });
    }
});

router.post('/requests', async (req, res) => {
    const user = await appUser(req, res);
    if (!user) return;
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const type = body.type === 'deposit' || body.type === 'withdraw' ? body.type : '';
    const amount = Number(body.amount);
    const agentId = validateId(body.agentId);
    const paymentAccountId = validateId(body.paymentAccountId);
    const cashierId = body.cashierId == null || body.cashierId === '' ? null : validateId(body.cashierId);
    const onlineOwnShopOnly = body.recipientRule === 'online-own-shop';
    const bankName = typeof body.bankName === 'string' ? body.bankName.trim().slice(0, 80) : '';
    const accountNumber = typeof body.accountNumber === 'string' ? body.accountNumber.trim().slice(0, 80) : '';
    const accountHolder = typeof body.accountHolder === 'string' ? body.accountHolder.trim().slice(0, 100) : '';
    const transactionId = type === 'deposit' && typeof body.transactionId === 'string'
        ? body.transactionId.trim().slice(0, 120)
        : '';
    if (!type || !paymentAccountId || !agentId || (body.cashierId != null && body.cashierId !== '' && !cashierId) ||
        !Number.isFinite(amount) ||
        Math.round(amount * 100) !== amount * 100) {
        return res.status(400).json({ success: false, message: 'Choose a saved recipient payment account and enter a valid request amount.' });
    }
    let amountLimitError;
    try {
        amountLimitError = await paymentLimits.walletAmountLimitMessage(type, amount);
    } catch (error) {
        console.error('Could not validate COREPAY amount limits:', error.message);
        return res.status(500).json({ success: false, message: 'Could not validate COREPAY payment limits. Please try again.' });
    }
    if (amountLimitError) {
        return res.status(400).json({ success: false, message: amountLimitError });
    }
    if (type === 'withdraw' && (!bankName || !accountNumber || !accountHolder)) {
        return res.status(400).json({ success: false, message: 'Enter the bank or wallet name, account or wallet number, and account holder name for your withdrawal' });
    }
    const profitSettings = await store.getAgentProfitSettings(agentId);
    const profitPercent = type === 'withdraw'
        ? profitSettings.withdrawProfitPercent
        : profitSettings.customerDepositProfitPercent;
    const profitAmount = Math.round((amount * profitPercent / 100) * 100) / 100;
    if (type === 'withdraw' && amount > (Number(user.balance) || 0)) {
        return res.status(400).json({ success: false, message: 'Withdrawal amount is greater than your available balance' });
    }
    const selectedAgent = (await store.getOnlineAgents(user.id)).find(agent => Number(agent.id) === agentId);
    if (onlineOwnShopOnly && (!selectedAgent || selectedAgent.role !== 'own_shop')) {
        return res.status(409).json({ success: false, message: 'Choose the Own Shop recipient and refresh the list before continuing.' });
    }
    if (!selectedAgent || (!selectedAgent.is_online && selectedAgent.role !== 'own_shop')) {
        return res.status(409).json({ success: false, message: 'That recipient is no longer available for your account. Refresh the recipient list and choose another.' });
    }
    const paymentAccount = await store.getAgentCorepayPaymentAccount(paymentAccountId, agentId);
    if (!paymentAccount) {
        return res.status(409).json({ success: false, message: 'That payment account is no longer available. Refresh the recipient list and choose another account.' });
    }
    if (cashierId) {
        const cashierResult = await store.db.query(`SELECT id FROM agent_cashiers
            WHERE id = $1::bigint AND owner_user_id = $2::bigint AND status = 'active'
              AND corepay_enabled::text IN ('1', 'true')`,
        [cashierId, agentId]);
        const cashier = cashierResult.rows[0];
        if (!cashier) {
            return res.status(409).json({ success: false, message: 'That cashier is no longer available for COREPAY. Refresh the recipient list and choose another.' });
        }
    }
    const method = paymentAccount.provider === 'bank' ? 'cbe' : paymentAccount.provider;
    let receipt = { mime: null, data: null };
    if (type === 'deposit') {
        try {
            receipt = parseReceipt(body.receipt);
        } catch (error) {
            return res.status(400).json({ success: false, message: error.message });
        }
        if (!receipt.data) {
            return res.status(400).json({ success: false, message: 'Upload a JPG or PNG receipt before sending the request.' });
        }
    }
    try {
        const requestId = await store.createRequest({
            userId: user.id,
            agentId,
            cashierId,
            type,
            method,
            amount,
            recipientAccount: '',
            transactionId,
            receiptMime: receipt.mime,
            receiptData: receipt.data,
            profitPercent,
            profitAmount,
            bankName: type === 'deposit' ? paymentAccount.bank_name : bankName,
            accountNumber: type === 'deposit' ? paymentAccount.account_number : accountNumber,
            accountHolder: type === 'deposit' ? paymentAccount.account_holder : accountHolder
        });
        res.status(201).json({ success: true, requestId, message: 'COREPAY request sent to the online agent' });
    } catch (error) {
        console.error('Could not create COREPAY request:', error.message);
        res.status(500).json({ success: false, message: 'Could not submit the COREPAY request' });
    }
});

router.get('/admin/requests', async (req, res) => {
    const admin = await rootAdmin(req, res, FINANCE_READ_ROLES);
    if (!admin) return;
    try {
        const pageValue = Number(req.query.page || 1);
        const pageSize = 20;
        const page = Number.isSafeInteger(pageValue) && pageValue > 0 ? pageValue : null;
        const from = req.query.from == null ? null : validateDateTime(req.query.from);
        const to = req.query.to == null ? null : validateDateTime(req.query.to);
        const agentId = req.query.agentId == null || req.query.agentId === '' ? null : validateId(req.query.agentId);
        if (!page || (req.query.from != null && !from) || (req.query.to != null && !to) ||
            (req.query.agentId != null && req.query.agentId !== '' && !agentId) ||
            (from && to && Date.parse(`${to.replace(' ', 'T')}Z`) <= Date.parse(`${from.replace(' ', 'T')}Z`))) {
            return res.status(400).json({ success: false, message: 'Invalid COREPAY page or date range' });
        }
        const total = await store.countRequests({ from, to, agentId });
        const totalPages = Math.ceil(total / pageSize);
        const safePage = Math.min(page, Math.max(totalPages, 1));
        const requests = await store.listRequests({
            from,
            to,
            agentId,
            limit: pageSize,
            offset: (safePage - 1) * pageSize
        });
        const summaryResult = await store.db.query(`
            SELECT
                SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
                SUM(CASE WHEN status = 'accepted' THEN 1 ELSE 0 END) AS accepted,
                SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS rejected,
                COALESCE(SUM(amount), 0) AS totalAmount
            FROM corepay_requests
            WHERE ($1::bigint IS NULL OR agent_id = $1::bigint)
              AND ($2::timestamptz IS NULL OR created_at >= $2::timestamptz)
              AND ($3::timestamptz IS NULL OR created_at < $3::timestamptz)
        `, [agentId, from, to]);
        const summary = summaryResult.rows[0];
        res.json({ success: true, requests, summary, pagination: { page: safePage, pageSize, total, totalPages } });
    } catch (error) {
        console.error('Could not load COREPAY finance requests:', error.message);
        res.status(500).json({ success: false, message: 'Could not load COREPAY requests' });
    }
});

router.get('/requests/:id/receipt', async (req, res) => {
    const id = validateId(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: 'Invalid request ID' });
    const authorization = String(req.get('authorization') || '');
    let customer = null;
    if (/^Bearer\s+/i.test(authorization)) {
        customer = await appUser(req, res);
        if (!customer) return;
    } else {
        const admin = await rootAdmin(req, res, FINANCE_READ_ROLES);
        if (!admin) return;
    }
    try {
        if (customer) {
            const requestResult = await store.db.query('SELECT user_id FROM corepay_requests WHERE id = $1::bigint', [id]);
            const request = requestResult.rows[0];
            if (!request || String(request.user_id) !== String(customer.id)) {
                return res.status(404).json({ success: false, message: 'Receipt not found' });
            }
        }
        const receipt = await store.getReceipt(id);
        if (!receipt || !receipt.receipt_data) return res.status(404).json({ success: false, message: 'No receipt was attached' });
        sendInlineFile(res, receipt.receipt_mime, receipt.receipt_data);
    } catch (error) {
        console.error('Could not load COREPAY receipt:', error.message);
        res.status(500).json({ success: false, message: 'Could not load receipt' });
    }
});

router.get('/admin/requests/:id/messages', async (req, res) => {
    const admin = await rootAdmin(req, res);
    if (!admin) return;
    const id = validateId(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: 'Invalid COREPAY request ID' });
    try {
        if (!await store.getRequestParticipants(id)) return res.status(404).json({ success: false, message: 'COREPAY request not found' });
        res.json({ success: true, messages: await store.listRequestMessages(id, 'root') });
    } catch (error) {
        console.error('Could not load Root COREPAY conversation:', error.message);
        res.status(500).json({ success: false, message: 'Could not load request messages' });
    }
});

router.post('/admin/requests/:id/messages', async (req, res) => {
    const admin = await rootAdmin(req, res);
    if (!admin) return;
    const id = validateId(req.params.id);
    const recipientRole = req.body && req.body.recipientRole;
    const message = typeof (req.body && req.body.message) === 'string' ? req.body.message.trim().slice(0, 1000) : '';
    if (!id || !message || !['agent', 'customer'].includes(recipientRole)) {
        return res.status(400).json({ success: false, message: 'Choose an agent or customer and enter a message' });
    }
    try {
        const request = await store.getRequestParticipants(id);
        if (!request) return res.status(404).json({ success: false, message: 'COREPAY request not found' });
        const sent = await store.addRequestMessage({
            requestId: id,
            senderRole: 'root',
            senderName: admin.username,
            recipientRole,
            recipientId: recipientRole === 'agent' ? Number(request.agent_id) : Number(request.user_id),
            message
        });
        res.status(201).json({ success: true, message: 'Message sent', sent });
    } catch (error) {
        console.error('Could not send Root COREPAY message:', error.message);
        res.status(500).json({ success: false, message: error.message || 'Could not send message' });
    }
});

router.post('/admin/requests/:id/refill', async (req, res) => {
    const admin = await rootAdmin(req, res);
    if (!admin) return;
    const id = validateId(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: 'Invalid COREPAY request ID' });
    const reason = typeof (req.body && req.body.reason) === 'string'
        ? req.body.reason.trim()
        : '';
    if (!reason || reason.length > 500) {
        return res.status(400).json({ success: false, message: 'Enter a refill reason of 1–500 characters' });
    }
    try {
        const refund = await store.refundAcceptedWithdrawal(id, admin, reason);
        res.json({
            success: true,
            refund,
            message: `Customer refunded ${refund.refundedAmount.toFixed(2)} ETB; agent withdrawal proceeds reversed ${refund.reversedAgentTransfer.toFixed(2)} ETB; agent profit reversed ${refund.reversedProfit.toFixed(2)} ETB. Reason: ${refund.reason}`
        });
    } catch (error) {
        const status = /not found/i.test(error.message) ? 404 : /already|only accepted|insufficient|changed/i.test(error.message) ? 409 : 500;
        if (status === 500) console.error('Could not refill COREPAY withdrawal:', error.message);
        res.status(status).json({ success: false, message: error.message || 'Could not refill this withdrawal' });
    }
});

router.post('/admin/requests/:id/finance-message', async (req, res) => {
    const admin = await rootAdmin(req, res);
    if (!admin) return;
    const id = validateId(req.params.id);
    const message = typeof (req.body && req.body.message) === 'string' ? req.body.message.trim().slice(0, 1000) : '';
    if (!id || !message) return res.status(400).json({ success: false, message: 'Enter a message for the assigned agent' });
    try {
        if (!await store.updateFinanceMessage(id, message)) {
            return res.status(404).json({ success: false, message: 'COREPAY request not found' });
        }
        res.json({ success: true, message: 'Message sent to the assigned agent' });
    } catch (error) {
        console.error('Could not send COREPAY Finance message to agent:', error.message);
        res.status(500).json({ success: false, message: 'Could not send message to the agent' });
    }
});

router.get('/admin/agent-profit-settings/:agentId', async (req, res) => {
    const admin = await rootAdmin(req, res);
    if (!admin) return;
    const agentId = validateId(req.params.agentId);
    if (!agentId) return res.status(400).json({ success: false, message: 'Invalid agent account ID' });
    try {
        const accountResult = await store.db.query(`SELECT id FROM users
            WHERE id = $1::bigint AND role IN ('master_agent', 'own_shop')`, [agentId]);
        const account = accountResult.rows[0];
        if (!account) return res.status(404).json({ success: false, message: 'Agent account not found' });
        res.json({ success: true, settings: await store.getAgentProfitSettings(agentId) });
    } catch (error) {
        console.error('Could not load agent profit settings:', error.message);
        res.status(500).json({ success: false, message: 'Could not load agent profit settings' });
    }
});

router.put('/admin/agent-profit-settings/:agentId', async (req, res) => {
    const admin = await rootAdmin(req, res);
    if (!admin) return;
    const agentId = validateId(req.params.agentId);
    const depositProfitPercent = req.body && req.body.depositProfitPercent;
    const withdrawProfitPercent = req.body && req.body.withdrawProfitPercent;
    const merchantDepositProfitPercent = req.body && req.body.merchantDepositProfitPercent;
    const merchantWithdrawProfitPercent = req.body && req.body.merchantWithdrawProfitPercent;
    const customerDepositProfitPercent = req.body && req.body.customerDepositProfitPercent;
    const validPercent = value => Number.isFinite(value) && value >= 0 && value <= 100 &&
        Math.abs(value * 100 - Math.round(value * 100)) < 1e-8;
    if (!agentId || !validPercent(depositProfitPercent) || !validPercent(withdrawProfitPercent) ||
        (customerDepositProfitPercent != null && !validPercent(customerDepositProfitPercent)) ||
        (merchantDepositProfitPercent != null && !validPercent(merchantDepositProfitPercent)) ||
        (merchantWithdrawProfitPercent != null && !validPercent(merchantWithdrawProfitPercent))) {
        return res.status(400).json({ success: false, message: 'Enter valid deposit and withdrawal percentages from 0% to 100%, with up to 2 decimal places' });
    }
    try {
        const accountResult = await store.db.query(`SELECT id FROM users
            WHERE id = $1::bigint AND role IN ('master_agent', 'own_shop')`, [agentId]);
        const account = accountResult.rows[0];
        if (!account) return res.status(404).json({ success: false, message: 'Agent account not found' });
        const settings = await store.setAgentProfitSettings(
            agentId, depositProfitPercent, withdrawProfitPercent, admin.username,
            merchantDepositProfitPercent, merchantWithdrawProfitPercent, customerDepositProfitPercent
        );
        res.json({ success: true, settings, message: 'Agent profit percentages saved' });
    } catch (error) {
        console.error('Could not save agent profit settings:', error.message);
        res.status(500).json({ success: false, message: 'Could not save agent profit settings' });
    }
});

router.put('/admin/agent-merchant-profit-settings/:agentId', async (req, res) => {
    const admin = await rootAdmin(req, res);
    if (!admin) return;
    const agentId = validateId(req.params.agentId);
    const body = req.body || {};
    const merchantDepositProfitPercent = body.merchantDepositProfitPercent;
    const merchantWithdrawProfitPercent = body.merchantWithdrawProfitPercent;
    const validPercent = value => typeof value === 'number' && Number.isFinite(value) &&
        value >= 0 && value <= 100 && Math.abs(value * 100 - Math.round(value * 100)) < 1e-8;
    if (!agentId || !validPercent(merchantDepositProfitPercent) || !validPercent(merchantWithdrawProfitPercent)) {
        return res.status(400).json({
            success: false,
            message: 'Enter Merchant ID deposit and withdrawal profit percentages from 0% to 100%, with up to 2 decimal places'
        });
    }
    try {
        const accountResult = await store.db.query(`SELECT id FROM users
            WHERE id = $1::bigint AND role IN ('master_agent', 'own_shop')`, [agentId]);
        if (!accountResult.rows[0]) {
            return res.status(404).json({ success: false, message: 'Agent account not found' });
        }
        const settings = await store.setAgentMerchantProfitSettings(
            agentId, merchantDepositProfitPercent, merchantWithdrawProfitPercent, admin.username
        );
        res.json({ success: true, settings, message: 'Merchant ID customer transfer profit settings saved' });
    } catch (error) {
        console.error('Could not save Merchant ID profit settings:', error.message);
        res.status(500).json({ success: false, message: 'Could not save Merchant ID profit settings' });
    }
});

router.post('/admin/requests/:id/message', async (req, res) => {
    const admin = await rootAdmin(req, res);
    if (!admin) return;
    const id = validateId(req.params.id);
    const message = typeof (req.body && req.body.message) === 'string' ? req.body.message.trim().slice(0, 1000) : '';
    if (!id || !message) return res.status(400).json({ success: false, message: 'Enter a message' });
    try {
        if (!await store.updateMessage(id, null, message)) return res.status(404).json({ success: false, message: 'COREPAY request not found' });
        res.json({ success: true, message: 'Finance message saved' });
    } catch (error) {
        console.error('Could not save COREPAY Finance message:', error.message);
        res.status(500).json({ success: false, message: 'Could not save message' });
    }
});

router.delete('/admin/requests/:id', async (req, res) => {
    const admin = await rootAdmin(req, res);
    if (!admin) return;
    const id = validateId(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: 'Invalid request ID' });
    try {
        if (!await store.deleteRequest(id, null)) {
            return res.status(409).json({ success: false, message: 'Only pending or rejected requests can be deleted' });
        }
        res.json({ success: true, message: 'COREPAY request deleted' });
    } catch (error) {
        console.error('Could not delete COREPAY Finance request:', error.message);
        res.status(500).json({ success: false, message: 'Could not delete request' });
    }
});

router.get('/admin/agent-profit-settings/:agentId', async (req, res) => {
    const admin = await rootAdmin(req, res);
    if (!admin) return;
    const agentId = validateId(req.params.agentId);
    if (!agentId) return res.status(400).json({ success: false, message: 'Invalid agent account ID' });
    try {
        const accountResult = await store.db.query(`SELECT id FROM users
            WHERE id = $1::bigint AND role IN ('master_agent', 'own_shop')`, [agentId]);
        const account = accountResult.rows[0];
        if (!account) return res.status(404).json({ success: false, message: 'Agent account not found' });
        res.json({ success: true, settings: await store.getAgentProfitSettings(agentId) });
    } catch (error) {
        console.error('Could not load agent profit settings:', error.message);
        res.status(500).json({ success: false, message: 'Could not load agent profit settings' });
    }
});

router.put('/admin/agent-profit-settings/:agentId', async (req, res) => {
    const admin = await rootAdmin(req, res);
    if (!admin) return;
    const agentId = validateId(req.params.agentId);
    const depositProfitPercent = req.body && req.body.depositProfitPercent;
    const withdrawProfitPercent = req.body && req.body.withdrawProfitPercent;
    const merchantDepositProfitPercent = req.body && req.body.merchantDepositProfitPercent;
    const merchantWithdrawProfitPercent = req.body && req.body.merchantWithdrawProfitPercent;
    const customerDepositProfitPercent = req.body && req.body.customerDepositProfitPercent;
    const validPercent = value => typeof value === 'number' && Number.isFinite(value) &&
        value >= 0 && value <= 100 && Math.abs(value * 100 - Math.round(value * 100)) < 1e-8;
    if (!agentId || !validPercent(depositProfitPercent) || !validPercent(withdrawProfitPercent) ||
        (customerDepositProfitPercent != null && !validPercent(customerDepositProfitPercent)) ||
        (merchantDepositProfitPercent != null && !validPercent(merchantDepositProfitPercent)) ||
        (merchantWithdrawProfitPercent != null && !validPercent(merchantWithdrawProfitPercent))) {
        return res.status(400).json({
            success: false,
            message: 'Enter valid deposit and withdrawal percentages from 0% to 100%, with up to 2 decimal places'
        });
    }
    try {
        const accountResult = await store.db.query(`SELECT id FROM users
            WHERE id = $1::bigint AND role IN ('master_agent', 'own_shop')`, [agentId]);
        const account = accountResult.rows[0];
        if (!account) return res.status(404).json({ success: false, message: 'Agent account not found' });
        const settings = await store.setAgentProfitSettings(
            agentId, depositProfitPercent, withdrawProfitPercent, admin.username,
            merchantDepositProfitPercent, merchantWithdrawProfitPercent, customerDepositProfitPercent
        );
        res.json({ success: true, settings, message: 'Agent profit percentages saved' });
    } catch (error) {
        console.error('Could not save agent profit settings:', error.message);
        res.status(500).json({ success: false, message: 'Could not save agent profit settings' });
    }
});

router.get('/admin/agent-wallet-requests', async (req, res) => {
    const admin = await rootAdmin(req, res, FINANCE_READ_ROLES);
    if (!admin) return;
    try {
        const paginated = req.query.page != null;
        const pageValue = Number(req.query.page || 1);
        const pageSize = 20;
        const page = Number.isSafeInteger(pageValue) && pageValue > 0 ? pageValue : null;
        const from = req.query.from == null || req.query.from === '' ? null : validateDateTime(req.query.from);
        const to = req.query.to == null || req.query.to === '' ? null : validateDateTime(req.query.to);
        const agentId = req.query.agentId == null || req.query.agentId === '' ? null : validateId(req.query.agentId);
        const search = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 100) : '';
        const type = ['deposit', 'withdraw'].includes(req.query.type) ? req.query.type : '';
        const status = ['pending', 'accepted', 'rejected'].includes(req.query.status) ? req.query.status : '';
        if (!page || (req.query.from != null && req.query.from !== '' && !from) ||
            (req.query.to != null && req.query.to !== '' && !to) ||
            (req.query.agentId != null && req.query.agentId !== '' && !agentId) ||
            (req.query.type != null && req.query.type !== '' && !['deposit', 'withdraw'].includes(req.query.type)) ||
            (req.query.status != null && req.query.status !== '' && !['pending', 'accepted', 'rejected'].includes(req.query.status)) ||
            (from && to && Date.parse(`${to.replace(' ', 'T')}Z`) <= Date.parse(`${from.replace(' ', 'T')}Z`))) {
            return res.status(400).json({ success: false, message: 'Invalid wallet request filters' });
        }
        const filters = { from, to, agentId, search, type, status };
        const total = await store.countAgentWalletRequests(filters);
        const summary = await store.getAgentWalletRequestSummary(filters);
        if (!paginated) {
            return res.json({
                success: true,
                requests: await store.listAgentWalletRequests(null, { ...filters, limit: 500 }),
                summary
            });
        }
        const totalPages = Math.ceil(total / pageSize);
        const safePage = Math.min(page, Math.max(totalPages, 1));
        const requests = await store.listAgentWalletRequests(null, {
            ...filters,
            limit: pageSize,
            offset: (safePage - 1) * pageSize
        });
        res.json({
            success: true,
            requests,
            summary,
            pagination: { page: safePage, pageSize, total, totalPages }
        });
    } catch (error) {
        console.error('Could not load agent wallet requests:', error.message);
        res.status(500).json({ success: false, message: 'Could not load agent wallet requests' });
    }
});

router.get('/admin/agent-wallet-requests/:id/receipt', async (req, res) => {
    const admin = await rootAdmin(req, res, FINANCE_READ_ROLES);
    if (!admin) return;
    const id = validateId(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: 'Invalid wallet request ID' });
    try {
        const receipt = await store.getAgentWalletReceipt(id);
        if (!receipt || !receipt.receipt_data) return res.status(404).json({ success: false, message: 'No receipt was attached' });
        sendInlineFile(res, receipt.receipt_mime, receipt.receipt_data);
    } catch (error) {
        console.error('Could not load agent wallet receipt:', error.message);
        res.status(500).json({ success: false, message: 'Could not load wallet receipt' });
    }
});

router.post('/admin/agent-wallet-requests/:id/review', async (req, res) => {
    const admin = await rootAdmin(req, res);
    if (!admin) return;
    const id = validateId(req.params.id);
    const decision = req.body && req.body.decision;
    const message = typeof (req.body && req.body.message) === 'string'
        ? req.body.message.trim().slice(0, 1000)
        : '';
    if (!id || !['accept', 'reject'].includes(decision)) {
        return res.status(400).json({ success: false, message: 'Choose a valid wallet request and decision' });
    }
    try {
        const request = await store.reviewAgentWalletRequest(id, admin, decision, message);
        res.json({
            success: true,
            request,
            message: `Agent wallet request ${request.status}`
        });
    } catch (error) {
        const status = /not found/i.test(error.message) ? 404 : /already|balance|profit|choose|changed|must be approved through the selected Own Shop/i.test(error.message) ? 409 : 500;
        if (status === 500) console.error('Could not review agent wallet request:', error.message);
        res.status(status).json({ success: false, message: error.message || 'Could not review wallet request' });
    }
});

router.delete('/admin/agent-wallet-requests/:id', async (req, res) => {
    const admin = await rootAdmin(req, res);
    if (!admin) return;
    const id = validateId(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: 'Invalid wallet request ID' });
    try {
        if (!await store.deleteAgentWalletRequest(id)) {
            return res.status(409).json({ success: false, message: 'Only pending or rejected wallet requests can be deleted' });
        }
        res.json({ success: true, message: 'Agent wallet request deleted' });
    } catch (error) {
        console.error('Could not delete agent wallet request:', error.message);
        res.status(500).json({ success: false, message: 'Could not delete wallet request' });
    }
});

module.exports = router;
