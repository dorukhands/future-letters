// Language provider — Russian only. Toggle removed.
import { createContext, useContext, ReactNode } from "react";
import { translations, type Lang, type Translations } from "./translations";

const FIXED_LANG: Lang = "ru";

type Ctx = {
  lang: Lang;
  t: Translations;
  setLang: (l: Lang) => void;
};

const LanguageContext = createContext<Ctx>({
  lang: FIXED_LANG,
  t: translations[FIXED_LANG],
  setLang: () => {},
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  return (
    <LanguageContext.Provider value={{ lang: FIXED_LANG, t: translations[FIXED_LANG], setLang: () => {} }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLang() {
  return useContext(LanguageContext);
}
