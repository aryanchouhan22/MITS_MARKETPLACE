import { createContext, useContext, useState, type ReactNode } from 'react'

const en = {
  tagline: 'MITS students only',
  heroA: "Buy what seniors don't",
  heroB: 'need anymore.',
  heroSub:
    'Cycles, books, coolers and drawing kits from MITS students. Message the seller here and meet on campus.',
  searchPh: 'Search for a cooler, drawing kit, cycle...',
  search: 'Search',
  sell: 'Sell',
  sellCta: '+ Sell an item',
  browse: 'Browse',
  messages: 'Messages',
  signIn: 'Sign in',
  signOut: 'Sign out',
  inbox: 'Inbox',
  mine: 'My listings',
  admin: 'Admin',
  account: 'Account',
  allCats: 'All',
  cats: 'Categories',
  latest: 'Latest listings',
  none: 'Nothing matches yet.',
  noneSub: 'Try another category or clear your search.',
  more: 'Load more',
  loading: 'Loading...',
  liveLabel: 'available now',
  sortNew: 'Newest',
  sortLow: 'Price: low to high',
  sortHigh: 'Price: high to low',
  itemsCount: 'items',
  itemCount: 'item',
  forSale: 'for sale',
  found: 'found',
  clearFilters: 'Clear filters',
  sellTitle: 'Sell an item',
  sellSub: 'Good photos and an honest description sell faster.',
  t1: 'MITS students only',
  t1d: 'College Google login.',
  t2: 'In-app chat',
  t2d: 'No phone number needed.',
  t3: 'Meet on campus',
  t3d: 'Safe public handoff.',
  t4: 'Report & block',
  t4d: 'Fast admin review.',
  about: 'About and safety',
  privacy: 'Privacy',
  backHome: 'Back to browse',
  chatSeller: 'Message seller',
  yourListing: 'This is your listing.',
  editListing: 'Edit listing',
  sold: 'Sold',
  verifiedStudent: 'Verified MITS student',
  safeTip: 'Meet in a public place on campus and check the item before you pay.',
  previewLabel: 'How it will look',
  publish: 'Publish listing',
  publishing: 'Publishing...',
  noConvs: 'No conversations yet.',
  noConvsSub: 'Message a seller on any listing to start a chat.',
  selectConv: 'Select a conversation',
  selectConvSub: 'Your chats with buyers and sellers show up here.',
} as const

type Key = keyof typeof en
type Lang = 'en' | 'hi'

const hi: Record<Key, string> = {
  tagline: 'सिर्फ MITS छात्रों के लिए',
  heroA: 'कैंपस का सामान,',
  heroB: 'सीधे छात्रों से।',
  heroSub:
    'MITS के छात्रों से किताबें, साइकिल, कूलर और ड्रॉइंग किट खरीदें या बेचें। चैट यहीं, मुलाकात कैंपस में।',
  searchPh: 'कूलर, ड्रॉइंग किट, साइकिल खोजें...',
  search: 'खोजें',
  sell: 'बेचें',
  sellCta: '+ सामान बेचें',
  browse: 'देखें',
  messages: 'चैट',
  signIn: 'साइन इन',
  signOut: 'साइन आउट',
  inbox: 'इनबॉक्स',
  mine: 'मेरी लिस्टिंग',
  admin: 'एडमिन',
  account: 'खाता',
  allCats: 'सभी',
  cats: 'श्रेणियाँ',
  latest: 'ताज़ा लिस्टिंग',
  none: 'अभी कुछ नहीं मिला।',
  noneSub: 'कोई दूसरी श्रेणी या खोज आज़माएँ।',
  more: 'और दिखाएँ',
  loading: 'लोड हो रहा है...',
  liveLabel: 'अभी उपलब्ध',
  sortNew: 'सबसे नया',
  sortLow: 'दाम: कम से ज़्यादा',
  sortHigh: 'दाम: ज़्यादा से कम',
  itemsCount: 'सामान',
  itemCount: 'सामान',
  forSale: 'बिक्री के लिए',
  found: 'मिले',
  clearFilters: 'फ़िल्टर हटाएँ',
  sellTitle: 'सामान बेचें',
  sellSub: 'अच्छी फोटो और सही जानकारी से जल्दी बिकता है।',
  t1: 'सिर्फ MITS छात्र',
  t1d: 'कॉलेज Google लॉगिन।',
  t2: 'ऐप में चैट',
  t2d: 'फोन नंबर ज़रूरी नहीं।',
  t3: 'कैंपस में मिलें',
  t3d: 'सुरक्षित सार्वजनिक जगह।',
  t4: 'रिपोर्ट और ब्लॉक',
  t4d: 'तुरंत एडमिन जाँच।',
  about: 'हमारे बारे में और सुरक्षा',
  privacy: 'गोपनीयता',
  backHome: 'वापस देखें',
  chatSeller: 'विक्रेता को मैसेज करें',
  yourListing: 'यह आपकी लिस्टिंग है।',
  editListing: 'लिस्टिंग बदलें',
  sold: 'बिक गया',
  verifiedStudent: 'सत्यापित MITS छात्र',
  safeTip: 'कैंपस में सार्वजनिक जगह पर मिलें और पैसे देने से पहले सामान जाँच लें।',
  previewLabel: 'ऐसा दिखेगा आपका कार्ड',
  publish: 'लिस्टिंग पोस्ट करें',
  publishing: 'पोस्ट हो रहा है...',
  noConvs: 'अभी कोई बातचीत नहीं।',
  noConvsSub: 'किसी भी सामान पर विक्रेता को मैसेज करें।',
  selectConv: 'बातचीत चुनें',
  selectConvSub: 'खरीदारों और विक्रेताओं के साथ आपकी चैट यहाँ दिखेंगी।',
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
