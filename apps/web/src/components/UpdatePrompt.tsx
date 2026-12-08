import { useRegisterSW } from 'virtual:pwa-register/react';
import { RefreshCw, X } from 'lucide-react';
import { Button } from './ui';
import { useI18n } from '../i18n';

/** W1: a new version never replaces the running one silently — the user taps "Обновить". */
export function UpdatePrompt() {
  const { d } = useI18n();
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({ immediate: true });

  if (!needRefresh) return null;
  return (
    <div role="status" className="fixed inset-x-3 top-3 z-50 mx-auto flex max-w-md items-center gap-3 rounded-xl3 border-2 border-brand bg-white p-3 shadow-lg">
      <RefreshCw className="shrink-0 text-brand" />
      <span className="flex-1 font-bold">{d.update.title}</span>
      <Button className="min-h-11 px-4" onClick={() => updateServiceWorker(true)}>
        {d.update.action}
      </Button>
      <button className="px-2 font-bold text-muted" onClick={() => setNeedRefresh(false)} aria-label={d.common.later}>
        <X size={20} strokeWidth={3} />
      </button>
    </div>
  );
}
