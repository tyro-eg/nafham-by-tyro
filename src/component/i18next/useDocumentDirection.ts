import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

/**
 * Keeps the page's direction and language in step with the chosen
 * language. Used wherever the language can be switched: the language
 * button, and the signed-in sidebar's account menu.
 */
const useDocumentDirection = () => {
  const { i18n } = useTranslation();
  const currentLanguage = i18n.language;

  useEffect(() => {
    const lang = currentLanguage === 'ar' ? 'ar' : 'en';
    const directionEle = document.getElementById('direction');
    if (directionEle) {
      directionEle.dir = lang === 'ar' ? 'rtl' : 'ltr';
    }
    document.documentElement.lang = lang;
  }, [currentLanguage]);
};

export default useDocumentDirection;
