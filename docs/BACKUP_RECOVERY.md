# Backup, Recovery & Security Procedures – Rishi Classes

## 1. Automated JSON Snapshot Backup (Zero External Binaries Required)
Runs via Mongoose directly against `MONGODB_URI`, writing timestamped JSON backups to `server/backups/`.

```bash
cd server
npm run backup
```
Output: `server/backups/rishi-classes-backup-YYYY-MM-DDTHH-mm-ss.json`

## 2. Restore from Snapshot
> **Warning**: Restoring replaces existing documents in backed-up collections.

```bash
cd server
npm run restore -- backups/rishi-classes-backup-YYYY-MM-DDTHH-mm-ss.json
```

## 3. Native MongoDB Tools (`mongodump` / `mongorestore`)
When MongoDB Database Tools are installed on the production host:
```bash
# Backup
mongodump --uri="$MONGODB_URI" --archive="rishi-classes-$(date +%F).gz" --gzip

# Restore
mongorestore --uri="$MONGODB_URI" --archive="rishi-classes-YYYY-MM-DD.gz" --gzip --drop
```

## 4. Recommended Production Schedule
- **Daily** encrypted backup to off-site object storage (S3 / Google Cloud Storage / Backblaze B2).
- **Weekly** test restore into a staging database to verify integrity.
- **Retention**: Keep 14 daily, 8 weekly, and 12 monthly snapshots.
- Back up `server/private_uploads/` alongside MongoDB if not using Cloudinary.

## 5. Student Photo Security
- When Cloudinary credentials are set, uploads use `type: 'authenticated'`. The backend generates short-lived signed URLs strictly behind the JWT-authenticated `GET /api/students/:id/photo` endpoint.
- When Cloudinary is not configured, photos are stored in `server/private_uploads/` (NOT exposed via `express.static`), validated for MIME type and file signature (magic bytes), renamed to random UUIDs, and streamed only to authenticated admins.

## 6. Secrets & Access Control Checklist
- Never commit `server/.env` or `client/.env`.
- Use a strong random 64-byte `JWT_SECRET` in production (`node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"`).
- Provision/rotate the admin account exclusively via `npm run seed:admin` in `server/`.
- In production, serve over HTTPS with `COOKIE_SECURE=true` and strict `CLIENT_ORIGIN`.
