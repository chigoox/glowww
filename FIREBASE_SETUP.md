# Firebase Setup Guide for Glow Authentication

## 1. Create Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Click "Create a project"
3. Enter project name: `glow-website-builder`
4. Enable Google Analytics (optional)
5. Click "Create project"

## 2. Enable Authentication

1. In your Firebase project, go to **Authentication** → **Sign-in method**
2. Enable these providers:
   - **Email/Password**: Enable both Email/password and Email link
   - **Google**: Enable and configure
3. Click "Save"

## 3. Set up Firestore Database

1. Go to **Firestore Database** → **Create database**
2. Choose "Start in test mode" (you can change this later)
3. Select a location for your database
4. Click "Done"

## 4. Configure Web App

1. Go to **Project Settings** (gear icon) → **General** tab
2. Scroll down to "Your apps" and click the web icon `</>`
3. Register your app with nickname: `glow-web`
4. Copy the Firebase configuration object

## 5. Update Firebase Config

Replace the placeholder values in `lib/firebase.js` with your actual Firebase config:

```javascript
const firebaseConfig = {
  apiKey: "your-actual-api-key",
  authDomain: "your-project-id.firebaseapp.com",
  projectId: "your-project-id",
  storageBucket: "your-project-id.appspot.com",
  messagingSenderId: "your-sender-id",
  appId: "your-app-id"
};
```

## 6. Add Video Background (Optional)

1. Add your video file to `public/videos/auth-background.mp4`
2. Add a poster image to `public/images/auth-poster.jpg`
3. The VideoBackground component will automatically use these files

## 7. Access Rules for the Database and Files

The rules live in `firestore.rules` and `storage.rules`. Do not write them in the
Firebase console: the next deploy would replace them.

Check them on a local copy (needs Java 21 or newer; never touches a real project):

```bash
npm run test:rules
```

Deploy the app first, then the rules and indexes. Older versions of the app read
other people's records from the browser, which these rules refuse:

```bash
npx firebase-tools@15 deploy --only firestore,storage --project <your-project-id>
```

Then hide what older products cost their sellers. Products saved by the new code
are already private; older ones still show it. The first command only counts them.

```bash
node scripts/hide_product_costs.js
```

```bash
node scripts/hide_product_costs.js --apply
```

## 8. Test Authentication

1. Start your development server: `npm run dev`
2. Navigate to `/Login` or `/Signup` 
3. Test registration with email/password
4. Test Google sign-in
5. Test username login

## 9. Features Included

✅ **Email/Password Authentication**
- User registration with email validation
- Secure password requirements (min 6 characters)
- Password reset functionality

✅ **Username Support**
- Users can sign in with username or email
- Username uniqueness validation
- Automatic username generation for Google users

✅ **Google Authentication**
- One-click Google sign-in
- Automatic user profile creation
- Seamless integration with existing accounts

✅ **Video Background Template**
- Ready-to-use VideoBackground component
- Fallback gradient background
- Optimized for mobile and desktop

✅ **User Management**
- User data stored in Firestore
- Authentication state management
- Secure user session handling

## 10. Next Steps

- Add user profile management
- Implement role-based access
- Add email verification
- Add analytics and monitoring

## Support

If you encounter any issues:
1. Check the browser console for errors
2. Verify Firebase configuration
3. Ensure Firestore security rules are correct
4. Test with different browsers/devices

## Running everything on your own machine

`npm run dev:local` starts the app with an empty copy of Firebase (sign-in, database and files) on this machine. It never reaches the real project, whatever keys are set, and starts empty each time. It needs Java 21 or newer.

`npm run test:rules` checks the access rules the same way. Stop `dev:local` first, as they share ports.
