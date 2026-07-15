// Language provider — stores preference in local storage, exposes hook
import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from "react";
import { storage } from "@/src/utils/storage";
import { translations, type Lang, type Translations } from "./translations";

const KEY = "lang";
const DEFAULT: Lang = "tr";

type Ctx = {
  lang: Lang;
  t: Translations;
  setLang: (l: Lang) => void;
};

const LanguageContext = createContext<Ctx>({
  lang: DEFAULT,
  t: translations[DEFAULT],
  setLang: () => {},
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(DEFAULT);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      const saved = await storage.getItem(KEY, DEFAULT);
      if (saved === "tr" || saved === "ru") setLangState(saved);
      setReady(true);
    })();
  }, []);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    storage.setItem(KEY, l);
  }, []);

  // Prevent flash of default before storage read
  if (!ready) return null;

  return (
    <LanguageContext.Provider value={{ lang, t: translations[lang], setLang }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLang() {
  return useContext(LanguageContext);
}
