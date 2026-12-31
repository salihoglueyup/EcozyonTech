import { createContext } from 'react';

// { lang, switchTo(lang) } when the address decides the language; null where it
// does not (the admin panel, component tests).
export const UrlLangContext = createContext(null);
