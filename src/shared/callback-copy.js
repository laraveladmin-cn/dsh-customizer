/** Localized copy for the loopback OAuth callback page. */

export const CALLBACK_LOCALES = [
  'zh', 'zh-Hant', 'en', 'ar', 'de', 'es', 'fr', 'hi', 'id', 'it',
  'ja', 'ko', 'nl', 'pl', 'pt', 'ru', 'th', 'tr', 'vi',
]

const COPY = {
  en: {
    successTitle: 'Authorization complete',
    successDescription: 'You can close this window and return to {name}.',
    failureTitle: 'Authorization not completed',
    failureDescription: 'Close this window and try again in {name}.',
  },
  zh: {
    successTitle: '授权已完成',
    successDescription: '请关闭此窗口并返回 {name}。',
    failureTitle: '授权未完成',
    failureDescription: '请关闭此窗口并在 {name} 中重试。',
  },
  'zh-Hant': {
    successTitle: '授權已完成',
    successDescription: '請關閉此視窗並返回 {name}。',
    failureTitle: '授權未完成',
    failureDescription: '請關閉此視窗並在 {name} 中重試。',
  },
  ar: {
    successTitle: 'اكتمل التفويض',
    successDescription: 'يمكنك إغلاق هذه النافذة والعودة إلى {name}.',
    failureTitle: 'لم يكتمل التفويض',
    failureDescription: 'أغلق هذه النافذة وحاول مرة أخرى في {name}.',
  },
  de: {
    successTitle: 'Autorisierung abgeschlossen',
    successDescription: 'Sie können dieses Fenster schließen und zu {name} zurückkehren.',
    failureTitle: 'Autorisierung nicht abgeschlossen',
    failureDescription: 'Schließen Sie dieses Fenster und versuchen Sie es in {name} erneut.',
  },
  es: {
    successTitle: 'Autorización completada',
    successDescription: 'Puedes cerrar esta ventana y volver a {name}.',
    failureTitle: 'Autorización no completada',
    failureDescription: 'Cierra esta ventana e inténtalo de nuevo en {name}.',
  },
  fr: {
    successTitle: 'Autorisation terminée',
    successDescription: 'Vous pouvez fermer cette fenêtre et revenir à {name}.',
    failureTitle: 'Autorisation non terminée',
    failureDescription: 'Fermez cette fenêtre et réessayez dans {name}.',
  },
  hi: {
    successTitle: 'प्राधिकरण पूर्ण हुआ',
    successDescription: 'आप इस विंडो को बंद करके {name} पर लौट सकते हैं।',
    failureTitle: 'प्राधिकरण पूरा नहीं हुआ',
    failureDescription: 'इस विंडो को बंद करें और {name} में फिर से प्रयास करें।',
  },
  id: {
    successTitle: 'Otorisasi selesai',
    successDescription: 'Anda dapat menutup jendela ini dan kembali ke {name}.',
    failureTitle: 'Otorisasi tidak selesai',
    failureDescription: 'Tutup jendela ini dan coba lagi di {name}.',
  },
  it: {
    successTitle: 'Autorizzazione completata',
    successDescription: 'Puoi chiudere questa finestra e tornare a {name}.',
    failureTitle: 'Autorizzazione non completata',
    failureDescription: 'Chiudi questa finestra e riprova in {name}.',
  },
  ja: {
    successTitle: '認証が完了しました',
    successDescription: 'このウィンドウを閉じて {name} に戻ってください。',
    failureTitle: '認証が完了しませんでした',
    failureDescription: 'このウィンドウを閉じて {name} で再試行してください。',
  },
  ko: {
    successTitle: '인증이 완료되었습니다',
    successDescription: '이 창을 닫고 {name}로 돌아가세요.',
    failureTitle: '인증이 완료되지 않았습니다',
    failureDescription: '이 창을 닫고 {name}에서 다시 시도하세요.',
  },
  nl: {
    successTitle: 'Autorisatie voltooid',
    successDescription: 'Je kunt dit venster sluiten en terugkeren naar {name}.',
    failureTitle: 'Autorisatie niet voltooid',
    failureDescription: 'Sluit dit venster en probeer het opnieuw in {name}.',
  },
  pl: {
    successTitle: 'Autoryzacja zakończona',
    successDescription: 'Możesz zamknąć to okno i wrócić do {name}.',
    failureTitle: 'Autoryzacja nie została ukończona',
    failureDescription: 'Zamknij to okno i spróbuj ponownie w {name}.',
  },
  pt: {
    successTitle: 'Autorização concluída',
    successDescription: 'Você pode fechar esta janela e voltar ao {name}.',
    failureTitle: 'Autorização não concluída',
    failureDescription: 'Feche esta janela e tente novamente no {name}.',
  },
  ru: {
    successTitle: 'Авторизация завершена',
    successDescription: 'Вы можете закрыть это окно и вернуться в {name}.',
    failureTitle: 'Авторизация не завершена',
    failureDescription: 'Закройте это окно и повторите попытку в {name}.',
  },
  th: {
    successTitle: 'อนุญาตสำเร็จ',
    successDescription: 'คุณสามารถปิดหน้าต่างนี้และกลับไปที่ {name}',
    failureTitle: 'อนุญาตไม่สำเร็จ',
    failureDescription: 'ปิดหน้าต่างนี้แล้วลองอีกครั้งใน {name}',
  },
  tr: {
    successTitle: 'Yetkilendirme tamamlandı',
    successDescription: 'Bu pencereyi kapatıp {name}’a dönebilirsiniz.',
    failureTitle: 'Yetkilendirme tamamlanamadı',
    failureDescription: 'Bu pencereyi kapatın ve {name}’ta yeniden deneyin.',
  },
  vi: {
    successTitle: 'Ủy quyền hoàn tất',
    successDescription: 'Bạn có thể đóng cửa sổ này và quay lại {name}.',
    failureTitle: 'Ủy quyền chưa hoàn tất',
    failureDescription: 'Hãy đóng cửa sổ này và thử lại trong {name}.',
  },
}

const APP_FALLBACK = {
  en: 'the app',
  zh: '应用',
  'zh-Hant': '應用',
  ar: 'التطبيق',
  de: 'die App',
  es: 'la aplicación',
  fr: 'l’application',
  hi: 'ऐप',
  id: 'aplikasi',
  it: 'l’app',
  ja: 'アプリ',
  ko: '앱',
  nl: 'de app',
  pl: 'aplikację',
  pt: 'o aplicativo',
  ru: 'приложение',
  th: 'แอป',
  tr: 'uygulama',
  vi: 'ứng dụng',
}

const CLOSING_IN = {
  en: '{seconds} s until this window closes automatically',
  zh: '{seconds} 秒后自动关闭此窗口',
  'zh-Hant': '{seconds} 秒後自動關閉此視窗',
  ar: 'سيُغلق هذا العرض تلقائيًا خلال {seconds} ثوانٍ',
  de: 'Dieses Fenster schließt sich in {seconds} Sekunden automatisch',
  es: 'Esta ventana se cerrará automáticamente en {seconds} segundos',
  fr: 'Cette fenêtre se fermera automatiquement dans {seconds} secondes',
  hi: 'यह विंडो {seconds} सेकंड में अपने आप बंद हो जाएगी',
  id: 'Jendela ini akan tertutup otomatis dalam {seconds} detik',
  it: 'Questa finestra si chiuderà automaticamente tra {seconds} secondi',
  ja: '{seconds} 秒後にこのウィンドウを自動的に閉じます',
  ko: '{seconds}초 후 이 창이 자동으로 닫힙니다',
  nl: 'Dit venster sluit over {seconds} seconden automatisch',
  pl: 'To okno zamknie się automatycznie za {seconds} s',
  pt: 'Esta janela fechará automaticamente em {seconds} segundos',
  ru: 'Это окно автоматически закроется через {seconds} с',
  th: 'หน้าต่างนี้จะปิดอัตโนมัติในอีก {seconds} วินาที',
  tr: 'Bu pencere {seconds} saniye içinde otomatik olarak kapanacak',
  vi: 'Cửa sổ này sẽ tự động đóng sau {seconds} giây',
}

const CLOSING_NOW = {
  en: 'Closing this window…',
  zh: '正在关闭此窗口…',
  'zh-Hant': '正在關閉此視窗…',
  ar: 'جارٍ إغلاق هذه النافذة…',
  de: 'Dieses Fenster wird geschlossen…',
  es: 'Cerrando esta ventana…',
  fr: 'Fermeture de cette fenêtre…',
  hi: 'यह विंडो बंद की जा रही है…',
  id: 'Menutup jendela ini…',
  it: 'Chiusura di questa finestra…',
  ja: 'このウィンドウを閉じています…',
  ko: '이 창을 닫는 중…',
  nl: 'Dit venster wordt gesloten…',
  pl: 'Zamykanie tego okna…',
  pt: 'Fechando esta janela…',
  ru: 'Закрытие этого окна…',
  th: 'กำลังปิดหน้าต่างนี้…',
  tr: 'Bu pencere kapatılıyor…',
  vi: 'Đang đóng cửa sổ này…',
}

const CLOSE_FALLBACK = {
  en: 'Could not close automatically. Please close this tab manually.',
  zh: '未能自动关闭，请手动关闭此标签页。',
  'zh-Hant': '未能自動關閉，請手動關閉此分頁。',
  ar: 'تعذّر الإغلاق تلقائيًا. يُرجى إغلاق علامة التبويب هذه يدويًا.',
  de: 'Das automatische Schließen ist fehlgeschlagen. Bitte schließen Sie diesen Tab manuell.',
  es: 'No se pudo cerrar automáticamente. Cierra esta pestaña manualmente.',
  fr: 'Impossible de fermer automatiquement. Veuillez fermer cet onglet manuellement.',
  hi: 'स्वतः बंद नहीं हो सका। कृपया इस टैब को मैन्युअल रूप से बंद करें।',
  id: 'Tidak dapat ditutup otomatis. Silakan tutup tab ini secara manual.',
  it: 'Impossibile chiudere automaticamente. Chiudi questa scheda manualmente.',
  ja: '自動的に閉じられませんでした。このタブを手動で閉じてください。',
  ko: '자동으로 닫을 수 없습니다. 이 탭을 직접 닫아 주세요.',
  nl: 'Kan niet automatisch worden gesloten. Sluit dit tabblad handmatig.',
  pl: 'Nie udało się zamknąć automatycznie. Zamknij tę kartę ręcznie.',
  pt: 'Não foi possível fechar automaticamente. Feche esta aba manualmente.',
  ru: 'Не удалось закрыть автоматически. Закройте эту вкладку вручную.',
  th: 'ไม่สามารถปิดอัตโนมัติได้ โปรดปิดแท็บนี้ด้วยตนเอง',
  tr: 'Otomatik olarak kapatılamadı. Lütfen bu sekmeyi el ile kapatın.',
  vi: 'Không thể tự động đóng. Vui lòng đóng thẻ này theo cách thủ công.',
}

/** Resolve an Accept-Language value to one of the supported UI locales. */
export function resolveCallbackLocale(acceptLanguage) {
  const first = String(acceptLanguage ?? '').split(',')[0]?.split(';')[0]?.trim().replace(/_/g, '-') || ''
  const lower = first.toLowerCase()
  if (!lower) return 'en'
  if (lower === 'zh-hant' || lower === 'zh-tw' || lower === 'zh-hk' || lower === 'zh-mo'
    || lower.startsWith('zh-hant-') || lower.startsWith('zh-tw-')) {
    return 'zh-Hant'
  }
  if (lower === 'zh' || lower.startsWith('zh-')) return 'zh'
  const base = lower.split('-')[0]
  return CALLBACK_LOCALES.includes(base) ? base : 'en'
}

export function callbackCopy(locale, ok, brandName = '') {
  const resolved = resolveCallbackLocale(locale)
  const copy = COPY[resolved] || COPY.en
  const name = String(brandName ?? '').trim() || APP_FALLBACK[resolved] || APP_FALLBACK.en
  const fill = (text) => String(text ?? '').replaceAll('{name}', name)
  return {
    locale: resolved,
    htmlLang: resolved === 'zh' ? 'zh-CN' : resolved === 'zh-Hant' ? 'zh-TW' : resolved,
    rtl: resolved === 'ar',
    brand: name,
    title: ok ? copy.successTitle : copy.failureTitle,
    description: fill(ok ? copy.successDescription : copy.failureDescription),
    closingIn: CLOSING_IN[resolved] || CLOSING_IN.en,
    closingNow: CLOSING_NOW[resolved] || CLOSING_NOW.en,
    closeFallback: CLOSE_FALLBACK[resolved] || CLOSE_FALLBACK.en,
  }
}
