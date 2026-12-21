import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api, setAuthToken, getAuthToken, onUnauthorized } from '../services/api.js';

import { createTranslator } from '../i18n/translations.js';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [lang, setLang] = useState(() => {
    try {
      const saved = window.localStorage.getItem('sms_lang');
      return saved === 'en' ? 'en' : 'ur';
    } catch {
      return 'ur';
    }
  });

  const [user, setUser] = useState(null);
  const [systemState, setSystemState] = useState({
    logins_blocked: false,
    db_dropped: false,
    system_destroyed: false,
    lock_reason_ur: '',
    lock_reason_en: '',
  });
  const [schoolInfo, setSchoolInfo] = useState({
    school_name_ur: 'القلم اکیڈمی ہائر سیکنڈری اسکول',
    school_name_en: 'Al-Qalam Academy Higher Secondary School',
    tagline_ur: 'علم، کردار اور جدید تحقیق کا مرکز',
    tagline_en: 'Excellence in Knowledge, Character & Modern Inquiry',
    logo_url: '/src/assets/images/default_school_crest_1797661240180.jpg',
  });
  const [toast, setToast] = useState(null);
  const [statusLoading, setStatusLoading] = useState(true);

  const dir = lang === 'ur' ? 'rtl' : 'ltr';
  const t = createTranslator(lang);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
    try {
      window.localStorage.setItem('sms_lang', lang);
    } catch {
      // ignore storage errors
    }
  }, [lang, dir]);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ id: Date.now(), message, type });
    window.setTimeout(() => {
      setToast((prev) => (prev && Date.now() - prev.id >= 3600 ? null : prev));
    }, 3800);
  }, []);

  const fetchSystemStatus = useCallback(async () => {
    try {
      const res = await api.getSystemStatus();
      setSystemState({
        logins_blocked: Boolean(res.logins_blocked),
        db_dropped: Boolean(res.db_dropped),
        system_destroyed: Boolean(res.system_destroyed),
        lock_reason_ur: res.lock_reason_ur || '',
        lock_reason_en: res.lock_reason_en || '',
      });
      if (res.school_settings) {
        setSchoolInfo(res.school_settings);
      }
    } catch {
      // keep fallback status
    } finally {
      setStatusLoading(false);
    }
  }, []);

useEffect(() => {
  let active = true;

  async function initSession() {
    try {
      const token = getAuthToken();
      if (token) {
        const meRes = await api.me();
        if (active && meRes?.user) {
          setUser(meRes.user);
        }
        if (active && meRes?.system_state) {
          setSystemState(meRes.system_state);
        }
      }
    } catch {
      if (active) {
        setAuthToken(null);
        setUser(null);
      }
    } finally {
      if (active) {
        await fetchSystemStatus();
      }
    }
  }

  initSession();
  return () => {
    active = false;
  };
}, [fetchSystemStatus]);
const logout = useCallback(() => {
  setAuthToken(null);
  setUser(null);
  setToast(null);
  fetchSystemStatus();
}, [fetchSystemStatus]);

  useEffect(() => {
    onUnauthorized((err) => {
      setAuthToken(null);
      setUser(null);
      if (err?.message) {
        showToast(err.message, 'error');
      }
      fetchSystemStatus();
    });
  }, [fetchSystemStatus, showToast]);

  const login = useCallback(async (email, password) => {
  const res = await api.login(email, password);

  setAuthToken(res.token);
  setUser(res.user);

  if (res.system_state) {
    setSystemState(res.system_state);
  }

  return res.user;
}, []);
  const toggleLanguage = useCallback(() => {
    setLang((prev) => (prev === 'ur' ? 'en' : 'ur'));
  }, []);

  const value = {
    lang,
    dir,
    setLang,
    toggleLanguage,
    t,
    user,
    setUser,
    systemState,
    setSystemState,
    schoolInfo,
    setSchoolInfo,
    statusLoading,
    fetchSystemStatus,
    login,
    logout,
    toast,
    showToast,
    clearToast: () => setToast(null),
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
