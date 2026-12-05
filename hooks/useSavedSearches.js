// hooks/useSavedSearches.js
//
// The signed-in user's saved Advanced searches (lib/savedSearches.js), live
// from Firestore and shared with the native app. The first answer from the
// server also copies this browser's old localStorage list across, once.
// Saving and deleting need no local copy of their own: the listener shows
// this device's writes at once, and a refused write shows a toast.

'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from '@/context/AppContext';
import {
  subscribeSavedSearches, addSavedSearch, deleteSavedSearch, migrateLocalSavedSearches,
} from '@/lib/savedSearches';

export default function useSavedSearches() {
  const { user, setToast } = useApp();
  const uid = user?.uid || null;
  const [savedSearches, setSavedSearches] = useState([]);
  const listRef = useRef([]);

  useEffect(() => {
    setSavedSearches([]);
    listRef.current = [];
    if (!uid) return undefined;
    return subscribeSavedSearches(uid, (list, fromServer) => {
      listRef.current = list;
      setSavedSearches(list);
      if (fromServer) migrateLocalSavedSearches(uid, list);
    });
  }, [uid]);

  const saveSearch = useCallback(async (name, filters) => {
    if (!uid) return false;
    try {
      await addSavedSearch(uid, { name, filters }, listRef.current);
      return true;
    } catch (err) {
      setToast?.({
        message: err?.message === 'invalid-name'
          ? 'Give the search a name of up to 80 characters.'
          : "Couldn't save that search. Please try again.",
        type: 'error',
      });
      return false;
    }
  }, [uid, setToast]);

  const deleteSearch = useCallback(async (name) => {
    if (!uid) return;
    try {
      await deleteSavedSearch(uid, name);
    } catch {
      setToast?.({ message: "Couldn't delete that search. Please try again.", type: 'error' });
    }
  }, [uid, setToast]);

  return { savedSearches, saveSearch, deleteSearch };
}
