const crypto = require('crypto');
const { pool } = require('../database/db');

function toPostgresSql(sql) {
    let index = 0;
    return sql.replace(/\?/g, () => `$${++index}`);
}

async function query(sql, params = []) {
    return pool.query(sql, params);
}

async function one(sql, params = []) {
    const result = await query(sql, params);
    return result.rows[0] || undefined;
}

async function all(sql, params = []) {
    const result = await query(sql, params);
    return result.rows;
}

async function run(sql, params = []) {
    const result = await query(sql, params);
    return {
        changes: result.rowCount,
        id: result.rows && result.rows[0] ? result.rows[0].id : undefined,
        rows: result.rows
    };
}

async function tableColumns(tableName) {
    const result = await pool.query(
        `SELECT column_name
         FROM information_schema.columns
         WHERE table_schema = current_schema() AND table_name = $1
         ORDER BY ordinal_position`,
        [tableName]
    );
    return new Set(result.rows.map(row => row.column_name));
}

async function addColumnIfMissing(tableName, columnName, definition) {
    const columns = await tableColumns(tableName);
    if (!columns.has(columnName)) {
        await pool.query(`ALTER TABLE ${tableName} ADD COLUMN IF NOT EXISTS ${columnName} ${definition}`);
    }
}

async function assignMerchantId(userId) {
    for (let attempt = 0; attempt < 100; attempt += 1) {
        const merchantId = String(crypto.randomInt(100000, 1000000));
        try {
            const result = await pool.query(`UPDATE users SET merchant_id = $1::text
                WHERE id = $2::bigint AND role IN ('master_agent', 'own_shop')
                  AND merchant_id IS NULL RETURNING merchant_id`, [merchantId, userId]);
            if (result.rows[0]) return result.rows[0].merchant_id;
            const existing = await pool.query('SELECT merchant_id FROM users WHERE id = $1::bigint', [userId]);
            if (existing.rows[0] && existing.rows[0].merchant_id) return existing.rows[0].merchant_id;
        } catch (error) {
            if (error.code !== '23505') throw error;
        }
    }
    throw new Error(`Could not assign a unique merchant ID to agent ${userId}`);
}

async function initialize() {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS fund_pool (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            balance REAL NOT NULL DEFAULT 0,
            updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
        );
        INSERT INTO fund_pool (id, balance) VALUES (1, 0)
        ON CONFLICT (id) DO NOTHING;
        CREATE TABLE IF NOT EXISTS fund_ledger (
            id SERIAL PRIMARY KEY,
            user_id BIGINT,
            amount REAL NOT NULL,
            pool_balance_after REAL,
            kind TEXT NOT NULL,
            ref_table TEXT,
            ref_id BIGINT,
            note TEXT,
            created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS corepay_agent_presence (
            agent_id BIGINT PRIMARY KEY,
            last_seen TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS agent_corepay_payment_accounts (
            id SERIAL PRIMARY KEY,
            agent_id BIGINT NOT NULL,
            provider TEXT NOT NULL CHECK(provider IN ('telebirr', 'ebirr', 'cbe', 'bank')),
            bank_name TEXT NOT NULL DEFAULT '',
            account_holder TEXT NOT NULL,
            account_number TEXT NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(agent_id, provider, bank_name, account_holder, account_number)
        );
        CREATE TABLE IF NOT EXISTS corepay_requests (
            id SERIAL PRIMARY KEY,
            user_id BIGINT NOT NULL,
            agent_id BIGINT NOT NULL,
            cashier_id BIGINT,
            type TEXT NOT NULL CHECK(type IN ('deposit', 'withdraw')),
            amount REAL NOT NULL,
            method TEXT NOT NULL CHECK(method IN ('telebirr', 'cbe', 'ebirr')),
            recipient_account TEXT NOT NULL DEFAULT '',
            transaction_id TEXT NOT NULL DEFAULT '',
            receipt_mime TEXT,
            receipt_data BYTEA,
            status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'accepted', 'rejected')),
            agent_message TEXT NOT NULL DEFAULT '',
            reviewed_by TEXT NOT NULL DEFAULT '',
            created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS agent_wallet_requests (
            id SERIAL PRIMARY KEY,
            agent_id BIGINT NOT NULL,
            type TEXT NOT NULL CHECK(type IN ('deposit', 'withdraw')),
            amount REAL NOT NULL,
            method TEXT NOT NULL CHECK(method IN ('telebirr', 'cbe', 'ebirr')),
            transaction_id TEXT NOT NULL DEFAULT '',
            recipient_account TEXT NOT NULL DEFAULT '',
            bank_name TEXT NOT NULL DEFAULT '',
            account_holder TEXT NOT NULL DEFAULT '',
            receipt_mime TEXT,
            receipt_data BYTEA,
            agent_message TEXT NOT NULL DEFAULT '',
            status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'accepted', 'rejected')),
            reviewed_by TEXT NOT NULL DEFAULT '',
            review_message TEXT NOT NULL DEFAULT '',
            profit_withdrawal BOOLEAN NOT NULL DEFAULT FALSE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS merchant_wallet_requests (
            id BIGSERIAL PRIMARY KEY,
            agent_id BIGINT NOT NULL,
            customer_id BIGINT NOT NULL,
            merchant_id TEXT NOT NULL CHECK (merchant_id ~ '^[0-9]{6}$'),
            type TEXT NOT NULL CHECK (type IN ('deposit', 'withdraw')),
            amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
            status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
            reviewed_by TEXT NOT NULL DEFAULT '',
            customer_balance_before NUMERIC(12,2),
            customer_balance_after NUMERIC(12,2),
            agent_balance_before NUMERIC(12,2),
            agent_balance_after NUMERIC(12,2),
            profit_percent NUMERIC(5,2) NOT NULL DEFAULT 0,
            profit_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
            profit_settled BOOLEAN,
            created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS agent_wallet_payout_accounts (
            id SERIAL PRIMARY KEY,
            agent_id BIGINT NOT NULL,
            bank_name TEXT NOT NULL,
            account_holder TEXT NOT NULL,
            account_number TEXT NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(agent_id, bank_name, account_holder, account_number)
        );
        CREATE TABLE IF NOT EXISTS agent_profit_payout_requests (
            id BIGSERIAL PRIMARY KEY,
            agent_id BIGINT NOT NULL,
            own_shop_id BIGINT NOT NULL,
            amount NUMERIC(12,2) NOT NULL CHECK(amount > 0),
            method TEXT NOT NULL CHECK(method IN ('telebirr', 'cbe', 'ebirr', 'bank')),
            bank_name TEXT NOT NULL DEFAULT '',
            account_holder TEXT NOT NULL DEFAULT '',
            account_number TEXT NOT NULL DEFAULT '',
            status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'accepted', 'rejected')),
            reviewed_by TEXT NOT NULL DEFAULT '',
            review_message TEXT NOT NULL DEFAULT '',
            balance_before NUMERIC(12,2),
            balance_after NUMERIC(12,2),
            own_shop_balance_before NUMERIC(12,2),
            own_shop_balance_after NUMERIC(12,2),
            created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS agent_profit_settings (
            agent_id BIGINT PRIMARY KEY,
            deposit_profit_percent REAL NOT NULL DEFAULT 0,
            corepay_customer_deposit_profit_percent NUMERIC(5,2) NOT NULL DEFAULT 0,
            withdraw_profit_percent REAL NOT NULL DEFAULT 0,
            merchant_deposit_profit_percent NUMERIC(5,2) NOT NULL DEFAULT 0,
            merchant_withdraw_profit_percent NUMERIC(5,2) NOT NULL DEFAULT 0,
            updated_by TEXT NOT NULL DEFAULT '',
            updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS corepay_request_messages (
            id SERIAL PRIMARY KEY,
            request_id BIGINT NOT NULL,
            sender_role TEXT NOT NULL CHECK(sender_role IN ('root', 'agent', 'customer')),
            sender_id BIGINT,
            sender_name TEXT NOT NULL,
            recipient_role TEXT NOT NULL CHECK(recipient_role IN ('root', 'agent', 'customer')),
            recipient_id BIGINT,
            message TEXT NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
    `);

    await pool.query(`
        ALTER TABLE agent_profit_payout_requests
        DROP CONSTRAINT IF EXISTS agent_profit_payout_requests_method_check;
        ALTER TABLE agent_profit_payout_requests
        ADD CONSTRAINT agent_profit_payout_requests_method_check
        CHECK (method IN ('telebirr', 'cbe', 'ebirr', 'bank'));
    `);

    await pool.query('CREATE INDEX IF NOT EXISTS idx_corepay_request_messages_request ON corepay_request_messages(request_id, created_at, id)');
    await pool.query('CREATE INDEX IF NOT EXISTS idx_agent_wallet_requests_status ON agent_wallet_requests(status, created_at)');
    await pool.query('CREATE INDEX IF NOT EXISTS idx_agent_wallet_requests_agent_status ON agent_wallet_requests(agent_id, status, created_at)');
    await pool.query('CREATE INDEX IF NOT EXISTS idx_corepay_requests_agent_status ON corepay_requests(agent_id, status, created_at)');
    await pool.query('CREATE INDEX IF NOT EXISTS idx_corepay_requests_status ON corepay_requests(status, created_at)');
    await pool.query('CREATE INDEX IF NOT EXISTS idx_corepay_requests_cashier_status ON corepay_requests(cashier_id, status, created_at)');
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_agent_profit_payout_agent_status
        ON agent_profit_payout_requests(agent_id, status, created_at DESC, id DESC)`);
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_agent_profit_payout_own_shop_status
        ON agent_profit_payout_requests(own_shop_id, status, created_at DESC, id DESC)`);

    await addColumnIfMissing('agent_wallet_requests', 'receipt_mime', 'TEXT');
    await addColumnIfMissing('agent_wallet_requests', 'receipt_data', 'BYTEA');
    await addColumnIfMissing('agent_wallet_requests', 'bank_name', "TEXT NOT NULL DEFAULT ''");
    await addColumnIfMissing('agent_wallet_requests', 'account_holder', "TEXT NOT NULL DEFAULT ''");
    await addColumnIfMissing('agent_wallet_requests', 'agent_message', "TEXT NOT NULL DEFAULT ''");
    await addColumnIfMissing('agent_wallet_requests', 'profit_percent', 'REAL NOT NULL DEFAULT 0');
    await addColumnIfMissing('agent_wallet_requests', 'profit_amount', 'REAL NOT NULL DEFAULT 0');
    await addColumnIfMissing('agent_wallet_requests', 'profit_snapshot', 'INTEGER NOT NULL DEFAULT 0');
    await addColumnIfMissing('agent_profit_payout_requests', 'own_shop_balance_before', 'NUMERIC(12,2)');
    await addColumnIfMissing('agent_profit_payout_requests', 'own_shop_balance_after', 'NUMERIC(12,2)');

    await addColumnIfMissing('corepay_requests', 'bank_name', "TEXT NOT NULL DEFAULT ''");
    await addColumnIfMissing('corepay_requests', 'account_holder', "TEXT NOT NULL DEFAULT ''");
    await addColumnIfMissing('corepay_requests', 'account_number', "TEXT NOT NULL DEFAULT ''");
    await addColumnIfMissing('corepay_requests', 'cashier_id', 'INTEGER');
    await addColumnIfMissing('corepay_requests', 'refunded_at', 'TIMESTAMPTZ');
    await addColumnIfMissing('corepay_requests', 'refund_reason', "TEXT NOT NULL DEFAULT ''");
    await addColumnIfMissing('corepay_requests', 'agent_transfer_amount', 'REAL NOT NULL DEFAULT 0');
    await addColumnIfMissing('corepay_requests', 'agent_wallet_transfer_applied', 'BOOLEAN NOT NULL DEFAULT FALSE');
    await addColumnIfMissing('corepay_requests', 'agent_withdrawal_debit_applied', 'BOOLEAN NOT NULL DEFAULT FALSE');
    await addColumnIfMissing('corepay_requests', 'finance_message', "TEXT NOT NULL DEFAULT ''");
    await addColumnIfMissing('corepay_requests', 'profit_percent', 'REAL NOT NULL DEFAULT 0');
    await addColumnIfMissing('corepay_requests', 'profit_amount', 'REAL NOT NULL DEFAULT 0');
    await addColumnIfMissing('corepay_requests', 'profit_snapshot', 'INTEGER NOT NULL DEFAULT 0');
    await addColumnIfMissing('corepay_requests', 'profit_settled', 'BOOLEAN');
    await addColumnIfMissing('merchant_wallet_requests', 'profit_percent', 'NUMERIC(5,2) NOT NULL DEFAULT 0');
    await addColumnIfMissing('merchant_wallet_requests', 'profit_amount', 'NUMERIC(12,2) NOT NULL DEFAULT 0');
    await addColumnIfMissing('merchant_wallet_requests', 'profit_settled', 'BOOLEAN');
    await addColumnIfMissing('agent_profit_settings', 'merchant_deposit_profit_percent', 'NUMERIC(5,2) NOT NULL DEFAULT 0');
    await addColumnIfMissing('agent_profit_settings', 'merchant_withdraw_profit_percent', 'NUMERIC(5,2) NOT NULL DEFAULT 0');
    await addColumnIfMissing('agent_profit_settings', 'corepay_customer_deposit_profit_percent', 'NUMERIC(5,2) NOT NULL DEFAULT 0');
    await pool.query(`UPDATE merchant_wallet_requests
        SET profit_settled = TRUE
        WHERE status = 'accepted' AND profit_settled IS NULL`);
    await addColumnIfMissing('users', 'corepay_visible', 'BOOLEAN NOT NULL DEFAULT TRUE');
    await addColumnIfMissing('users', 'merchant_id', 'TEXT');
    await addColumnIfMissing('users', 'merchant_access_enabled', 'BOOLEAN NOT NULL DEFAULT FALSE');
    await addColumnIfMissing('users', 'merchant_deposit_enabled', 'BOOLEAN NOT NULL DEFAULT TRUE');
    await addColumnIfMissing('users', 'merchant_withdraw_enabled', 'BOOLEAN NOT NULL DEFAULT TRUE');
    await addColumnIfMissing('users', 'merchant_deposit_min_amount', 'NUMERIC(12,2)');
    await addColumnIfMissing('users', 'merchant_deposit_max_amount', 'NUMERIC(12,2)');
    await addColumnIfMissing('users', 'merchant_withdraw_min_amount', 'NUMERIC(12,2)');
    await addColumnIfMissing('users', 'merchant_withdraw_max_amount', 'NUMERIC(12,2)');
    await pool.query(`CREATE UNIQUE INDEX IF NOT EXISTS idx_users_merchant_id_unique
        ON users(merchant_id) WHERE merchant_id IS NOT NULL`);
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_merchant_wallet_requests_agent_status
        ON merchant_wallet_requests(agent_id, status, created_at DESC, id DESC)`);
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_merchant_wallet_requests_customer
        ON merchant_wallet_requests(customer_id, created_at DESC, id DESC)`);

    const unassignedAgents = await pool.query(`SELECT id FROM users
        WHERE role IN ('master_agent', 'own_shop') AND merchant_id IS NULL ORDER BY id`);
    for (const agent of unassignedAgents.rows) {
        await assignMerchantId(agent.id);
    }
}

const ready = initialize().catch(error => {
    console.error('[COREPAY] PostgreSQL initialization failed:', error.message);
});

// PostgreSQL compatibility surface for callers that import the store's db export.
const db = pool;
function normalizePreparedArgs(args) {
    const callback = typeof args[args.length - 1] === 'function' ? args.pop() : null;
    if (args.length === 1 && Array.isArray(args[0])) args = args[0];
    return { params: args, callback };
}

async function getMerchantById(merchantId) {
    await ready;
    const result = await pool.query(`SELECT id, merchant_id, fullname, username, phone, role,
            COALESCE(merchant_deposit_enabled, TRUE) AS merchant_deposit_enabled,
            COALESCE(merchant_withdraw_enabled, TRUE) AS merchant_withdraw_enabled,
            merchant_deposit_min_amount, merchant_deposit_max_amount,
            merchant_withdraw_min_amount, merchant_withdraw_max_amount
        FROM users
        WHERE merchant_id = $1::text AND role IN ('master_agent', 'own_shop')
          AND COALESCE(status, 'active') = 'active'
          AND merchant_access_enabled = TRUE
          AND (COALESCE(merchant_deposit_enabled, TRUE) = TRUE
               OR COALESCE(merchant_withdraw_enabled, TRUE) = TRUE)`, [merchantId]);
    return result.rows[0] || null;
}

async function merchantRequestsAvailable() {
    await ready;
    const result = await pool.query(`SELECT EXISTS (
        SELECT 1 FROM users
        WHERE role IN ('master_agent', 'own_shop')
          AND COALESCE(status, 'active') = 'active'
          AND COALESCE(merchant_access_enabled, FALSE) = TRUE
          AND (COALESCE(merchant_deposit_enabled, TRUE) = TRUE
               OR COALESCE(merchant_withdraw_enabled, TRUE) = TRUE)
    ) AS available`);
    return result.rows[0].available === true;
}

async function ensureMerchantIdForOwner(userId) {
    await ready;
    const result = await pool.query(`SELECT merchant_id FROM users
        WHERE id = $1::bigint AND role IN ('master_agent', 'own_shop')`, [userId]);
    if (!result.rows[0]) return null;
    return result.rows[0].merchant_id || assignMerchantId(userId);
}

async function createMerchantRequest({ userId, merchantId, type, amount, globalLimits }) {
    await ready;
    const paymentLimits = require('./payment-limits');
    const merchantLimits = require('./merchant-limits');
    const client = await pool.connect();
    let transactionStarted = false;
    try {
        await client.query('BEGIN');
        transactionStarted = true;
        const ownerResult = await client.query(`SELECT owner.id, owner.merchant_id, owner.balance,
                merchant_deposit_min_amount, merchant_deposit_max_amount,
                merchant_withdraw_min_amount, merchant_withdraw_max_amount,
                CASE WHEN $2::text = 'deposit'
                     THEN COALESCE(settings.merchant_deposit_profit_percent, 0)
                     ELSE COALESCE(settings.merchant_withdraw_profit_percent, 0)
                END AS profit_percent
            FROM users owner
            LEFT JOIN agent_profit_settings settings ON settings.agent_id = owner.id
            WHERE owner.merchant_id = $1::text
              AND owner.role IN ('master_agent', 'own_shop')
              AND COALESCE(owner.status, 'active') = 'active'
              AND owner.merchant_access_enabled = TRUE
              AND (($2::text = 'deposit' AND COALESCE(owner.merchant_deposit_enabled, TRUE) = TRUE)
                   OR ($2::text = 'withdraw' AND COALESCE(owner.merchant_withdraw_enabled, TRUE) = TRUE))
              AND owner.id <> $3::bigint
            FOR UPDATE OF owner`, [merchantId, type, userId]);
        const owner = ownerResult.rows[0];
        if (!owner) {
            throw Object.assign(new Error('That merchant is unavailable or has disabled merchant requests.'), { status: 404 });
        }
        const applicableLimits = merchantLimits.getEffectiveMerchantLimits(globalLimits, {
            depositMinimum: owner.merchant_deposit_min_amount == null ? null : Number(owner.merchant_deposit_min_amount),
            depositMaximum: owner.merchant_deposit_max_amount == null ? null : Number(owner.merchant_deposit_max_amount),
            withdrawalMinimum: owner.merchant_withdraw_min_amount == null ? null : Number(owner.merchant_withdraw_min_amount),
            withdrawalMaximum: owner.merchant_withdraw_max_amount == null ? null : Number(owner.merchant_withdraw_max_amount)
        });
        const amountError = (await paymentLimits.walletAmountLimitMessage(type, Number(amount), applicableLimits)) ||
            merchantLimits.amountLimitMessage(type, Number(amount), applicableLimits);
        if (amountError) {
            throw Object.assign(new Error(amountError), { status: 400, code: 'MERCHANT_AMOUNT_OUT_OF_RANGE' });
        }
        const agentBalance = Number(owner.balance);
        if (type === 'deposit' && (!Number.isFinite(agentBalance) || agentBalance < Number(amount))) {
            throw Object.assign(new Error(
                'The agent cash amount is not sufficient to complete this customer deposit. Please ask the agent to add funds or use another agent.'
            ), { status: 409, code: 'INSUFFICIENT_MERCHANT_BALANCE' });
        }
        const result = await client.query(`INSERT INTO merchant_wallet_requests
            (agent_id, customer_id, merchant_id, type, amount, profit_percent, profit_amount)
            VALUES ($1::bigint, $2::bigint, $3::text, $4::text, $5::numeric, $6::numeric,
                    ROUND($5::numeric * $6::numeric / 100, 2))
            RETURNING id`, [owner.id, userId, owner.merchant_id, type, amount, owner.profit_percent]);
        await client.query('COMMIT');
        transactionStarted = false;
        return result.rows[0].id;
    } catch (error) {
        if (transactionStarted) {
            try {
                await client.query('ROLLBACK');
            } catch (rollbackError) {
                console.error('Merchant request creation rollback failed:', rollbackError.message);
            }
        }
        throw error;
    } finally {
        client.release();
    }
}

async function listMerchantRequests(agentId, { page = 1, pageSize = 20, status = 'all', type = 'all' } = {}) {
    await ready;
    const conditions = ['r.agent_id = $1::bigint'];
    const params = [agentId];
    if (['pending', 'accepted', 'rejected'].includes(status)) {
        params.push(status);
        conditions.push(`r.status = $${params.length}::text`);
    }
    if (['deposit', 'withdraw'].includes(type)) {
        params.push(type);
        conditions.push(`r.type = $${params.length}::text`);
    }
    const where = conditions.join(' AND ');
    const totalResult = await pool.query(`SELECT COUNT(*) AS count
        FROM merchant_wallet_requests r WHERE ${where}`, params);
    const total = Number(totalResult.rows[0] && totalResult.rows[0].count) || 0;
    const totalPages = Math.ceil(total / pageSize);
    const safePage = Math.min(page, Math.max(totalPages, 1));
    const limitIndex = params.length + 1;
    const offsetIndex = params.length + 2;
    const result = await pool.query(`SELECT r.id, r.agent_id, r.customer_id, r.merchant_id, r.type,
            r.amount, r.status, r.reviewed_by, r.customer_balance_before, r.customer_balance_after,
            r.agent_balance_before, r.agent_balance_after, r.profit_percent, r.profit_amount, r.profit_settled,
            r.created_at, r.updated_at,
            customer.fullname AS customer_fullname, customer.username AS customer_username,
            customer.phone AS customer_phone
        FROM merchant_wallet_requests r
        JOIN users customer ON customer.id = r.customer_id
        WHERE ${where}
        ORDER BY r.created_at DESC, r.id DESC
        LIMIT $${limitIndex}::integer OFFSET $${offsetIndex}::integer`,
    [...params, pageSize, (safePage - 1) * pageSize]);
    return { requests: result.rows, total, page: safePage, pageSize, totalPages };
}

async function reviewMerchantRequest(id, agentId, decision, reviewer) {
    await ready;
    if (!['accept', 'reject'].includes(decision)) {
        throw Object.assign(new Error('Choose accept or reject'), { status: 400 });
    }
    const client = await pool.connect();
    let transactionStarted = false;
    try {
        await client.query('BEGIN');
        transactionStarted = true;
        const requestResult = await client.query(`SELECT * FROM merchant_wallet_requests
            WHERE id = $1::bigint AND agent_id = $2::bigint FOR UPDATE`, [id, agentId]);
        const request = requestResult.rows[0];
        if (!request) throw Object.assign(new Error('Merchant request not found'), { status: 404 });
        if (request.status !== 'pending') {
            throw Object.assign(new Error(`This merchant request has already been ${request.status}`), { status: 409 });
        }

        let balanceChanges = {
            customerBefore: null,
            customerAfter: null,
            agentBefore: null,
            agentAfter: null
        };
        let profitSettled = null;
        if (decision === 'accept') {
            const lockedUsers = await client.query(`SELECT id, balance FROM users
                WHERE id IN ($1::bigint, $2::bigint)
                ORDER BY id FOR UPDATE`, [request.customer_id, request.agent_id]);
            const balances = new Map(lockedUsers.rows.map(user => [String(user.id), Number(user.balance) || 0]));
            if (balances.size !== 2) throw new Error('Customer or merchant account no longer exists');
            const customerBefore = balances.get(String(request.customer_id));
            const agentBefore = balances.get(String(request.agent_id));
            const amount = Number(request.amount);
            const profitAmount = Math.round((Number(request.profit_amount) || 0) * 100) / 100;
            profitSettled = profitAmount <= 0;
            if (request.type === 'deposit' && agentBefore < amount) {
                throw Object.assign(new Error(
                    'The agent cash amount is not sufficient to complete this customer deposit. Please ask the agent to add funds or use another agent.'
                ), { status: 409 });
            }
            if (request.type === 'withdraw' && customerBefore < amount) {
                throw Object.assign(new Error('The customer balance is no longer sufficient for this withdrawal'), { status: 409 });
            }
            const customerAfter = Math.round((customerBefore + (request.type === 'deposit' ? amount : -amount)) * 100) / 100;
            let poolBalanceAfter = null;
            if (profitAmount > 0) {
                const poolResult = await client.query('SELECT balance FROM fund_pool WHERE id = 1 FOR UPDATE');
                if (!poolResult.rows[0]) {
                    throw Object.assign(new Error('The platform fund pool is unavailable'), { status: 503 });
                }
                const poolBalance = Number(poolResult.rows[0].balance);
                if (!Number.isFinite(poolBalance)) {
                    throw Object.assign(new Error('The platform fund pool balance is invalid'), { status: 503 });
                }
                if (poolBalance >= profitAmount) {
                    poolBalanceAfter = Math.round((poolBalance - profitAmount) * 100) / 100;
                    await client.query(`UPDATE fund_pool
                        SET balance = $1::numeric, updated_at = CURRENT_TIMESTAMP
                        WHERE id = 1`, [poolBalanceAfter]);
                    await client.query(`INSERT INTO fund_ledger
                        (user_id, amount, pool_balance_after, kind, ref_table, ref_id, note)
                        VALUES ($1::bigint, $2::numeric, $3::numeric, 'merchant_agent_profit',
                                'merchant_wallet_requests', $4::bigint, $5::text)`,
                    [request.agent_id, -profitAmount, poolBalanceAfter, request.id,
                        `Merchant ID ${request.type} profit at ${Number(request.profit_percent) || 0}%`]);
                    profitSettled = true;
                }
            }
            const agentAfter = Math.round((agentBefore + (request.type === 'deposit' ? -amount : amount) +
                (profitSettled ? profitAmount : 0)) * 100) / 100;
            await client.query(`UPDATE users SET balance = $1::numeric, updated_at = CURRENT_TIMESTAMP
                WHERE id = $2::bigint`, [customerAfter, request.customer_id]);
            await client.query(`UPDATE users SET balance = $1::numeric, updated_at = CURRENT_TIMESTAMP
                WHERE id = $2::bigint`, [agentAfter, request.agent_id]);
            balanceChanges = { customerBefore, customerAfter, agentBefore, agentAfter };
        }

        const status = decision === 'accept' ? 'accepted' : 'rejected';
        const updated = await client.query(`UPDATE merchant_wallet_requests
            SET status = $1::text, reviewed_by = $2::text,
                customer_balance_before = $3::numeric, customer_balance_after = $4::numeric,
                agent_balance_before = $5::numeric, agent_balance_after = $6::numeric,
                profit_settled = CASE WHEN $1::text = 'accepted' THEN $9::boolean ELSE profit_settled END,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $7::bigint AND agent_id = $8::bigint AND status = 'pending'
            RETURNING id, type, amount, profit_percent, profit_amount, profit_settled, status, reviewed_by, updated_at`,
        [status, reviewer, balanceChanges.customerBefore, balanceChanges.customerAfter,
            balanceChanges.agentBefore, balanceChanges.agentAfter, id, agentId, profitSettled]);
        if (!updated.rows[0]) throw Object.assign(new Error('Merchant request changed while being reviewed'), { status: 409 });
        await client.query('COMMIT');
        transactionStarted = false;
        return updated.rows[0];
    } catch (error) {
        if (transactionStarted) {
            try {
                await client.query('ROLLBACK');
            } catch (rollbackError) {
                console.error('Merchant request review rollback failed:', rollbackError.message);
            }
        }
        throw error;
    } finally {
        client.release();
    }
}

async function settlePendingMerchantProfits() {
    await ready;
    const client = await pool.connect();
    let transactionStarted = false;
    try {
        await client.query('BEGIN');
        transactionStarted = true;
        const pendingResult = await client.query(`SELECT id, agent_id, type, profit_percent, profit_amount
            FROM merchant_wallet_requests
            WHERE status = 'accepted' AND profit_settled = FALSE AND profit_amount > 0
            ORDER BY created_at, id
            FOR UPDATE SKIP LOCKED`);
        if (!pendingResult.rows.length) {
            await client.query('COMMIT');
            transactionStarted = false;
            return { settledCount: 0, settledAmount: 0 };
        }

        const agentIds = [...new Set(pendingResult.rows.map(request => String(request.agent_id)))];
        const agentsResult = await client.query(`SELECT id, balance FROM users
            WHERE id = ANY($1::bigint[]) ORDER BY id FOR UPDATE`, [agentIds]);
        const agents = new Map(agentsResult.rows.map(agent => [
            String(agent.id),
            {
                balance: Number(agent.balance) || 0,
                originalBalance: Number(agent.balance) || 0
            }
        ]));
        if (agents.size !== agentIds.length) throw new Error('An agent account for pending Merchant ID profit no longer exists');

        const poolResult = await client.query('SELECT balance FROM fund_pool WHERE id = 1 FOR UPDATE');
        const poolBalance = Number(poolResult.rows[0] && poolResult.rows[0].balance);
        if (!Number.isFinite(poolBalance)) throw new Error('The platform fund pool balance is unavailable or invalid');
        let remainingPoolBalance = poolBalance;
        let settledAmount = 0;
        let settledCount = 0;

        for (const request of pendingResult.rows) {
            const profitAmount = Math.round((Number(request.profit_amount) || 0) * 100) / 100;
            if (profitAmount <= 0) continue;

            remainingPoolBalance = Math.round((remainingPoolBalance - profitAmount) * 100) / 100;
            const agent = agents.get(String(request.agent_id));
            agent.balance = Math.round((agent.balance + profitAmount) * 100) / 100;
            settledAmount = Math.round((settledAmount + profitAmount) * 100) / 100;
            settledCount += 1;

            await client.query(`INSERT INTO fund_ledger
                (user_id, amount, pool_balance_after, kind, ref_table, ref_id, note)
                VALUES ($1::bigint, $2::numeric, $3::numeric, 'merchant_agent_profit',
                        'merchant_wallet_requests', $4::bigint, $5::text)`,
            [request.agent_id, -profitAmount, remainingPoolBalance, request.id,
                `Deferred Merchant ID ${request.type} profit at ${Number(request.profit_percent) || 0}%`]);
            await client.query(`UPDATE merchant_wallet_requests
                SET profit_settled = TRUE, updated_at = CURRENT_TIMESTAMP
                WHERE id = $1::bigint AND status = 'accepted' AND profit_settled = FALSE`,
            [request.id]);
        }

        if (settledCount > 0) {
            for (const [agentId, agent] of agents) {
                if (agent.balance !== agent.originalBalance) {
                    await client.query(`UPDATE users SET balance = $1::numeric, updated_at = CURRENT_TIMESTAMP
                        WHERE id = $2::bigint`, [agent.balance, agentId]);
                }
            }
            await client.query(`UPDATE fund_pool SET balance = $1::numeric, updated_at = CURRENT_TIMESTAMP
                WHERE id = 1`, [remainingPoolBalance]);
        }

        await client.query('COMMIT');
        transactionStarted = false;
        return { settledCount, settledAmount };
    } catch (error) {
        if (transactionStarted) {
            try {
                await client.query('ROLLBACK');
            } catch (rollbackError) {
                console.error('Deferred Merchant ID profit settlement rollback failed:', rollbackError.message);
            }
        }
        throw error;
    } finally {
        client.release();
    }
}

async function settlePendingCorepayDepositProfits() {
    await ready;
    const client = await pool.connect();
    let transactionStarted = false;
    try {
        await client.query('BEGIN');
        transactionStarted = true;
        const pendingResult = await client.query(`SELECT id, agent_id, profit_percent, profit_amount
            FROM corepay_requests
            WHERE type = 'deposit' AND status = 'accepted'
              AND profit_settled = FALSE AND profit_amount > 0
            ORDER BY created_at, id
            FOR UPDATE SKIP LOCKED`);
        if (!pendingResult.rows.length) {
            await client.query('COMMIT');
            transactionStarted = false;
            return { settledCount: 0, settledAmount: 0 };
        }

        const agentIds = [...new Set(pendingResult.rows.map(request => String(request.agent_id)))];
        const agentsResult = await client.query(`SELECT id, balance FROM users
            WHERE id = ANY($1::bigint[]) ORDER BY id FOR UPDATE`, [agentIds]);
        const agents = new Map(agentsResult.rows.map(agent => [
            String(agent.id),
            { balance: Number(agent.balance) || 0, originalBalance: Number(agent.balance) || 0 }
        ]));
        if (agents.size !== agentIds.length) throw new Error('An agent account for pending COREPAY deposit profit no longer exists');

        const poolResult = await client.query('SELECT balance FROM fund_pool WHERE id = 1 FOR UPDATE');
        const poolBalance = Number(poolResult.rows[0] && poolResult.rows[0].balance);
        if (!Number.isFinite(poolBalance)) throw new Error('The platform fund pool balance is unavailable or invalid');
        let remainingPoolBalance = poolBalance;
        let settledAmount = 0;
        let settledCount = 0;

        for (const request of pendingResult.rows) {
            const profitAmount = Math.round((Number(request.profit_amount) || 0) * 100) / 100;
            if (profitAmount <= 0 || remainingPoolBalance < profitAmount) continue;

            remainingPoolBalance = Math.round((remainingPoolBalance - profitAmount) * 100) / 100;
            const agent = agents.get(String(request.agent_id));
            agent.balance = Math.round((agent.balance + profitAmount) * 100) / 100;
            settledAmount = Math.round((settledAmount + profitAmount) * 100) / 100;
            settledCount += 1;

            await client.query(`INSERT INTO fund_ledger
                (user_id, amount, pool_balance_after, kind, ref_table, ref_id, note)
                VALUES ($1::bigint, $2::numeric, $3::numeric, 'corepay_agent_profit',
                        'corepay_requests', $4::bigint, $5::text)`,
            [request.agent_id, -profitAmount, remainingPoolBalance, request.id,
                `COREPAY customer deposit profit at ${Number(request.profit_percent) || 0}%`]);
            await client.query(`UPDATE corepay_requests
                SET profit_settled = TRUE, updated_at = CURRENT_TIMESTAMP
                WHERE id = $1::bigint AND status = 'accepted' AND profit_settled = FALSE`,
            [request.id]);
        }

        if (settledCount > 0) {
            for (const [agentId, agent] of agents) {
                if (agent.balance !== agent.originalBalance) {
                    await client.query(`UPDATE users SET balance = $1::numeric, updated_at = CURRENT_TIMESTAMP
                        WHERE id = $2::bigint`, [agent.balance, agentId]);
                }
            }
            await client.query(`UPDATE fund_pool SET balance = $1::numeric, updated_at = CURRENT_TIMESTAMP
                WHERE id = 1`, [remainingPoolBalance]);
        }

        await client.query('COMMIT');
        transactionStarted = false;
        return { settledCount, settledAmount };
    } catch (error) {
        if (transactionStarted) {
            try {
                await client.query('ROLLBACK');
            } catch (rollbackError) {
                console.error('Deferred COREPAY deposit profit settlement rollback failed:', rollbackError.message);
            }
        }
        throw error;
    } finally {
        client.release();
    }
}

async function getOnlineAgents(customerId = null) {
    await ready;
    const result = await pool.query(`
        SELECT u.id, u.role,
               CASE WHEN u.id = customer.parent_agent_id THEN TRUE ELSE FALSE END AS is_parent,
               CASE WHEN p.agent_id IS NOT NULL THEN TRUE ELSE FALSE END AS is_online,
               COUNT(r.id) AS pending_count
        FROM users u
        LEFT JOIN users customer ON customer.id = $1::bigint
        LEFT JOIN corepay_agent_presence p
          ON p.agent_id = u.id AND p.last_seen >= NOW() - INTERVAL '75 seconds'
        LEFT JOIN corepay_requests r ON r.agent_id = u.id AND r.status = 'pending'
        WHERE u.role IN ('master_agent', 'own_shop')
          AND COALESCE(u.status, 'active') = 'active'
          AND COALESCE(u.corepay_visible, TRUE) = TRUE
          AND EXISTS (SELECT 1 FROM agent_corepay_payment_accounts a WHERE a.agent_id = u.id)
        GROUP BY u.id, u.role, customer.parent_agent_id, p.agent_id
        ORDER BY is_parent DESC, is_online DESC, pending_count ASC, u.id ASC
    `, [customerId || null]);
    return result.rows;
}

async function listAgentCorepayPaymentAccounts(agentId) {
    await ready;
    return all(
        `SELECT id, provider, bank_name, account_holder, account_number
         FROM agent_corepay_payment_accounts
        WHERE agent_id = $1::bigint ORDER BY created_at, id`,
        [agentId]
    );
}

async function getAgentCorepayPaymentAccount(id, agentId) {
    await ready;
    return one(
        `SELECT id, provider, bank_name, account_holder, account_number
         FROM agent_corepay_payment_accounts
         WHERE id = $1 AND agent_id = $2`,
        [id, agentId]
    );
}

async function createAgentCorepayPaymentAccount(input) {
    await ready;
    const inserted = await run(
        `INSERT INTO agent_corepay_payment_accounts
         (agent_id, provider, bank_name, account_holder, account_number)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (agent_id, provider, bank_name, account_holder, account_number) DO NOTHING
         RETURNING id`,
        [input.agentId, input.provider, input.bankName || '', input.accountHolder, input.accountNumber]
    );
    const account = await getAgentCorepayPaymentAccount(inserted.id, input.agentId);
    return { account, created: Boolean(inserted.id) };
}

async function deleteAgentCorepayPaymentAccount(id, agentId) {
    await ready;
    const result = await run(
        'DELETE FROM agent_corepay_payment_accounts WHERE id = $1 AND agent_id = $2',
        [id, agentId]
    );
    return result.changes === 1;
}

async function isAgentOnline(agentId) {
    await ready;
    const result = await one(
        `SELECT 1 AS online
         FROM corepay_agent_presence p
         JOIN users u ON u.id = p.agent_id
         WHERE p.agent_id = $1
           AND p.last_seen >= NOW() - INTERVAL '75 seconds'
           AND COALESCE(u.corepay_visible, TRUE) = TRUE`,
        [agentId]
    );
    return Boolean(result);
}

function buildRequestFilter({ agentId, from, to, type = '', status = '', search = '', includeRefunded = false } = {}) {
    const conditions = [];
    const params = [];
    const add = (expression, value) => {
        params.push(value);
        conditions.push(`${expression} $${params.length}`);
    };
    if (agentId) add('r.agent_id =', agentId);
    if (from) add('r.created_at >=', from);
    if (to) add('r.created_at <', to);
    if (type === 'deposit' || type === 'withdraw') add('r.type =', type);
    if (status === 'rejected' && includeRefunded) conditions.push("(r.status = 'rejected' OR r.refunded_at IS NOT NULL)");
    else if (status === 'accepted' && includeRefunded) conditions.push("r.status = 'accepted' AND r.refunded_at IS NULL");
    else if (['pending', 'accepted', 'rejected'].includes(status)) add('r.status =', status);
    if (search) {
        const pattern = `%${search}%`;
        conditions.push(`(
            u.username ILIKE $${params.length + 1}
            OR COALESCE(u.fullname, '') ILIKE $${params.length + 2}
            OR COALESCE(u.phone, '') ILIKE $${params.length + 3}
            OR COALESCE(r.transaction_id, '') ILIKE $${params.length + 4}
            OR COALESCE(r.recipient_account, '') ILIKE $${params.length + 5}
            OR COALESCE(r.bank_name, '') ILIKE $${params.length + 6}
            OR COALESCE(r.account_number, '') ILIKE $${params.length + 7}
            OR COALESCE(r.account_holder, '') ILIKE $${params.length + 8}
        )`);
        params.push(pattern, pattern, pattern, pattern, pattern, pattern, pattern, pattern);
    }
    return { where: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '', params };
}

async function listRequests(options = {}) {
    await ready;
    const filter = buildRequestFilter(options);
    const limit = Number.isSafeInteger(options.limit) && options.limit > 0 ? Math.min(options.limit, 500) : 200;
    const offset = Number.isSafeInteger(options.offset) && options.offset >= 0 ? options.offset : 0;
    return all(
        `SELECT r.*,
                u.username AS customer_username, u.fullname AS customer_full_name, u.phone AS customer_phone,
                a.username AS agent_username, a.fullname AS agent_full_name, a.phone AS agent_phone,
                CASE WHEN r.receipt_data IS NULL THEN FALSE ELSE TRUE END AS has_receipt
         FROM corepay_requests r
         LEFT JOIN users u ON u.id = r.user_id
         LEFT JOIN users a ON a.id = r.agent_id
         ${filter.where}
         ORDER BY r.created_at DESC
         LIMIT $${filter.params.length + 1} OFFSET $${filter.params.length + 2}`,
        [...filter.params, limit, offset]
    );
}

async function countRequests(filters = {}) {
    await ready;
    const filter = buildRequestFilter(filters);
    const result = await one(
        `SELECT COUNT(*)::int AS count
         FROM corepay_requests r
         LEFT JOIN users u ON u.id = r.user_id
         ${filter.where}`,
        filter.params
    );
    return Number(result?.count || 0);
}

async function listCustomerRequests(userId, options = {}) {
    await ready;
    const safeLimit = Number.isFinite(Number(options.limit)) ? Math.min(Math.max(Number(options.limit), 1), 50) : 10;
    const safePage = Number.isFinite(Number(options.page)) ? Math.max(Number(options.page), 1) : 1;
    const totalResult = await one('SELECT COUNT(*)::int AS count FROM corepay_requests WHERE user_id = $1', [userId]);
    const total = Number(totalResult.count);
    const totalPages = Math.max(1, Math.ceil(total / safeLimit));
    const page = Math.min(safePage, totalPages);
    const offset = (page - 1) * safeLimit;
    const requests = await all(
        `SELECT r.*, CASE WHEN r.receipt_data IS NULL THEN FALSE ELSE TRUE END AS has_receipt
         FROM corepay_requests r
         WHERE r.user_id = $1
         ORDER BY r.created_at DESC LIMIT $2 OFFSET $3`,
        [userId, safeLimit, offset]
    );
    return { requests, total, page, totalPages, limit: safeLimit };
}

async function createRequest(input) {
    await ready;
    const result = await one(
        `INSERT INTO corepay_requests (
            user_id, agent_id, cashier_id, type, amount, method, recipient_account,
            transaction_id, receipt_mime, receipt_data, profit_percent, profit_amount, profit_snapshot,
            bank_name, account_holder, account_number
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,1::integer,$13,$14,$15)
         RETURNING id`,
        [
            input.userId, input.agentId, input.cashierId || null, input.type, input.amount, input.method,
            input.recipientAccount || '', input.transactionId || '', input.receiptMime || null,
            input.receiptData || null, input.profitPercent || 0, input.profitAmount || 0,
            input.bankName || '', input.accountHolder || '', input.accountNumber || ''
        ]
    );
    return Number(result.id);
}

async function getReceipt(id) {
    await ready;
    return one('SELECT agent_id, receipt_mime, receipt_data FROM corepay_requests WHERE id = $1', [id]);
}

async function getRequestParticipants(requestId) {
    await ready;
    return one('SELECT id, user_id, agent_id FROM corepay_requests WHERE id = $1', [requestId]);
}

async function deleteRequest(id, agentId) {
    await ready;
    const result = await run(
        `DELETE FROM corepay_requests
         WHERE id = $1 AND status IN ('pending', 'rejected')
           AND ($2::int IS NULL OR agent_id = $2)`,
        [id, agentId || null]
    );
    return result.changes;
}

async function updateMessage(id, agentId, message) {
    await ready;
    const result = await run(
        `UPDATE corepay_requests
         SET agent_message = $1, reviewed_by = $2, updated_at = CURRENT_TIMESTAMP
         WHERE id = $3 AND ($4::int IS NULL OR agent_id = $4)`,
        [message, agentId ? String(agentId) : 'Finance', id, agentId || null]
    );
    return result.changes;
}

async function updateFinanceMessage(id, message) {
    await ready;
    const result = await run(
        'UPDATE corepay_requests SET finance_message = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
        [message, id]
    );
    return result.changes;
}

async function listRequestMessages(requestId, participantRole = 'root', participantId = null) {
    await ready;
    let sql = `SELECT id, request_id, sender_role, sender_id, sender_name,
                      recipient_role, recipient_id, message, created_at
               FROM corepay_request_messages
               WHERE request_id = $1`;
    const params = [requestId];
    if (participantRole === 'agent' || participantRole === 'customer') {
        if (!Number.isSafeInteger(Number(participantId)) || Number(participantId) < 1) {
            throw new Error('Invalid COREPAY conversation participant');
        }
        sql += ` AND ((sender_role = $2 AND sender_id = $3)
                      OR (recipient_role = $2 AND recipient_id = $3))`;
        params.push(participantRole, Number(participantId));
    } else if (participantRole !== 'root') {
        throw new Error('Invalid COREPAY conversation participant');
    }
    sql += ' ORDER BY created_at ASC, id ASC';
    return all(sql, params);
}

async function addRequestMessage(input) {
    await ready;
    const request = await getRequestParticipants(input.requestId);
    if (!request) throw new Error('COREPAY request not found');
    const validRoles = ['root', 'agent', 'customer'];
    if (!validRoles.includes(input.senderRole) || !validRoles.includes(input.recipientRole) || input.senderRole === input.recipientRole) {
        throw new Error('Choose a valid message recipient');
    }
    const expectedRecipientId = input.recipientRole === 'agent'
        ? Number(request.agent_id)
        : input.recipientRole === 'customer' ? Number(request.user_id) : null;
    if (input.recipientId !== expectedRecipientId) throw new Error('Message recipient does not belong to this request');
    const expectedSenderId = input.senderRole === 'agent'
        ? Number(request.agent_id)
        : input.senderRole === 'customer' ? Number(request.user_id) : null;
    if (input.senderId !== expectedSenderId) throw new Error('Message sender does not belong to this request');
    return one(
        `INSERT INTO corepay_request_messages
         (request_id, sender_role, sender_id, sender_name, recipient_role, recipient_id, message)
         VALUES ($1,$2,$3,$4,$5,$6,$7)
         RETURNING id, request_id, sender_role, sender_id, sender_name,
                   recipient_role, recipient_id, message, created_at`,
        [
            input.requestId, input.senderRole, input.senderId, input.senderName,
            input.recipientRole, input.recipientId, input.message
        ]
    );
}

async function getAgentFinanceSummary(agentId, filters = {}) {
    await ready;
    const filter = buildRequestFilter({ ...filters, agentId, status: '' });
    const summary = await one(
        `SELECT
            COUNT(*)::int AS deposit_count,
            COALESCE(SUM(CASE WHEN r.type = 'deposit' THEN r.amount ELSE 0 END), 0) AS deposit_amount,
            COALESCE(SUM(CASE WHEN r.type = 'withdraw' THEN 1 ELSE 0 END), 0)::int AS withdraw_count,
            COALESCE(SUM(CASE WHEN r.type = 'withdraw' THEN r.amount ELSE 0 END), 0) AS withdraw_amount,
            COALESCE(SUM(CASE WHEN r.status = 'pending' THEN 1 ELSE 0 END), 0)::int AS pending_count,
            COALESCE(SUM(CASE WHEN r.status = 'pending' THEN r.amount ELSE 0 END), 0) AS pending_amount,
            COALESCE(SUM(CASE WHEN r.type = 'withdraw' AND r.status = 'accepted'
                AND r.refunded_at IS NULL THEN r.profit_amount ELSE 0 END), 0) AS withdraw_profit,
            COALESCE(SUM(CASE WHEN r.type = 'deposit' AND r.status = 'accepted'
                AND r.profit_settled = TRUE THEN r.profit_amount ELSE 0 END), 0) AS customer_deposit_profit,
            COALESCE(SUM(CASE WHEN r.type = 'deposit' AND r.status = 'accepted'
                AND r.profit_settled = FALSE THEN r.profit_amount ELSE 0 END), 0) AS pending_customer_deposit_profit,
            COALESCE(SUM(CASE WHEN r.type = 'deposit' AND r.status = 'accepted'
                THEN r.profit_amount ELSE 0 END), 0) AS total_customer_deposit_profit
         FROM corepay_requests r
         LEFT JOIN users u ON u.id = r.user_id
         ${filter.where}`,
        filter.params
    );
    const walletProfit = await one(
        `SELECT COALESCE(SUM(profit_amount), 0) AS total
         FROM agent_wallet_requests
         WHERE agent_id = $1 AND type = 'deposit' AND status = 'accepted'`,
        [agentId]
    );
    const customerDepositProfit = Number(summary.customer_deposit_profit) || 0;
    const walletDepositProfit = Number(walletProfit.total) || 0;
    return {
        depositCount: Number(summary.deposit_count) || 0,
        depositAmount: Number(summary.deposit_amount) || 0,
        withdrawCount: Number(summary.withdraw_count) || 0,
        withdrawAmount: Number(summary.withdraw_amount) || 0,
        pendingCount: Number(summary.pending_count) || 0,
        pendingAmount: Number(summary.pending_amount) || 0,
        withdrawProfit: Number(summary.withdraw_profit) || 0,
        customerDepositProfit,
        pendingCustomerDepositProfit: Number(summary.pending_customer_deposit_profit) || 0,
        totalCustomerDepositProfit: Number(summary.total_customer_deposit_profit) || 0,
        walletDepositProfit,
        depositProfitEarned: Math.round((customerDepositProfit + walletDepositProfit) * 100) / 100
    };
}

async function reviewRequest(id, agent, decision, payout = null) {
    await ready;
    if (!['accept', 'reject'].includes(decision)) throw new Error('Choose accept or reject');
    const client = await pool.connect();
    let transactionStarted = false;
    try {
        await client.query('BEGIN');
        transactionStarted = true;
        const requestResult = await client.query('SELECT * FROM corepay_requests WHERE id = $1 FOR UPDATE', [id]);
        const request = requestResult.rows[0];
        if (!request) throw new Error('COREPAY request not found');
        if (agent && Number(request.agent_id) !== Number(agent.id)) throw new Error('This request is assigned to another agent');
        if (request.status !== 'pending') throw new Error(`This request has already been ${request.status}`);

        let profitSettled = null;
        if (decision === 'accept') {
            if (request.type === 'withdraw' && (!payout || !payout.data)) {
                throw new Error('Attach a JPG, PNG, or PDF payout receipt before accepting this withdrawal');
            }
            const transferAgentId = agent ? Number(agent.id) : null;
            if (agent && (!Number.isSafeInteger(transferAgentId) || transferAgentId < 1 ||
                transferAgentId === Number(request.user_id))) {
                throw new Error('The assigned agent account is invalid');
            }
            const accountIds = agent ? [request.user_id, transferAgentId] : [request.user_id];
            const accountsResult = await client.query(`SELECT id, username, balance FROM users
                WHERE id = ANY($1::bigint[]) ORDER BY id FOR UPDATE`, [accountIds]);
            const accounts = new Map(accountsResult.rows.map(account => [String(account.id), account]));
            const user = accounts.get(String(request.user_id));
            const agentAccount = agent ? accounts.get(String(transferAgentId)) : null;
            if (!user) throw new Error('Customer account no longer exists');
            if (agent && !agentAccount) throw new Error('Agent account no longer exists');
            const amount = Number(request.amount);
            const oldBalance = Number(user.balance) || 0;
            const oldAgentBalance = agentAccount ? Number(agentAccount.balance) || 0 : null;
            if (request.type === 'withdraw' && oldBalance < amount) {
                throw new Error('The customer balance is no longer sufficient for this withdrawal');
            }
            const newBalance = Math.round((oldBalance + (request.type === 'deposit' ? amount : -amount)) * 100) / 100;
            let newAgentBalance = null;
            if (agentAccount) {
                if (request.type === 'deposit' && oldAgentBalance < amount) {
                    throw Object.assign(new Error(
                        'The agent available wallet balance is not sufficient to complete this customer deposit.'
                    ), { code: 'INSUFFICIENT_AGENT_WALLET_BALANCE' });
                }
                let depositProfit = 0;
                if (request.type === 'deposit') {
                    depositProfit = Math.round((Number(request.profit_amount) || 0) * 100) / 100;
                    profitSettled = depositProfit <= 0;
                    if (depositProfit > 0) {
                        const poolResult = await client.query('SELECT balance FROM fund_pool WHERE id = 1 FOR UPDATE');
                        if (!poolResult.rows[0]) {
                            throw Object.assign(new Error('The platform fund pool is unavailable'), { status: 503 });
                        }
                        const poolBalance = Number(poolResult.rows[0].balance);
                        if (!Number.isFinite(poolBalance)) {
                            throw Object.assign(new Error('The platform fund pool balance is invalid'), { status: 503 });
                        }
                        const poolBalanceAfter = Math.round((poolBalance - depositProfit) * 100) / 100;
                        await client.query(
                            'UPDATE fund_pool SET balance = $1::numeric, updated_at = CURRENT_TIMESTAMP WHERE id = 1',
                            [poolBalanceAfter]
                        );
                        await client.query(`INSERT INTO fund_ledger
                            (user_id, amount, pool_balance_after, kind, ref_table, ref_id, note)
                            VALUES ($1::bigint, $2::numeric, $3::numeric, 'corepay_agent_profit',
                                    'corepay_requests', $4::bigint, $5::text)`,
                        [request.agent_id, -depositProfit, poolBalanceAfter, request.id,
                            `COREPAY customer deposit profit at ${Number(request.profit_percent) || 0}%`]);
                        profitSettled = true;
                    }
                }
                newAgentBalance = Math.round((oldAgentBalance +
                    (request.type === 'deposit'
                        ? -amount + (profitSettled ? depositProfit : 0)
                        : amount)) * 100) / 100;
            }
            await client.query(
                'UPDATE users SET balance = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
                [newBalance, user.id]
            );
            if (agentAccount) {
                await client.query(
                    'UPDATE users SET balance = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
                    [newAgentBalance, agentAccount.id]
                );
            }
        }

        await client.query(
            `UPDATE corepay_requests
             SET status = $1, reviewed_by = $2,
                 receipt_mime = CASE WHEN $3 = 'withdraw' THEN $4 ELSE receipt_mime END,
                 receipt_data = CASE WHEN $3 = 'withdraw' THEN $5 ELSE receipt_data END,
                 transaction_id = CASE WHEN $3 = 'withdraw' THEN $6 ELSE transaction_id END,
                 agent_transfer_amount = CASE WHEN $3 = 'withdraw' AND $1 = 'accepted' THEN amount ELSE agent_transfer_amount END,
                 agent_wallet_transfer_applied = CASE WHEN $1 = 'accepted' AND $8::boolean THEN TRUE ELSE agent_wallet_transfer_applied END,
                 agent_withdrawal_debit_applied = CASE WHEN $1 = 'accepted' AND $3 = 'withdraw' AND $8::boolean THEN FALSE ELSE agent_withdrawal_debit_applied END,
                 profit_settled = CASE WHEN $1 = 'accepted' AND $3 = 'deposit' THEN $9::boolean ELSE profit_settled END,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $7 AND status = 'pending'`,
            [
                decision === 'accept' ? 'accepted' : 'rejected',
                agent ? agent.username : 'Finance',
                request.type,
                payout?.mime || null,
                payout?.data || null,
                payout?.transactionId || '',
                id,
                Boolean(agent),
                profitSettled
            ]
        );
        const updated = await client.query(
            `SELECT r.id, r.type, r.amount, r.method, r.status, r.user_id,
                    r.profit_percent, r.profit_amount, r.profit_snapshot, r.profit_settled,
                    u.username AS customer_username, u.balance AS customer_balance
             FROM corepay_requests r
             LEFT JOIN users u ON u.id = r.user_id
             WHERE r.id = $1`,
            [id]
        );
        await client.query('COMMIT');
        transactionStarted = false;
        return updated.rows[0];
    } catch (error) {
        if (transactionStarted) {
            try {
                await client.query('ROLLBACK');
            } catch (rollbackError) {
                console.error('COREPAY review rollback failed:', rollbackError.message);
            }
        }
        throw error;
    } finally {
        client.release();
    }
}

async function refundAcceptedWithdrawal(id, admin, reason) {
    await ready;
    if (typeof reason !== 'string' || !reason.trim() || reason.trim().length > 500) {
        throw new Error('Enter a refund reason of 1–500 characters');
    }
    const client = await pool.connect();
    let transactionStarted = false;
    try {
        await client.query('BEGIN');
        transactionStarted = true;
        const requestResult = await client.query(
            `SELECT id, user_id, agent_id, amount, agent_transfer_amount, profit_amount,
                    agent_wallet_transfer_applied, agent_withdrawal_debit_applied, status, refunded_at
             FROM corepay_requests WHERE id = $1 AND type = 'withdraw' FOR UPDATE`,
            [id]
        );
        const request = requestResult.rows[0];
        if (!request) throw new Error('Accepted withdrawal request not found');
        if (request.status !== 'accepted') throw new Error('Only accepted withdrawals can be refunded');
        if (request.refunded_at) throw new Error('This withdrawal has already been refunded');

        const walletTransferApplied = request.agent_wallet_transfer_applied === true;
        const accountIds = walletTransferApplied ? [request.user_id, request.agent_id] : [request.user_id];
        const customerResult = await client.query(`SELECT id, balance FROM users
            WHERE id = ANY($1::bigint[]) ORDER BY id FOR UPDATE`, [accountIds]);
        const accounts = new Map(customerResult.rows.map(account => [String(account.id), account]));
        const customer = accounts.get(String(request.user_id));
        if (!customer) throw new Error('Customer account no longer exists');
        const agentAccount = walletTransferApplied ? accounts.get(String(request.agent_id)) : null;
        if (walletTransferApplied && !agentAccount) throw new Error('Agent account no longer exists');
        const amount = Number(request.amount);
        const oldCustomerBalance = Number(customer.balance) || 0;
        const newCustomerBalance = Math.round((oldCustomerBalance + amount) * 100) / 100;
        const agentBalance = agentAccount ? Number(agentAccount.balance) || 0 : null;
        const withdrawalDebitApplied = request.agent_withdrawal_debit_applied === true;
        if (agentAccount && !withdrawalDebitApplied && agentBalance < amount) {
            throw new Error('The agent wallet no longer has enough balance to reverse this withdrawal');
        }
        await client.query('UPDATE users SET balance = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2', [newCustomerBalance, customer.id]);
        if (agentAccount) {
            const newAgentBalance = Math.round((agentBalance + (withdrawalDebitApplied ? amount : -amount)) * 100) / 100;
            await client.query(
                'UPDATE users SET balance = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
                [newAgentBalance, agentAccount.id]
            );
        }

        await client.query(
            `UPDATE corepay_requests
             SET refunded_at = CURRENT_TIMESTAMP, refund_reason = $1, updated_at = CURRENT_TIMESTAMP
             WHERE id = $2 AND status = 'accepted' AND refunded_at IS NULL`,
            [reason.trim(), id]
        );
        await client.query('COMMIT');
        transactionStarted = false;
        return {
            requestId: id,
            refundedAmount: amount,
            reversedAgentTransfer: walletTransferApplied ? Number(request.agent_transfer_amount) || 0 : 0,
            reversedProfit: Number(request.profit_amount) || 0,
            reason: reason.trim()
        };
    } catch (error) {
        if (transactionStarted) {
            try {
                await client.query('ROLLBACK');
            } catch (rollbackError) {
                console.error('COREPAY withdrawal-refund rollback failed:', rollbackError.message);
            }
        }
        throw error;
    } finally {
        client.release();
    }
}

function buildAgentWalletFilter({ agentId = null, from = null, to = null, search = '', type = '', status = '' } = {}) {
    const conditions = [];
    const params = [];
    const add = (expression, value) => {
        params.push(value);
        conditions.push(`${expression} $${params.length}`);
    };
    if (agentId) add('r.agent_id =', agentId);
    if (from) add('r.created_at >=', from);
    if (to) add('r.created_at <', to);
    if (type === 'deposit' || type === 'withdraw') add('r.type =', type);
    if (['pending', 'accepted', 'rejected'].includes(status)) add('r.status =', status);
    if (search) {
        const pattern = `%${search}%`;
        conditions.push(`(
            COALESCE(u.username, '') ILIKE $${params.length + 1}
            OR COALESCE(u.fullname, '') ILIKE $${params.length + 2}
            OR COALESCE(u.phone, '') ILIKE $${params.length + 3}
            OR COALESCE(r.transaction_id, '') ILIKE $${params.length + 4}
            OR COALESCE(r.recipient_account, '') ILIKE $${params.length + 5}
            OR COALESCE(r.bank_name, '') ILIKE $${params.length + 6}
            OR COALESCE(r.account_holder, '') ILIKE $${params.length + 7}
        )`);
        params.push(pattern, pattern, pattern, pattern, pattern, pattern, pattern);
    }
    return { where: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '', params };
}

async function listAgentWalletRequests(agentId = null, options = {}) {
    await ready;
    if (typeof options === 'number') options = { limit: options };
    const limit = Number.isSafeInteger(Number(options.limit)) ? Math.min(Number(options.limit), 500) : 500;
    const offset = Number.isSafeInteger(Number(options.offset)) ? Math.max(Number(options.offset), 0) : 0;
    const filter = buildAgentWalletFilter({ ...options, agentId: agentId || options.agentId || null });
    return all(
        `SELECT r.*, u.username AS agent_username, u.role AS agent_role,
                u.fullname AS agent_full_name, u.phone AS agent_phone, u.balance AS agent_balance,
                CASE WHEN r.receipt_data IS NULL THEN FALSE ELSE TRUE END AS has_receipt
         FROM agent_wallet_requests r
         LEFT JOIN users u ON u.id = r.agent_id
         ${filter.where}
         ORDER BY r.created_at DESC LIMIT $${filter.params.length + 1} OFFSET $${filter.params.length + 2}`,
        [...filter.params, limit, offset]
    );
}

async function countAgentWalletRequests(options = {}) {
    await ready;
    const filter = buildAgentWalletFilter(options);
    const result = await one(
        `SELECT COUNT(*)::int AS count
         FROM agent_wallet_requests r
         LEFT JOIN users u ON u.id = r.agent_id
         ${filter.where}`,
        filter.params
    );
    return Number(result.count) || 0;
}

async function getAgentWalletRequestSummary(options = {}) {
    await ready;
    const filter = buildAgentWalletFilter(options);
    const summary = await one(
        `SELECT COUNT(*)::int AS total_count,
                COALESCE(SUM(CASE WHEN r.type = 'deposit' THEN 1 ELSE 0 END), 0)::int AS deposit_count,
                COALESCE(SUM(CASE WHEN r.type = 'deposit' THEN r.amount ELSE 0 END), 0) AS deposit_amount,
                COALESCE(SUM(CASE WHEN r.type = 'deposit' AND r.status = 'accepted' THEN r.profit_amount ELSE 0 END), 0) AS deposit_profit,
                COALESCE(SUM(CASE WHEN r.type = 'withdraw' THEN 1 ELSE 0 END), 0)::int AS withdraw_count,
                COALESCE(SUM(CASE WHEN r.type = 'withdraw' THEN r.amount ELSE 0 END), 0) AS withdraw_amount,
                COALESCE(SUM(CASE WHEN r.status = 'pending' THEN 1 ELSE 0 END), 0)::int AS pending_count,
                COALESCE(SUM(CASE WHEN r.status = 'pending' THEN r.amount ELSE 0 END), 0) AS pending_amount
         FROM agent_wallet_requests r
         LEFT JOIN users u ON u.id = r.agent_id
         ${filter.where}`,
        filter.params
    );
    let corepayDepositProfit = 0;
    if (options.type !== 'withdraw' && (!options.status || options.status === 'accepted')) {
        const conditions = [
            "r.type = 'deposit'",
            "r.status = 'accepted'",
            'r.profit_settled = TRUE'
        ];
        const params = [];
        const add = (expression, value) => {
            params.push(value);
            conditions.push(`${expression} $${params.length}`);
        };
        if (options.agentId) add('r.agent_id =', options.agentId);
        if (options.from) add('r.created_at >=', options.from);
        if (options.to) add('r.created_at <', options.to);
        if (options.search) {
            const pattern = `%${options.search}%`;
            conditions.push(`(
                COALESCE(u.username, '') ILIKE $${params.length + 1}
                OR COALESCE(u.fullname, '') ILIKE $${params.length + 2}
                OR COALESCE(u.phone, '') ILIKE $${params.length + 3}
                OR COALESCE(r.transaction_id, '') ILIKE $${params.length + 4}
                OR COALESCE(r.bank_name, '') ILIKE $${params.length + 5}
                OR COALESCE(r.account_number, '') ILIKE $${params.length + 6}
                OR COALESCE(r.account_holder, '') ILIKE $${params.length + 7}
            )`);
            params.push(pattern, pattern, pattern, pattern, pattern, pattern, pattern);
        }
        const customerDepositProfit = await one(
            `SELECT COALESCE(SUM(r.profit_amount), 0) AS total
             FROM corepay_requests r
             LEFT JOIN users u ON u.id = r.agent_id
             WHERE ${conditions.join(' AND ')}`,
            params
        );
        corepayDepositProfit = Number(customerDepositProfit.total) || 0;
    }
    return {
        totalCount: Number(summary.total_count) || 0,
        depositCount: Number(summary.deposit_count) || 0,
        depositAmount: Number(summary.deposit_amount) || 0,
        depositProfit: Math.round(((Number(summary.deposit_profit) || 0) +
            corepayDepositProfit) * 100) / 100,
        withdrawCount: Number(summary.withdraw_count) || 0,
        withdrawAmount: Number(summary.withdraw_amount) || 0,
        pendingCount: Number(summary.pending_count) || 0,
        pendingAmount: Number(summary.pending_amount) || 0
    };
}

async function getAgentEarnedProfitSummary(
    agentId,
    excludeWithdrawalId = null,
    excludeProfitPayoutId = null,
    executor = pool
) {
    await ready;
    const profitResult = await executor.query(
        `SELECT
            COALESCE((SELECT SUM(profit_amount) FROM corepay_requests
                      WHERE agent_id = $1 AND type = 'withdraw' AND status = 'accepted' AND refunded_at IS NULL), 0) AS customer_withdraw_profit,
            COALESCE((SELECT SUM(profit_amount) FROM corepay_requests
                      WHERE agent_id = $1 AND type = 'deposit' AND status = 'accepted'
                        AND profit_settled = TRUE), 0) AS customer_deposit_profit,
            COALESCE((SELECT SUM(profit_amount) FROM corepay_requests
                      WHERE agent_id = $1 AND type = 'deposit' AND status = 'accepted'
                        AND profit_settled = FALSE), 0) AS pending_customer_deposit_profit,
            COALESCE((SELECT SUM(profit_amount) FROM corepay_requests
                      WHERE agent_id = $1 AND type = 'deposit' AND status = 'accepted'), 0)
                AS total_customer_deposit_profit,
            COALESCE((SELECT SUM(profit_amount) FROM agent_wallet_requests
                      WHERE agent_id = $1 AND type = 'deposit' AND status = 'accepted'), 0) AS wallet_deposit_profit,
            COALESCE((SELECT SUM(profit_amount) FROM merchant_wallet_requests
                      WHERE agent_id = $1 AND type = 'deposit' AND status = 'accepted'
                        AND COALESCE(profit_settled, TRUE) = TRUE), 0) AS merchant_deposit_profit,
            COALESCE((SELECT SUM(profit_amount) FROM merchant_wallet_requests
                      WHERE agent_id = $1 AND type = 'withdraw' AND status = 'accepted'
                        AND COALESCE(profit_settled, TRUE) = TRUE), 0) AS merchant_withdraw_profit,
            COALESCE((SELECT SUM(agent_profit) FROM agent_child_profit_ledger
                      WHERE agent_id = $1), 0) AS child_user_profit,
            COALESCE((SELECT SUM(amount) FROM agent_wallet_requests
                      WHERE agent_id = $1 AND type = 'withdraw' AND profit_withdrawal = TRUE
                        AND status IN ('pending', 'accepted') AND id <> COALESCE($2::bigint, -1)), 0)
                + COALESCE((SELECT SUM(amount) FROM agent_profit_payout_requests
                      WHERE agent_id = $1 AND status IN ('pending', 'accepted')
                            AND id <> COALESCE($3::bigint, -1)), 0) AS committed_profit_withdrawals,
                COALESCE((SELECT SUM(amount) FROM agent_wallet_requests
                          WHERE agent_id = $1 AND type = 'withdraw' AND status = 'pending'
                            AND id <> COALESCE($2::bigint, -1)), 0)
                    + COALESCE((SELECT SUM(amount) FROM agent_profit_payout_requests
                          WHERE agent_id = $1 AND status = 'pending'
                            AND id <> COALESCE($3::bigint, -1)), 0) AS pending_wallet_withdrawals`,
        [agentId, excludeWithdrawalId, excludeProfitPayoutId]
    );
    const profits = profitResult.rows[0];
    const walletResult = await executor.query(
        `SELECT balance, role FROM users
         WHERE id = $1 AND role IN ('master_agent', 'own_shop')`,
        [agentId]
    );
    const wallet = walletResult.rows[0];
    if (!wallet) throw new Error('Agent account not found');
    const customerWithdrawalProfit = Math.round((
        (Number(profits.customer_withdraw_profit) || 0) +
        (Number(profits.merchant_withdraw_profit) || 0)
    ) * 100) / 100;
    const customerDepositProfit = Math.round((Number(profits.customer_deposit_profit) || 0) * 100) / 100;
    const pendingCustomerDepositProfit =
        Math.round((Number(profits.pending_customer_deposit_profit) || 0) * 100) / 100;
    const walletDepositProfit = Math.round((
        (Number(profits.wallet_deposit_profit) || 0) +
        (Number(profits.merchant_deposit_profit) || 0)
    ) * 100) / 100;
    const childUserProfit = Number(profits.child_user_profit) || 0;
    const depositProfitEarned = Math.round((customerDepositProfit + walletDepositProfit) * 100) / 100;
    const totalProfitEarned = Math.round((customerWithdrawalProfit + depositProfitEarned + childUserProfit) * 100) / 100;
    const committedProfitWithdrawals = Number(profits.committed_profit_withdrawals) || 0;
    const pendingWalletWithdrawals = Number(profits.pending_wallet_withdrawals) || 0;
    const balance = Number(wallet.balance) || 0;
    const availableProfit = Math.round(Math.max(0, Math.min(balance, totalProfitEarned - committedProfitWithdrawals)) * 100) / 100;
    const availableWalletBalance = Math.round(Math.max(0, balance - pendingWalletWithdrawals) * 100) / 100;
    return {
        role: wallet.role,
        balance,
        customerWithdrawalProfit,
        customerDepositProfit,
        pendingCustomerDepositProfit,
        totalCustomerDepositProfit: Math.round(
            (Number(profits.total_customer_deposit_profit) || 0) * 100
        ) / 100,
        walletDepositProfit,
        depositProfitEarned,
        childUserProfit,
        totalProfitEarned,
        committedProfitWithdrawals,
        availableProfit,
        pendingWalletWithdrawals,
        availableWalletBalance
    };
}

async function createAgentWalletRequest(input) {
    await ready;
    const result = await one(
        `INSERT INTO agent_wallet_requests (
            agent_id, type, amount, method, transaction_id, recipient_account, bank_name, account_holder,
            receipt_mime, receipt_data, agent_message, profit_percent, profit_amount, profit_snapshot,
            profit_withdrawal
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,1::integer,$14)
         RETURNING id`,
        [
            input.agentId, input.type, input.amount, input.method, input.transactionId || '',
            input.recipientAccount || '', input.bankName || '', input.accountHolder || '',
            input.receiptMime || null, input.receiptData || null, input.agentMessage || '',
            input.profitPercent || 0, input.profitAmount || 0, input.profitWithdrawal ? true : false
        ]
    );
    return Number(result.id);
}

async function listAgentWalletPayoutAccounts(agentId) {
    await ready;
    return all(
        `SELECT id, bank_name, account_holder, account_number
         FROM agent_wallet_payout_accounts
         WHERE agent_id = $1 ORDER BY created_at, id`,
        [agentId]
    );
}

async function listOwnShopPayoutRecipients() {
    await ready;
    return all(
        `SELECT u.id, u.username, u.fullname, u.phone,
                CASE WHEN p.agent_id IS NOT NULL THEN TRUE ELSE FALSE END AS is_online
         FROM users u
         LEFT JOIN corepay_agent_presence p
           ON p.agent_id = u.id AND p.last_seen >= NOW() - INTERVAL '75 seconds'
         WHERE u.role = 'own_shop'
           AND COALESCE(u.status, 'active') = 'active'
           AND COALESCE(u.corepay_visible, TRUE) = TRUE
         ORDER BY u.fullname, u.username`,
        []
    );
}

async function listAgentProfitPayoutRequests(agentId, role, options = {}) {
    await ready;
    const filter = role === 'own_shop' ? 'r.own_shop_id = $1' : 'r.agent_id = $1';
    const pageSize = Math.min(100, Math.max(1, Number(options.pageSize) || 50));
    const page = Math.max(1, Number(options.page) || 1);
    const offset = (page - 1) * pageSize;
    const requests = await all(
        `SELECT r.*, requester.username AS agent_username,
                requester.fullname AS agent_full_name, requester.phone AS agent_phone,
                shop.username AS own_shop_username, shop.fullname AS own_shop_full_name
         FROM agent_profit_payout_requests r
         JOIN users requester ON requester.id = r.agent_id
         JOIN users shop ON shop.id = r.own_shop_id
         WHERE ${filter}
         ORDER BY CASE WHEN r.status = 'pending' THEN 0 ELSE 1 END,
                  r.created_at DESC, r.id DESC
         LIMIT $2 OFFSET $3`,
        [agentId, pageSize, offset]
    );
    const countResult = await one(
        `SELECT COUNT(*)::bigint AS total
         FROM agent_profit_payout_requests r
         WHERE ${filter}`,
        [agentId]
    );
    const total = Number(countResult?.total) || 0;
    return {
        requests,
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize))
    };
}

async function createAgentProfitPayoutRequest(input) {
    await ready;
    if (!Number.isSafeInteger(input.ownShopId) || input.ownShopId < 1 ||
        !Number.isFinite(input.amount) || input.amount < 10 || input.amount > 1_000_000 ||
        Math.round(input.amount * 100) !== input.amount * 100 ||
        !['telebirr', 'cbe', 'ebirr', 'bank'].includes(input.method)) {
        throw new Error('Invalid Master Agent wallet withdrawal request');
    }
    const client = await pool.connect();
    let transactionStarted = false;
    try {
        await client.query('BEGIN');
        transactionStarted = true;
        const accountIds = [Number(input.agentId), Number(input.ownShopId)].sort((left, right) => left - right);
        const accountsResult = await client.query(
            `SELECT u.id, u.role, u.balance, COALESCE(u.status, 'active') AS status,
                    COALESCE(u.corepay_visible, TRUE) AS corepay_visible,
                    p.agent_id AS online_agent_id
             FROM users u
             LEFT JOIN corepay_agent_presence p
               ON p.agent_id = u.id AND p.last_seen >= NOW() - INTERVAL '75 seconds'
             WHERE u.id = ANY($1::bigint[])
             ORDER BY u.id FOR UPDATE OF u`,
            [accountIds]
        );
        const accounts = new Map(accountsResult.rows.map(account => [String(account.id), account]));
        const account = accounts.get(String(input.agentId));
        if (!account || account.role !== 'master_agent' || account.status !== 'active') {
            throw new Error('Only Master Agents can send wallet withdrawals to an Own Shop');
        }
        const recipient = accounts.get(String(input.ownShopId));
        if (!recipient || recipient.role !== 'own_shop' || recipient.status !== 'active' ||
            recipient.corepay_visible !== true) {
            throw new Error('Selected Own Shop account is no longer available');
        }
        const walletSummary = await getAgentEarnedProfitSummary(input.agentId, null, null, client);
        if (input.amount > walletSummary.availableWalletBalance) {
            throw new Error(`Request exceeds your available wallet balance of ${walletSummary.availableWalletBalance.toFixed(2)} ETB`);
        }
        const insertResult = await client.query(
            `INSERT INTO agent_profit_payout_requests
                (agent_id, own_shop_id, amount, method, bank_name, account_holder, account_number)
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             RETURNING id, status, amount, created_at`,
            [
                input.agentId, input.ownShopId, input.amount, input.method,
                input.bankName || '', input.accountHolder || '', input.accountNumber || ''
            ]
        );
        await client.query('COMMIT');
        return insertResult.rows[0];
    } catch (error) {
        if (transactionStarted) {
            try {
                await client.query('ROLLBACK');
            } catch (rollbackError) {
                console.error('Agent profit payout creation rollback failed:', rollbackError.message);
            }
        }
        throw error;
    } finally {
        client.release();
    }
}

async function reviewAgentProfitPayoutRequest(id, ownShopId, decision, reviewerName = '') {
    await ready;
    if (!['accept', 'reject'].includes(decision)) {
        throw new Error('Choose a valid payout decision');
    }
    const client = await pool.connect();
    let transactionStarted = false;
    try {
        await client.query('BEGIN');
        transactionStarted = true;
        const requestResult = await client.query(
            `SELECT * FROM agent_profit_payout_requests
             WHERE id = $1 AND own_shop_id = $2 FOR UPDATE`,
            [id, ownShopId]
        );
        const request = requestResult.rows[0];
        if (!request) throw new Error('Profit payout request not found');
        if (request.status !== 'pending') throw new Error('This profit payout request has already been reviewed');
        let balanceBefore = null;
        let balanceAfter = null;
        let ownShopBalanceBefore = null;
        let ownShopBalanceAfter = null;
        if (decision === 'accept') {
            const accountIds = [Number(request.agent_id), Number(ownShopId)].sort((left, right) => left - right);
            const accountsResult = await client.query(
                `SELECT id, role, balance, COALESCE(status, 'active') AS status
                 FROM users WHERE id = ANY($1::bigint[]) ORDER BY id FOR UPDATE`,
                [accountIds]
            );
            const accounts = new Map(accountsResult.rows.map(account => [String(account.id), account]));
            const senderAgent = accounts.get(String(request.agent_id));
            if (!senderAgent || senderAgent.role !== 'master_agent' || senderAgent.status !== 'active') {
                throw new Error('Requesting Master Agent account is unavailable');
            }
            const recipientOwnShop = accounts.get(String(ownShopId));
            if (!recipientOwnShop || recipientOwnShop.role !== 'own_shop' || recipientOwnShop.status !== 'active') {
                throw new Error('Own Shop reviewer account is unavailable');
            }
            const walletSummary = await getAgentEarnedProfitSummary(request.agent_id, null, request.id, client);
            const amount = Number(request.amount);
            if (amount > walletSummary.availableWalletBalance) {
                throw new Error('The Master Agent no longer has sufficient available wallet balance for this payout');
            }
            balanceBefore = Number(senderAgent.balance) || 0;
            ownShopBalanceBefore = Number(recipientOwnShop.balance) || 0;
            const debitResult = await client.query(
                `UPDATE users
                 SET balance = ROUND((COALESCE(balance, 0)::numeric - $1::numeric), 2)::double precision,
                     updated_at = CURRENT_TIMESTAMP
                 WHERE id = $2::bigint AND role = 'master_agent'
                   AND COALESCE(status, 'active') = 'active'
                   AND COALESCE(balance, 0)::numeric >= $1::numeric
                 RETURNING balance`,
                [amount, request.agent_id]
            );
            if (!debitResult.rows[0]) {
                throw new Error('The Master Agent wallet balance is no longer sufficient');
            }
            const creditResult = await client.query(
                `UPDATE users
                 SET balance = ROUND((COALESCE(balance, 0)::numeric + $1::numeric), 2)::double precision,
                     updated_at = CURRENT_TIMESTAMP
                 WHERE id = $2::bigint AND role = 'own_shop'
                   AND COALESCE(status, 'active') = 'active'
                 RETURNING balance`,
                [amount, ownShopId]
            );
            if (!creditResult.rows[0]) throw new Error('Own Shop reviewer account is unavailable');
            balanceAfter = Number(debitResult.rows[0].balance);
            ownShopBalanceAfter = Number(creditResult.rows[0].balance);
        } else {
            const shopResult = await client.query(
                `SELECT id FROM users WHERE id = $1 AND role = 'own_shop'
                 AND COALESCE(status, 'active') = 'active'`,
                [ownShopId]
            );
            if (!shopResult.rows[0]) throw new Error('Own Shop reviewer account is unavailable');
        }
        const status = decision === 'accept' ? 'accepted' : 'rejected';
        const updatedResult = await client.query(
            `UPDATE agent_profit_payout_requests
             SET status = $1, reviewed_by = $2, review_message = $3,
                 balance_before = $4, balance_after = $5,
                 own_shop_balance_before = $6, own_shop_balance_after = $7,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $8 AND status = 'pending'
             RETURNING *`,
            [status, reviewerName, decision === 'accept'
                ? 'Transferred from Master Agent earned profit to the Own Shop online wallet'
                : 'Rejected by the assigned Own Shop',
            balanceBefore, balanceAfter, ownShopBalanceBefore, ownShopBalanceAfter, id]
        );
        if (!updatedResult.rows[0]) throw new Error('This profit payout request has already been reviewed');
        await client.query('COMMIT');
        return updatedResult.rows[0];
    } catch (error) {
        if (transactionStarted) {
            try {
                await client.query('ROLLBACK');
            } catch (rollbackError) {
                console.error('Agent profit payout review rollback failed:', rollbackError.message);
            }
        }
        throw error;
    } finally {
        client.release();
    }
}

async function getAgentWalletPayoutAccount(id, agentId) {
    await ready;
    return one(
        `SELECT id, bank_name, account_holder, account_number
         FROM agent_wallet_payout_accounts
         WHERE id = $1 AND agent_id = $2`,
        [id, agentId]
    );
}

async function createAgentWalletPayoutAccount(input) {
    await ready;
    const inserted = await run(
        `INSERT INTO agent_wallet_payout_accounts
         (agent_id, bank_name, account_holder, account_number)
         VALUES ($1,$2,$3,$4)
         ON CONFLICT (agent_id, bank_name, account_holder, account_number) DO NOTHING
         RETURNING id`,
        [input.agentId, input.bankName, input.accountHolder, input.accountNumber]
    );
    const account = await getAgentWalletPayoutAccount(inserted.id, input.agentId);
    return { account, created: Boolean(inserted.id) };
}

async function getAgentWalletReceipt(id) {
    await ready;
    return one('SELECT receipt_mime, receipt_data FROM agent_wallet_requests WHERE id = $1', [id]);
}

async function getAgentProfitSettings(agentId) {
    await ready;
    const settings = await one(
        `SELECT deposit_profit_percent, corepay_customer_deposit_profit_percent, withdraw_profit_percent,
                merchant_deposit_profit_percent, merchant_withdraw_profit_percent
         FROM agent_profit_settings WHERE agent_id = $1`,
        [agentId]
    );
    return {
        agentId: Number(agentId),
        depositProfitPercent: Number(settings?.deposit_profit_percent) || 0,
        customerDepositProfitPercent: Number(settings?.corepay_customer_deposit_profit_percent) || 0,
        withdrawProfitPercent: Number(settings?.withdraw_profit_percent) || 0,
        merchantDepositProfitPercent: Number(settings?.merchant_deposit_profit_percent) || 0,
        merchantWithdrawProfitPercent: Number(settings?.merchant_withdraw_profit_percent) || 0
    };
}

async function setAgentProfitSettings(
    agentId,
    depositProfitPercent,
    withdrawProfitPercent,
    updatedBy,
    merchantDepositProfitPercent = null,
    merchantWithdrawProfitPercent = null,
    customerDepositProfitPercent = null
) {
    await ready;
    await run(
        `INSERT INTO agent_profit_settings
         (agent_id, deposit_profit_percent, corepay_customer_deposit_profit_percent,
          withdraw_profit_percent, updated_by,
          merchant_deposit_profit_percent, merchant_withdraw_profit_percent, updated_at)
         VALUES ($1::bigint,$2::numeric,COALESCE($7::numeric,0),$3::numeric,$4::text,
                 COALESCE($5::numeric,0),COALESCE($6::numeric,0),CURRENT_TIMESTAMP)
         ON CONFLICT (agent_id) DO UPDATE SET
            deposit_profit_percent = EXCLUDED.deposit_profit_percent,
            withdraw_profit_percent = EXCLUDED.withdraw_profit_percent,
            updated_by = EXCLUDED.updated_by,
            corepay_customer_deposit_profit_percent = COALESCE($7::numeric, agent_profit_settings.corepay_customer_deposit_profit_percent),
            merchant_deposit_profit_percent = COALESCE($5::numeric, agent_profit_settings.merchant_deposit_profit_percent),
            merchant_withdraw_profit_percent = COALESCE($6::numeric, agent_profit_settings.merchant_withdraw_profit_percent),
            updated_at = CURRENT_TIMESTAMP`,
        [agentId, depositProfitPercent, withdrawProfitPercent, updatedBy,
            merchantDepositProfitPercent, merchantWithdrawProfitPercent, customerDepositProfitPercent]
    );
    return getAgentProfitSettings(agentId);
}

async function setAgentMerchantProfitSettings(
    agentId,
    merchantDepositProfitPercent,
    merchantWithdrawProfitPercent,
    updatedBy
) {
    await ready;
    await run(
        `INSERT INTO agent_profit_settings
         (agent_id, merchant_deposit_profit_percent, merchant_withdraw_profit_percent, updated_by, updated_at)
         VALUES ($1::bigint, $2::numeric, $3::numeric, $4::text, CURRENT_TIMESTAMP)
         ON CONFLICT (agent_id) DO UPDATE SET
            merchant_deposit_profit_percent = EXCLUDED.merchant_deposit_profit_percent,
            merchant_withdraw_profit_percent = EXCLUDED.merchant_withdraw_profit_percent,
            updated_by = EXCLUDED.updated_by,
            updated_at = CURRENT_TIMESTAMP`,
        [agentId, merchantDepositProfitPercent, merchantWithdrawProfitPercent, updatedBy]
    );
    return getAgentProfitSettings(agentId);
}

async function deleteAgentWalletRequest(id) {
    await ready;
    const result = await run(
        `DELETE FROM agent_wallet_requests
         WHERE id = $1 AND status IN ('pending', 'rejected')`,
        [id]
    );
    return result.changes;
}

async function reviewAgentWalletRequest(id, admin, decision, message = '') {
    await ready;
    if (!['accept', 'reject'].includes(decision)) throw new Error('Choose accept or reject');
    const client = await pool.connect();
    let transactionStarted = false;
    try {
        await client.query('BEGIN');
        transactionStarted = true;
        const requestResult = await client.query(
            'SELECT * FROM agent_wallet_requests WHERE id = $1 FOR UPDATE',
            [id]
        );
        const request = requestResult.rows[0];
        if (!request) throw new Error('Agent wallet request not found');
        if (request.status !== 'pending') throw new Error('This wallet request has already been reviewed');

        if (decision === 'accept') {
            const agentResult = await client.query(
                `SELECT id, username, balance, role FROM users
                 WHERE id = $1 AND role IN ('master_agent', 'own_shop') FOR UPDATE`,
                [request.agent_id]
            );
            const agent = agentResult.rows[0];
            if (!agent) throw new Error('Agent account no longer exists');
            if (request.type === 'withdraw' && agent.role === 'master_agent') {
                throw new Error(
                    'Master Agent withdrawals must be approved through the selected Own Shop COREPAY transfer request'
                );
            }
            const oldBalance = Number(agent.balance) || 0;
            const amount = Number(request.amount);
            if (request.type === 'withdraw' && oldBalance < amount) {
                throw new Error('Agent wallet balance is no longer sufficient for this withdrawal');
            }
            if (request.type === 'withdraw' && request.profit_withdrawal === true) {
                const profitSummary = await getAgentEarnedProfitSummary(agent.id, request.id, null, client);
                if (amount > profitSummary.availableProfit) {
                    throw new Error(
                        `Profit withdrawal exceeds the agent's available earned profit of ${profitSummary.availableProfit.toFixed(2)} ETB`
                    );
                }
            }
            const profitAmount = request.type === 'deposit' ? Number(request.profit_amount) || 0 : 0;
            const creditAmount = request.type === 'deposit' ? amount + profitAmount : -amount;
            const newBalance = Math.round((oldBalance + creditAmount) * 100) / 100;
            await client.query(
                'UPDATE users SET balance = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
                [newBalance, agent.id]
            );
        }

        const update = await client.query(
            `UPDATE agent_wallet_requests
             SET status = $1, reviewed_by = $2, review_message = $3, updated_at = CURRENT_TIMESTAMP
             WHERE id = $4 AND status = 'pending'
             RETURNING *`,
            [
                decision === 'accept' ? 'accepted' : 'rejected',
                admin.username,
                message,
                id
            ]
        );
        if (!update.rows[0]) throw new Error('Wallet request changed while being reviewed');
        await client.query('COMMIT');
        transactionStarted = false;
        return update.rows[0];
    } catch (error) {
        if (transactionStarted) {
            try {
                await client.query('ROLLBACK');
            } catch (rollbackError) {
                console.error('Agent wallet review rollback failed:', rollbackError.message);
            }
        }
        throw error;
    } finally {
        client.release();
    }
}

ready.then(async () => {
    try {
        const [merchantResult, corepayResult] = await Promise.all([
            settlePendingMerchantProfits(),
            settlePendingCorepayDepositProfits()
        ]);
        if (merchantResult.settledCount > 0) {
            console.info(`Settled ${merchantResult.settledCount} deferred Merchant ID profit payment(s), totaling ${merchantResult.settledAmount.toFixed(2)} ETB.`);
        }
        if (corepayResult.settledCount > 0) {
            console.info(`Credited ${corepayResult.settledCount} previously pending COREPAY deposit profit payment(s), totaling ${corepayResult.settledAmount.toFixed(2)} ETB.`);
        }
    } catch (error) {
        console.error('Could not settle deferred agent profit during startup:', error.message);
    }
});

module.exports = {
    db,
    ready,
    createAgentWalletRequest,
    createAgentWalletPayoutAccount,
    createAgentCorepayPaymentAccount,
    createRequest,
    countRequests,
    countAgentWalletRequests,
    deleteRequest,
    deleteAgentWalletRequest,
    getAgentWalletReceipt,
    getAgentWalletPayoutAccount,
    getAgentCorepayPaymentAccount,
    getAgentProfitSettings,
    getAgentEarnedProfitSummary,
    listOwnShopPayoutRecipients,
    listAgentProfitPayoutRequests,
    createAgentProfitPayoutRequest,
    reviewAgentProfitPayoutRequest,
    getAgentFinanceSummary,
    getAgentWalletRequestSummary,
    getOnlineAgents,
    getReceipt,
    getRequestParticipants,
    isAgentOnline,
    listRequestMessages,
    listCustomerRequests,
    listAgentWalletRequests,
    listAgentWalletPayoutAccounts,
    listAgentCorepayPaymentAccounts,
    deleteAgentCorepayPaymentAccount,
    listRequests,
    reviewAgentWalletRequest,
    refundAcceptedWithdrawal,
    reviewRequest,
    addRequestMessage,
    setAgentProfitSettings,
    setAgentMerchantProfitSettings,
    updateMessage,
    updateFinanceMessage,
    getMerchantById,
    merchantRequestsAvailable,
    ensureMerchantIdForOwner,
    createMerchantRequest,
    listMerchantRequests,
    reviewMerchantRequest,
    settlePendingMerchantProfits,
    settlePendingCorepayDepositProfits
};
