'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { describeUser, keepSame } from '@/lib/signedInUser';

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let stopWatching = () => {};
    const unsubscribe = onAuthStateChanged(auth, (login) => {
      stopWatching();
      const show = (account) => {
        setUser((before) => keepSame(before, login && describeUser(login, account)));
        setUserData(account);
        setLoading(false);
      };
      if (!login) return show(null);
      // Watched, so a new account, username or plan shows up without a reload.
      stopWatching = onSnapshot(
        doc(db, 'users', login.uid),
        (record) => show(record.data() || null),
        (error) => {
          console.error('Could not load the account', error);
          show(null);
        }
      );
    });

    return () => {
      stopWatching();
      unsubscribe();
    };
  }, []);

  const value = {
    user,
    userData,
    loading
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};
