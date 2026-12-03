# Legacy Platform Database

This document contains historical SQLite instructions. The current server and
`database/init-db.js` use PostgreSQL through `pg` and `DATABASE_URL`; the
initializer does not create, delete, or reset a local SQLite database file.

## Database Structure

### Tables

1. **users** - User accounts and profiles
2. **admin_users** - Administrator accounts
3. **transactions** - Financial transactions
4. **bingo_rooms** - Bingo game rooms
5. **keshkesh_rooms** - Kesh Kesh game rooms
6. **game_sessions** - Active game sessions
7. **winners** - Game winners history
8. **lucky_draws** - Lucky draw events
9. **lucky_draw_entries** - Lucky draw participants
10. **leaderboard** - Player rankings
11. **marketing_campaigns** - Marketing campaigns
12. **system_settings** - System configuration
13. **activity_logs** - User activity logs
14. **deposits** - Deposit transactions
15. **withdrawals** - Withdrawal requests

## Setup Instructions

### Prerequisites

Install Node.js and SQLite3:

```bash
npm install sqlite3
```

### Current PostgreSQL Initializer

Set `DATABASE_URL` to the PostgreSQL database to initialize, then run:

```bash
node database/init-db.js
```

This creates missing tables from `schema.sql` and applies `seed.sql`. It does
not delete or reset existing PostgreSQL data.

### Database File

Location: `database/kasagames.db`

## Usage

### Using the Database Helper

```javascript
const { Database } = require('./database/db-config');

const db = new Database();

// Get all users
const users = await db.all('SELECT * FROM users');

// Get single user
const user = await db.get('SELECT * FROM users WHERE id = ?', [1]);

// Insert new user
const result = await db.run(
    'INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)',
    ['newuser', 'user@example.com', 'hashed_password']
);

// Close connection
await db.close();
```

## Admin Credentials

Default admin accounts (for testing):

- **admin** / Admin@2024!
- **root** / Root@2024!
- **superadmin** / SuperAdmin@2024!
- **tsega** / Tsega@2024!
- **kasagames** / KasaGames@2024!

## Sample Data

The database includes:
- 5 admin users
- 5 sample users
- 10 bingo rooms
- 9 kesh kesh rooms
- Sample transactions
- 3 lucky draws
- Leaderboard data
- Marketing campaigns
- System settings

## Database Size

Initial database size: ~100 KB
With indexes and sample data: ~200 KB

The database will grow as:
- Users register
- Games are played
- Transactions occur
- Logs accumulate

## Backup

To backup the database:

```bash
cp database/kasagames.db database/kasagames_backup_$(date +%Y%m%d).db
```

## Reset Database

To reset the database:

```bash
rm database/kasagames.db
node database/init-db.js
```

## Performance

Indexes are created on:
- User lookups (username, email)
- Transaction queries
- Game session queries
- Winner history
- Activity logs

## Security Notes

⚠️ **Important:**
- Password hashes in seed data are examples only
- Use bcrypt or similar for real password hashing
- Never commit real passwords to version control
- Implement proper authentication middleware
- Use prepared statements to prevent SQL injection

## Maintenance

Regular maintenance tasks:
- Vacuum database: `VACUUM;`
- Analyze tables: `ANALYZE;`
- Check integrity: `PRAGMA integrity_check;`
- View database size: `PRAGMA page_count;`
