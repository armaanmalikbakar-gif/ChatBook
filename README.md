# ChatBook

ChatBook is a standalone messaging and social-profile platform. The product direction is a premium grey-and-red interface with dark and light themes.

## Planned product areas

- One-to-one and group conversations
- Text messaging and media sharing
- Voice messages and voice/video calling
- Friends, user discovery, and friend requests
- Personal profiles, cover photos, and photo galleries
- Notifications, online/seen status, and privacy settings

## Technology foundation

- React + TypeScript + Vite for the web client
- Firebase Firestore for real-time conversation data
- Firebase Storage for user media
- Firebase Authentication will be connected in a later phase, as requested

## Run locally

1. Install Node.js (current LTS).
2. Run `npm install`.
3. Copy `.env.example` to `.env.local` and add your Firebase web-app configuration.
4. Run `npm run dev`.

## Current implementation status

This repository contains the initial application foundation and Firestore service layer. Login, production user identity, deployment, calling, notifications, and full media workflows are not yet connected. Real multi-user messaging must not be enabled until Firebase Authentication and the Firestore rules are configured and tested.
