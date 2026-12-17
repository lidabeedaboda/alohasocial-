# 🌺 Aloha Social — Staff Management Portal

A white, responsive staff dashboard built with React, Vite and Firebase.

## Included
- Username + password account creation and login using Firebase Authentication.
- New accounts start as `Beta Tester | Staff`.
- Role and sub-role display.
- Front Page, Tracking, My Stats and Moderation pages.
- Management page shown only to `Management Officer` sub-role accounts.
- Management tools: change role/sub-role, give awards, issue strikes, suspend/restore accounts, link Roblox User IDs.
- No-internet, maintenance, loading and suspension screens.
- Roblox server-side minute tracking through a Firebase Cloud Function.

## 1. Create Firebase project
1. Create a project at https://console.firebase.google.com/
2. Add a Web App and copy its config into `src/firebase.js`.
3. In Authentication → Sign-in method, enable **Email/Password**.
4. Create a Cloud Firestore database.
5. Install Node.js 20+ and Firebase CLI: `npm install -g firebase-tools`
6. In the project folder run `npm install`, then `firebase login` and `firebase use --add`.
7. Deploy the rules: `firebase deploy --only firestore:rules`.

## 2. Run the website
```bash
npm install
npm run dev
```
For production:
```bash
npm run build
```
Push this folder to GitHub, then import the repository into Vercel. Use the default Vite build command `npm run build` and output folder `dist`.

## 3. Important username detail
Firebase Authentication requires an email-shaped identifier for its built-in email/password provider. This project maps each chosen username to a private synthetic address ending in `@aloha-portal.invalid`. Staff only enter their username. This means built-in email password-reset emails are not available. Add a secure password reset workflow before using this for a real team.

## 4. Set up the first Management Officer
For the first account, create it through the website. In Firebase Console → Firestore → `users` → that user's document, set:
- `role`: `Developer`
- `subRole`: `Management Officer`
- `status`: `active`

After that, the Management Officer can assign roles to other accounts through the dashboard. Do not give this sub-role to untrusted accounts.

## 5. Maintenance mode
In Firestore create document `system/config`:
```json
{
  "maintenance": true,
  "maintenanceMessage": "Aloha Social is undergoing scheduled maintenance."
}
```
Set `maintenance` to `false` to reopen the portal. Only Management Officer accounts can change this document through Firestore rules.

## 6. Roblox minute tracking
1. In Firebase Functions, set a secret:
   `firebase functions:secrets:set ROBLOX_TRACKING_KEY`
2. Deploy the function:
   `firebase deploy --only functions`
3. Copy the deployed `recordRobloxMinutes` URL into `roblox/AlohaMinuteTracking.server.lua`.
4. Put the script in Roblox Studio → ServerScriptService.
5. In Game Settings → Security, enable **Allow HTTP Requests**.
6. Replace the script's tracking key with the same secret value.
7. In Aloha Social Management, link each staff username to their numeric Roblox User ID.

The tracking key is a shared server credential. Anyone who obtains it could submit fake minutes, so keep it server-only, restrict who can edit the Roblox place, and rotate the key if exposed.

## 7. Security notes before real deployment
- Firestore rules restrict staff role changes, awards, strikes and suspensions to Management Officer profiles.
- The first Management Officer must be bootstrapped manually in the Firebase Console.
- Username registration uses a Firestore username claim. For a production launch, move account provisioning and username claims to a trusted Cloud Function to harden against abuse and add rate limiting.
- The current "remove" action is represented by suspending or setting a profile status to `removed`; it does not delete Firebase Authentication accounts. A trusted Admin SDK function is needed for full account deletion.
- This starter does not yet include password reset, email verification, audit log UI, or a self-service profile editor.
