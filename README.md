# ChatBook

ChatBook is a standalone messaging and social-profile platform with a premium grey-and-red interface and dark/light themes.

## Planned product areas

- One-to-one and group conversations
- Text messaging and media sharing
- Voice messages and voice/video calling
- Friends, user discovery, and friend requests
- Personal profiles, cover photos, and photo galleries
- Notifications, online/seen status, and privacy settings

## Technology

- React + TypeScript + Vite
- Firebase Authentication (email/password)
- Firebase Firestore for conversation data
- Firebase Storage for user media

## Local setup

1. Install Node.js (current LTS).
2. Run `npm install`.
3. Copy `.env.example` to `.env.local`.
4. Fill in the Firebase web-app values in `.env.local`.
5. Run `npm run dev`.

Never commit `.env.local` or private service-account credentials. The Firebase web configuration is used by the browser app; protect data with Firebase Authentication, Firestore rules, and Storage rules.

## Current status

- Email/password sign-in and account creation screens are implemented.
- Authentication service functions are connected to the app UI.
- Firebase runtime configuration still needs to be supplied through local or deployment environment variables.
- Messaging, friend discovery, media upload, calls, and notifications are not complete or production-ready.
- The repository includes a GitHub Actions workflow to type-check and build on pushes and pull requests.
