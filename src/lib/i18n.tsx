import { createContext, useContext, useState, type ReactNode } from 'react'

const en = {
  tagline: 'The MITS students’ own marketplace',
  heroA: 'Campus essentials,',
  heroB: 'all in one place.',
  heroSub: 'Buy and sell books, cycles, gadgets and hostel stuff with MITS students. Chat here, meet on campus.',
  searchPh: 'What are you looking for?',
  search: 'Search',
  sell: 'Sell',
  browse: 'Browse items',
  signIn: 'Sign in',
  signOut: 'Sign out',
  inbox: 'Inbox',
  mine: 'My listings',
  admin: 'Admin',
  allCats: 'All categories',
  cats: 'Shop by category',
  latest: 'Latest listings',
  none: 'No listings found yet.',
  more: 'Load more',
  loading: 'Loading...',
  liveLabel: 'items available now',
  sellTitle: 'Sell in 2 minutes',
  sellText: 'Add photos, set a price, done. No fees.',
  t1: 'MITS students only',
  t1d: 'Sign in with your college Google account.',
  t2: 'Chat inside the app',
  t2d: 'No need to share your phone number.',
  t3: 'Meet on campus',
  t3d: 'Choose a busy public place.',
  t4: 'Report and block',
  t4d: 'Tell us at once if something feels wrong.',
  about: 'About and safety',
  privacy: 'Privacy',
} as const

type Key = keyof typeof en
type Lang = 'en' | 'hi'

const hi: Record<Key, string> = {
  tagline: 'MITS के छात्रों का अपना बाज़ार',
  heroA: 'कैंपस का सामान,',
  heroB: 'अब एक जगह।',
  heroSub: 'MITS के छात्रों से किताबें, साइकिल, गैजेट और हॉस्टल का सामान खरीदें या बेचें। चैट यहीं, मुलाकात कैंपस में।',
  searchPh: 'क्या ढूँढ रहे हैं?',
  search: 'खोजें',
  sell: 'बेचें',
  browse: 'सामान देखें',
  signIn: 'साइन इन',
  signOut: 'साइन आउट',
  inbox: 'इनबॉक्स',
  mine: 'मेरी लिस्टिंग',
  admin: 'एडमिन',
  allCats: 'सभी श्रेणियाँ',
  cats: 'श्रेणी के अनुसार देखें',
  latest: 'ताज़ा लिस्टिंग',
  none: 'अभी कोई लिस्टिंग नहीं मिली।',
  more: 'और दिखाएँ',
  loading: 'लोड हो रहा है...',
  liveLabel: 'सामान अभी उपलब्ध',
  sellTitle: '2 मिनट में बेचें',
  sellText: 'फोटो डालें, दाम लिखें, बस। कोई शुल्क नहीं।',
  t1: 'सिर्फ MITS छात्र',
  t1d: 'कॉलेज के Google खाते से साइन इन करें।',
  t2: 'ऐप के अंदर चैट',
  t2d: 'फोन नंबर बताने की ज़रूरत नहीं।',
  t3: 'कैंपस में मिलें',
  t3d: 'भीड़ वाली सार्वजनिक जगह चुनें।',
  t4: 'रिपोर्ट और ब्लॉक',
  t4d: 'कुछ गलत लगे तो तुरंत बताएँ।',
  about: 'हमारे बारे में और सुरक्षा',
  privacy: 'गोपनीयता',
}

const CAT_HI: Record<string, string> = {
  Books: 'किताबें',
  Electronics: 'इलेक्ट्रॉनिक्स',
  Furniture: 'फर्नीचर',
  Cycles: 'साइकिलें',
  'Hostel Essentials': 'हॉस्टल का सामान',
  Others: 'अन्य',
}

type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (k: Key) => string; cat: (name: string) => string }
const I18nContext = createContext<Ctx | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    try {
      return localStorage.getItem('lang') === 'hi' ? 'hi' : 'en'
    } catch {
      return 'en'
    }
  })

  const setLang = (l: Lang) => {
    setLangState(l)
    document.documentElement.lang = l
    try {
      localStorage.setItem('lang', l)
    } catch {
      /* storage can be blocked; the choice just won't persist */
    }
  }

  const t = (k: Key) => (lang === 'hi' ? hi[k] : en[k])
  const cat = (name: string) => (lang === 'hi' ? CAT_HI[name] ?? name : name)

  return <I18nContext.Provider value={{ lang, setLang, t, cat }}>{children}</I18nContext.Provider>
}

export function useI18n() {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider')
  return ctx
}