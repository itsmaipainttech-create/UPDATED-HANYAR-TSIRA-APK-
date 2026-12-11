import { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton({
  variant = 'default',
  className = '',
}: {
  variant?: 'default' | 'compact' | 'card';
  className?: string;
}) {
  const { canInstall, isInstalled, isIOS, install } = usePWAInstall();
  const { lang } = useAuth();
  const [showInstructions, setShowInstructions] = useState(false);

  if (isInstalled) return null;

  const copy =
    lang === 'ha'
      ? {
          btn: 'Sanya App (Install)',
          title: 'Sanya Hanyar Tsira a Wayarka',
          subtitle: 'Yi amfani da app cikin sauƙi kamar na asali kuma ka yi Tasbih ko sauraren sauke-sauke ko babu intanet.',
          iosSteps: [
            'Danna alamar Share (akwatin da ke da kibiya zuwa sama) a ƙasan Safari.',
            'Gungura ƙasa ka zaɓi "Add to Home Screen".',
            'Danna "Add" a saman dama domin adana app a allon wayarka.',
          ],
          browserSteps: [
            'Buɗe menu na browser (⋮ a Chrome/Edge).',
            'Zaɓi "Install app" ko "Add to Home screen".',
            'Tabbatar da "Install" domin ƙara app din.',
          ],
          close: 'Rufe',
        }
      : lang === 'ar'
        ? {
            btn: 'تثبيت التطبيق',
            title: 'تثبيت هانير تسيرا على جهازك',
            subtitle: 'استمتع بتجربة تطبيق سريعة مع إمكانية استخدام التسبيح والمحفوظات دون اتصال.',
            iosSteps: [
              'اضغط على زر المشاركة (Share) في شريط سفاري.',
              'مرر لأسفل واختر "إضافة إلى الشاشة الرئيسية" (Add to Home Screen).',
              'اضغط على "إضافة" لحفظ التطبيق على شاشتك.',
            ],
            browserSteps: [
              'افتح قائمة المتصفح (⋮ في Chrome أو Edge).',
              'اختر "تثبيت التطبيق" (Install app) أو "إضافة إلى الشاشة الرئيسية".',
              'أكّد التثبيت لإضافة التطبيق.',
            ],
            close: 'إغلاق',
          }
        : {
            btn: 'Install App',
            title: 'Install Hanyar Tsira App',
            subtitle: 'Add Hanyar Tsira to your home screen for instant launch and offline Tasbih & downloads.',
            iosSteps: [
              'Tap the Share button (square with up arrow) in Safari.',
              'Scroll down and tap "Add to Home Screen".',
              'Tap "Add" in the top-right corner.',
            ],
            browserSteps: [
              'Open your browser menu (⋮ in Chrome or Edge).',
              'Select "Install app" or "Add to Home screen".',
              'Confirm "Install" to add the app to your device.',
            ],
            close: 'Close',
          };

  const handleClick = async () => {
    if (canInstall) {
      const outcome = await install();
      if (outcome !== 'unavailable') return;
    }
    setShowInstructions(true);
  };

  return (
    <>
      {variant === 'card' ? (
        <div
          className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#BFDBFE] dark:border-[#333333] bg-[#EFF6FF] dark:bg-[#171717] p-4 sm:p-5 ${className}`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="h-11 w-11 rounded-xl bg-[#2563EB] dark:bg-[#FFA500] text-[#FFFFFF] dark:text-[#0B0B0B] flex items-center justify-center shrink-0 shadow-sm">
              <Smartphone className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF]">{copy.title}</p>
              <p className="text-xs text-[#475569] dark:text-[#BDBDBD]">{copy.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleClick()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] px-4 py-2.5 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Download className="h-4 w-4" />
            <span>{copy.btn}</span>
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => void handleClick()}
          className={`inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
            variant === 'compact' ? 'px-3.5 py-2 text-xs' : 'w-full px-4 py-2.5 text-sm'
          } ${className}`}
        >
          <Download className="h-4 w-4 shrink-0" />
          <span>{copy.btn}</span>
        </button>
      )}

      {showInstructions && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#DBEAFE] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#171717] p-6 space-y-4 text-[#0F172A] dark:text-[#FFFFFF] shadow-md">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="h-9 w-9 rounded-xl bg-[#EFF6FF] dark:bg-[#0B0B0B] border border-[#BFDBFE] dark:border-[#333333] flex items-center justify-center text-[#2563EB] dark:text-[#FFA500]">
                  {isIOS ? <Share className="h-4 w-4" /> : <Smartphone className="h-4 w-4" />}
                </span>
                <h3 className="font-display text-base font-bold">{copy.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowInstructions(false)}
                aria-label={copy.close}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#475569] dark:text-[#BDBDBD] hover:text-[#2563EB] dark:hover:text-[#FFA500] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-xs text-[#475569] dark:text-[#BDBDBD] leading-relaxed">
              {copy.subtitle}
            </p>

            <ol className="space-y-2.5 text-xs text-[#0F172A] dark:text-[#FFFFFF] rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] p-4">
              {(isIOS ? copy.iosSteps : copy.browserSteps).map((step, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="h-5 w-5 rounded-full bg-[#2563EB] dark:bg-[#FFA500] text-[#FFFFFF] dark:text-[#0B0B0B] text-[11px] font-bold flex items-center justify-center shrink-0 tabular-nums">
                    {idx + 1}
                  </span>
                  <span className="pt-0.5 leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>

            <button
              type="button"
              onClick={() => setShowInstructions(false)}
              className="w-full rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-[#FFFFFF] dark:bg-[#FFA500] dark:hover:bg-[#F28C00] dark:text-[#0B0B0B] py-2.5 text-xs font-bold cursor-pointer"
            >
              {copy.close}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
