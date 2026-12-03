const { pool } = require('../database/db');

let schemaReady;

async function tableColumns(tableName) {
    const result = await pool.query(
        `SELECT column_name
         FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = $1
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

async function ensureSchema() {
    if (schemaReady) return schemaReady;
    schemaReady = (async () => {
        const users = await tableColumns('users');
        if (!users.has('id')) return false;

        if (!users.has('parent_agent_id')) {
            await pool.query('ALTER TABLE users ADD COLUMN IF NOT EXISTS parent_agent_id BIGINT');
        }

        await pool.query(`
            CREATE TABLE IF NOT EXISTS transactions (
                id SERIAL PRIMARY KEY,
                user_id BIGINT NOT NULL REFERENCES users(id),
                username TEXT,
                transaction_type TEXT NOT NULL,
                amount REAL NOT NULL,
                method TEXT,
                reference TEXT,
                balance_before REAL,
                balance_after REAL,
                request_id BIGINT,
                status TEXT DEFAULT 'completed',
                created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS agent_child_profit_settings (
                agent_id BIGINT PRIMARY KEY,
                enabled BOOLEAN NOT NULL DEFAULT FALSE,
                profit_percent REAL NOT NULL DEFAULT 0 CHECK(profit_percent >= 0 AND profit_percent <= 100),
                apply_all BOOLEAN NOT NULL DEFAULT FALSE,
                account_opener_enabled BOOLEAN NOT NULL DEFAULT TRUE,
                unclaimed_reports_enabled BOOLEAN NOT NULL DEFAULT TRUE,
                updated_by TEXT NOT NULL DEFAULT '',
                updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS agent_child_profit_ledger (
                id SERIAL PRIMARY KEY,
                bet_id TEXT NOT NULL UNIQUE,
                agent_id BIGINT NOT NULL,
                child_user_id BIGINT NOT NULL,
                game_type TEXT NOT NULL,
                stake_amount REAL NOT NULL,
                payout_amount REAL NOT NULL,
                platform_profit REAL NOT NULL,
                profit_percent REAL NOT NULL,
                agent_profit REAL NOT NULL,
                created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS bets (
                id SERIAL PRIMARY KEY,
                user_id BIGINT NOT NULL REFERENCES users(id),
                username VARCHAR(100) DEFAULT '',
                game_type VARCHAR(50) NOT NULL,
                game_name VARCHAR(100) DEFAULT '',
                stake_amount NUMERIC(10,2) DEFAULT 0,
                win_amount NUMERIC(10,2) DEFAULT 0,
                actual_win NUMERIC(10,2) DEFAULT 0,
                status VARCHAR(20) DEFAULT 'pending',
                created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS sport_prediction_slips (
                id TEXT PRIMARY KEY,
                user_id BIGINT NOT NULL REFERENCES users(id),
                username TEXT NOT NULL,
                stake REAL NOT NULL,
                total_odds REAL NOT NULL,
                potential_win REAL NOT NULL,
                payout REAL NOT NULL DEFAULT 0,
                status TEXT NOT NULL DEFAULT 'open',
                created_at TIMESTAMPTZ NOT NULL,
                settled_at TIMESTAMPTZ,
                cashback REAL NOT NULL DEFAULT 0,
                cashback_tier TEXT,
                cashback_lose_count INTEGER NOT NULL DEFAULT 0,
                cashout_paid REAL NOT NULL DEFAULT 0,
                remaining_fraction REAL NOT NULL DEFAULT 1
            );
        `);

        await pool.query('CREATE INDEX IF NOT EXISTS idx_users_parent_agent ON users(parent_agent_id, created_at)');
        await pool.query('CREATE INDEX IF NOT EXISTS idx_agent_child_profit_agent_date ON agent_child_profit_ledger(agent_id, created_at)');
        await pool.query('CREATE INDEX IF NOT EXISTS idx_agent_child_profit_child_date ON agent_child_profit_ledger(child_user_id, created_at)');

        await addColumnIfMissing('transactions', 'username', 'TEXT');
        await addColumnIfMissing('transactions', 'method', 'TEXT');
        await addColumnIfMissing('transactions', 'reference', 'TEXT');
        await addColumnIfMissing('transactions', 'balance_before', 'REAL');
        await addColumnIfMissing('transactions', 'balance_after', 'REAL');
        await addColumnIfMissing('transactions', 'request_id', 'INTEGER');
        await addColumnIfMissing('transactions', 'status', "TEXT DEFAULT 'completed'");
        await addColumnIfMissing('transactions', 'created_at', 'TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP');
        await addColumnIfMissing('agent_child_profit_settings', 'apply_all', 'BOOLEAN NOT NULL DEFAULT FALSE');
        await addColumnIfMissing('agent_child_profit_settings', 'account_opener_enabled', 'BOOLEAN NOT NULL DEFAULT TRUE');
        await addColumnIfMissing('agent_child_profit_settings', 'unclaimed_reports_enabled', 'BOOLEAN NOT NULL DEFAULT TRUE');

        await pool.query(
            `INSERT INTO agent_child_profit_settings
             (agent_id, enabled, profit_percent, apply_all, updated_by)
             VALUES (0, FALSE, 0, FALSE, '')
             ON CONFLICT (agent_id) DO NOTHING`
        );
        return true;
    })();

    return schemaReady;
}

function toPostgresSql(sql) {
    let index = 0;
    return sql.replace(/\?/g, () => `$${++index}`);
}

async function dbGet(sql, params = []) {
    const result = await pool.query(toPostgresSql(sql), params);
    return result.rows[0];
}

async function dbAll(sql, params = []) {
    const result = await pool.query(toPostgresSql(sql), params);
    return result.rows;
}

async function dbRun(sql, params = []) {
    const result = await pool.query(toPostgresSql(sql), params);
    return {
        changes: result.rowCount,
        id: result.rows[0]?.id,
        rowCount: result.rowCount,
        rows: result.rows
    };
}

const db = pool;
function normalizePreparedArgs(args) {
    const callback = typeof args[args.length - 1] === 'function' ? args.pop() : null;
    if (args.length === 1 && Array.isArray(args[0])) args = args[0];
    return { params: args, callback };
}

async function creditSportProfit(tx, slip) {
    await ensureSchema();
    if (!slip || !['won', 'lost', 'cashed_out'].includes(String(slip.status || '').toLowerCase())) return 0;

    const betId = `sport:${String(slip.id)}`;
    const existing = await tx.get(
        'SELECT id FROM agent_child_profit_ledger WHERE bet_id = $1',
        [betId]
    );
    if (existing) return 0;

    const child = await tx.get(
        `SELECT child.id, child.parent_agent_id AS agent_id,
                owner.username AS agent_username, COALESCE(owner.balance, 0) AS agent_balance
         FROM users child
         JOIN users owner ON owner.id = child.parent_agent_id
         WHERE child.id = $1 AND child.role = 'user'
           AND owner.role IN ('master_agent', 'own_shop')`,
        [slip.user_id]
    );
    if (!child) return 0;

    const settings = await tx.get(
        `SELECT enabled, profit_percent
         FROM agent_child_profit_settings
         WHERE agent_id = CASE
             WHEN COALESCE((SELECT apply_all FROM agent_child_profit_settings WHERE agent_id = 0), FALSE) = TRUE
             THEN 0 ELSE $1 END`,
        [child.agent_id]
    );
    const percent = Number(settings?.profit_percent) || 0;
    if (!settings || settings.enabled !== true || percent <= 0) return 0;

    const stake = Math.max(Number(slip.stake) || 0, 0);
    const payout = Math.max(String(slip.status).toLowerCase() === 'lost'
        ? Number(slip.cashout_paid) || 0
        : Number(slip.payout) || 0, 0);
    const cashback = Math.max(Number(slip.cashback) || 0, 0);
    const platformProfit = Math.round(Math.max(stake - payout - cashback, 0) * 100) / 100;
    const agentProfit = Math.round(platformProfit * percent) / 100;
    if (agentProfit <= 0) return 0;

    await tx.run(
        `INSERT INTO agent_child_profit_ledger
         (bet_id, agent_id, child_user_id, game_type, stake_amount, payout_amount,
          platform_profit, profit_percent, agent_profit, created_at)
         VALUES ($1,$2,$3,'sport-prediction',$4,$5,$6,$7,$8,$9)
         ON CONFLICT (bet_id) DO NOTHING`,
        [
            betId, child.agent_id, child.id, stake, payout, platformProfit,
            percent, agentProfit, slip.settled_at || new Date().toISOString()
        ]
    );

    const balanceBefore = Number(child.agent_balance) || 0;
    const balanceAfter = Math.round((balanceBefore + agentProfit) * 100) / 100;
    const update = await tx.run(
        `UPDATE users SET balance = $1, updated_at = CURRENT_TIMESTAMP
         WHERE id = $2 AND role IN ('master_agent', 'own_shop')`,
        [balanceAfter, child.agent_id]
    );
    if (!update.changes) throw new Error('Could not credit agent child-player profit');

    await tx.run(
        `INSERT INTO transactions
         (user_id, username, transaction_type, amount, method, reference,
          balance_before, balance_after, status, created_at)
         VALUES ($1,$2,'agent_child_profit',$3,'platform_profit',$4,$5,$6,'completed',$7)`,
        [
            child.agent_id, child.agent_username, agentProfit, betId,
            balanceBefore, balanceAfter, slip.settled_at || new Date().toISOString()
        ]
    );
    return agentProfit;
}

async function getAgentProfitSettings(agentId) {
    await ensureSchema();
    return await dbGet(
        `SELECT enabled, profit_percent, updated_by, updated_at
         FROM agent_child_profit_settings WHERE agent_id = $1`,
        [agentId]
    ) || { enabled: false, profit_percent: 0, updated_by: '', updated_at: null };
}

async function getEffectiveAgentProfitSettings(agentId) {
    await ensureSchema();
    const globalSettings = await dbGet(
        `SELECT enabled, profit_percent, apply_all
         FROM agent_child_profit_settings WHERE agent_id = 0`
    );
    if (globalSettings?.apply_all) return globalSettings;
    return await getAgentProfitSettings(agentId);
}

async function getAccountOpenerEnabled(agentId) {
    await ensureSchema();
    const settings = await dbGet(
        'SELECT account_opener_enabled FROM agent_child_profit_settings WHERE agent_id = $1',
        [agentId]
    );
    return !settings || settings.account_opener_enabled === true;
}

async function getUnclaimedReportsEnabled(agentId) {
    await ensureSchema();
    const settings = await dbGet(
        'SELECT unclaimed_reports_enabled FROM agent_child_profit_settings WHERE agent_id = $1',
        [agentId]
    );
    return !settings || settings.unclaimed_reports_enabled === true;
}

async function getGlobalProfitSettings() {
    await ensureSchema();
    return await dbGet(
        `SELECT enabled, profit_percent, apply_all, updated_by, updated_at
         FROM agent_child_profit_settings WHERE agent_id = 0`
    ) || { enabled: false, profit_percent: 0, apply_all: false, updated_by: '', updated_at: null };
}

ensureSchema().catch(error => {
    console.error('[AGENT CHILD] PostgreSQL schema initialization failed:', error.message);
});

module.exports = {
    db,
    ensureSchema,
    dbGet,
    dbAll,
    dbRun,
    creditSportProfit,
    getAgentProfitSettings,
    getEffectiveAgentProfitSettings,
    getAccountOpenerEnabled,
    getUnclaimedReportsEnabled,
    getGlobalProfitSettings
};
