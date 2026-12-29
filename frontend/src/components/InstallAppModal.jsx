import { Monitor, Share, Smartphone } from 'lucide-react';
import Modal from './Modal.jsx';

export default function InstallAppModal({ open, onClose }) {
  return (
    <Modal open={open} onClose={onClose} title="Install Chicken King App" labelledBy="install-app-title">
      <div className="space-y-4 p-5 text-sm text-slate-600">
        <p className="text-slate-600">
          Install this app on your phone or computer so it opens full-screen like a native app.
        </p>

        <div className="space-y-3">
          <div className="flex gap-3 rounded-2xl bg-slate-50 p-3.5">
            <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-navy-700" />
            <div>
              <p className="font-semibold text-navy-900">Android (Chrome)</p>
              <p className="mt-0.5 text-xs text-slate-500">
                Tap the browser menu <span className="font-bold">⋮</span> at the top right, then tap{' '}
                <span className="font-semibold text-navy-800">Install app</span> or{' '}
                <span className="font-semibold text-navy-800">Add to Home screen</span>.
              </p>
            </div>
          </div>

          <div className="flex gap-3 rounded-2xl bg-slate-50 p-3.5">
            <Share className="mt-0.5 h-5 w-5 shrink-0 text-navy-700" />
            <div>
              <p className="font-semibold text-navy-900">iPhone / iPad (Safari)</p>
              <p className="mt-0.5 text-xs text-slate-500">
                Tap the <span className="font-semibold text-navy-800">Share</span> button at the bottom, then choose{' '}
                <span className="font-semibold text-navy-800">Add to Home Screen</span>.
              </p>
            </div>
          </div>

          <div className="flex gap-3 rounded-2xl bg-slate-50 p-3.5">
            <Monitor className="mt-0.5 h-5 w-5 shrink-0 text-navy-700" />
            <div>
              <p className="font-semibold text-navy-900">Desktop (Chrome / Edge)</p>
              <p className="mt-0.5 text-xs text-slate-500">
                Click the <span className="font-semibold text-navy-800">Install</span> icon on the right side of the
                address bar, or open menu <span className="font-bold">⋮ → Save and share → Install</span>.
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="h-12 w-full rounded-xl bg-navy-900 font-semibold text-white hover:bg-navy-800"
        >
          Got it
        </button>
      </div>
    </Modal>
  );
}
