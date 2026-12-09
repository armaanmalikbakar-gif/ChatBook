# ChatBook

ChatBook is a standalone messaging and social-profile platform with a premium grey-and-red interface and dark/light themes.

## Current implemented features

- Email/password registration and sign-in through Firebase Authentication.
- Private user profile records in Firestore; public profile fields exclude email addresses.
- Case-insensitive people search by display name.
- Friend requests with accept/decline controls.
- Accepting a friend request creates a private direct conversation.
- Live conversation list and real-time text message updates.
- Firestore rules restrict conversation and message access to conversation members.
- Profile photos, cover images, and gallery images are compressed in the browser and stored in owner-controlled Firestore media documents; Firebase Storage is not required.
- Responsive layout with dark and light themes.

## Planned / not yet complete

- Group conversations and group management.
- Image, video, and voice-message upload UI.
- Voice/video calling.
- Online presence, read receipts, and push notifications.
- Full privacy settings, blocking, and reporting tools.

These features are not represented as complete or production-ready.

## Technology

- React + TypeScript + Vite
- Firebase Authentication (email/password only)
- Firebase Firestore
- Firestore-backed profile media (no Storage bucket required)

## Local setup

1. Install Node.js (current LTS).
2. Run `npm install`.
3. Copy `.env.example` to `.env.local`.
4. Fill in the Firebase web-app values in `.env.local`.
5. Run `npm run dev`.

Never commit `.env.local` or private service-account credentials. The browser Firebase configuration is not a service-account key; access control must be enforced by Firebase security rules.

## Firebase deployment

The repository includes `firebase.json`, `.firebaserc`, and a manual GitHub Actions deployment workflow.

Before running **Deploy ChatBook** from GitHub Actions, add these repository Actions secrets:

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `FIREBASE_SERVICE_ACCOUNT_CHATBOOK_794F3`

The service-account JSON belongs only in the GitHub Actions secret. Do not paste it into chat or commit it to the repository. The service account needs permission to deploy Firebase Hosting and Firestore rules. Firebase Storage is not used.

## Automated checks

GitHub Actions runs TypeScript checks and a production build on pushes and pull requests to `main`.


<!-- Trigger a fresh deployment after Firebase configuration secret updates. -->
