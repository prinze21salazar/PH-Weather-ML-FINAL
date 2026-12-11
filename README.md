# PH-Weather-ML-FINAL

Philippine weather monitoring and machine-learning-based weather classification and forecasting.

## Local Setup

1. Install Python 3.12 or a compatible version.
2. Create and activate a virtual environment.
3. Install dependencies:

   ```bash
   pip install -r requirements.txt
   ```

4. Configure the required environment variables:

   - `APP_PASSWORD` — required login password.
   - `APP_USERNAME` — login username (defaults to `student`).
   - `FLASK_SECRET_KEY` — a long random secret used to sign login sessions.
   - `DATABASE_URL` — optional for local development; set this to use PostgreSQL.

5. Run the application:

   ```bash
   python app.py
   ```

6. Open your browser at:

   `http://127.0.0.1:5000`

## Persistent Prediction History on Enzonic

Enzonic Functions uses a read-only application filesystem. The application must not use its local SQLite file for production prediction history.

This version supports PostgreSQL through `DATABASE_URL`. A managed PostgreSQL service such as Neon can provide the database.

### Configure Neon

1. Create a PostgreSQL project at https://neon.com/.
2. Open the project's **Connect** dialog.
3. Select the database and role.
4. Copy the pooled connection string. It should start with `postgresql://` and include `sslmode=require`.
5. In Enzonic, open your project and select **Environment**.
6. Add these environment variables:

   | Key | Value |
   |---|---|
   | `APP_USERNAME` | Your chosen login username |
   | `APP_PASSWORD` | A strong, unique login password |
   | `FLASK_SECRET_KEY` | A long random secret |
   | `DATABASE_URL` | Your Neon PostgreSQL connection string |

7. Save the variables and trigger a new production deployment.

The app is intended to create its `history` table automatically when it connects. The history API endpoints are `/api/history` and `/api/history/clear`.

### Important Notes

- Never commit passwords, `DATABASE_URL`, `.env` files, or private keys to GitHub.
- Do not share database connection strings in screenshots or messages.
- Neon Free has usage limits and scales its compute to zero when idle. It does not guarantee unlimited or uninterrupted service.
- If `DATABASE_URL` is not set, local development falls back to SQLite in `data/history.db`. This fallback is not suitable for Enzonic's read-only Functions filesystem.
- The weather cache remains best-effort local cache. Cache writes are skipped if the filesystem is read-only.

## Deployment

The repository is designed for a Flask deployment. Configure the hosting platform for the Flask application entry point `app:app` or its documented Flask Functions adapter, and set the required environment variables before starting production.