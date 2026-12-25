# Garrison Good Luck Science School — GitHub Pages + Google Apps Script

This package runs as a static PWA on GitHub Pages. Local records are stored in IndexedDB. Google Sheets synchronization is manual and uses Google Apps Script directly.

## Architecture
- GitHub Pages hosts the frontend. No Cloudflare Worker or Cloudflare account is used.
- `database/db.js` stores data locally in this browser/device using IndexedDB.
- `Code.gs` is deployed as a Google Apps Script Web App and reads/writes the configured Google Spreadsheet.
- `sync/sync-manager.js` transfers records only when the user presses **Upload Data** or **Download Data**.
- No API key, API secret, Worker URL, or Cloudflare variable is required.

## 1. Configure Google Apps Script
1. Open [Google Apps Script](https://script.google.com/) and create a project.
2. Replace the editor contents with this package's `Code.gs`.
3. Check `SPREADSHEET_ID` at the top of `Code.gs`. It currently contains the spreadsheet ID from the supplied project. Change it only if you want a different spreadsheet.
4. Select `setupSheets` in the function list and click **Run** once. Approve Google's requested spreadsheet permissions.
5. Open **Deploy → New deployment**.
6. Select type **Web app**.
7. Set **Execute as: Me**.
8. Set access to the intended audience. For a no-secret endpoint, anyone granted access to the Web App URL can read/write the app's configured data. If the UI offers “Anyone”, selecting it makes the endpoint publicly accessible to anyone who obtains the URL.
9. Deploy and copy the Web App URL ending in `/exec`.

## 2. Add the Apps Script URL to the app
Open `sync/sync-manager.js` and replace:
`PASTE_YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL_HERE`
with the copied Apps Script `/exec` URL. Do not add any API key or secret.

Commit the updated file to GitHub.

## 3. Publish on GitHub Pages
1. Create/open the GitHub repository.
2. Upload the **contents** of this folder to the repository root (so `index.html` is at the root).
3. Open **Settings → Pages**.
4. Under Build and deployment, choose **Deploy from a branch**.
5. Select branch `main` and folder `/ (root)`, then Save.
6. Wait for GitHub Pages to publish the site. Open the generated `https://<account>.github.io/<repository>/` address.

Use HTTPS GitHub Pages for PWA installation and service workers. Do not open the app using a `file://` address.

## 4. How synchronization works
- **Upload Data** sends each local record in batches. Google Sheets uses the record ID as the unique key. A new ID inserts a row; an existing ID is updated only when the incoming `updatedAt` is newer. Equal/older records are ignored, preventing duplicate rows.
- **Download Data** reads the Sheets data and merges by ID. A newer cloud record updates the local copy; a newer local record is preserved.
- Sync is manual only. No background upload/download is performed.
- The spreadsheet has one tab for each local data store: teachers, students, subjects, planner, teacherAttendance, studentAttendance, monthlyTests, examResults.
- Record fields are stored in separate columns. If new fields appear later, their columns are added automatically.

## 5. Important security and data notes
- **No API secret means no application-level access key.** Anyone who can call the deployed Web App URL within its access policy may read or change the configured spreadsheet data. Do not publish the URL in public posts or use this setup for highly sensitive records without adding proper authentication/authorization.
- Google Apps Script deployment access settings still apply. “Anyone” is convenient but is not private.
- IndexedDB is local to the browser profile/device. Different devices have separate local databases until they sync with the same spreadsheet.
- Take an **Export Backup** before first synchronization and keep periodic backups.
- Clearing browser data can remove local records.
- Local hard-delete operations do not currently create cloud deletion markers; deletion replication is not supported in this version.
- Do not change the spreadsheet's required first four columns (`id`, `createdAt`, `updatedAt`, `deleted`) manually.

## 6. Updating the app
After changing files in GitHub, wait for Pages to publish. If an installed PWA shows old files, close it completely and reopen it. The service-worker cache version is updated in `sw.js`.


## Backend username/PIN login
1. Replace Code.gs in the bound Apps Script project.
2. Run `setupSheets()` once from the Apps Script editor and approve permissions. This creates a `Users` sheet with columns `Username`, `PIN`, `Active`.
3. In the private Google Spreadsheet, add an account row, for example: `schooladmin` | `your-private-pin` | `TRUE`. Use your own PIN; do not share it in chat or put it in frontend files.
4. Deploy a new Web App version. The web app must run as the spreadsheet owner and access must be limited to the intended school users.
5. Set the deployed `/exec` URL in `sync/sync-manager.js`.

Login is checked directly by Apps Script against the `Users` sheet. Credentials are never placed in localStorage, IndexedDB, source code, or browser cache. Each page load requires login; the in-memory session token expires after six hours.


## Per-user Sheet Upload / Download permissions
The `Users` tab now has one row per user and two permission columns per data sheet, for example `students_Upload` and `students_Download`. Enter TRUE or FALSE in each cell. Set `Role` to `Admin` for the master account (Admin bypasses all sheet permissions); set other accounts to `User`. Each user's permitted Upload/Download buttons appear in the app only when allowed. The Apps Script also checks permissions on every upload and download request, so hiding a button is not the only protection.

After replacing `Code.gs`, run `setupSheets()` once. It adds the permission columns to the existing Users sheet while keeping usernames, PINs and Active status. The first existing active account is assigned Admin if no role is set; review the Role column and set the intended master account to Admin. For every normal user, set Role=User and choose TRUE/FALSE separately for each Upload and Download column. Then deploy a new Apps Script version (Deploy → Manage deployments → Edit → New version → Deploy). Existing frontend users must log out/reload and sign in again to receive the updated permissions.
