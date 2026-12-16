import { Lock } from 'lucide-react';

const CURRENT_YEAR = new Date().getFullYear();

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div className="footer-left">
          <span className="footer-brand">Crafted by Wizhy Studio</span>
          <span className="footer-divider" aria-hidden="true">
            •
          </span>
          <span className="footer-privacy">
            <Lock size={13} aria-hidden="true" />
            Privacy-first processing — your videos never leave your device
          </span>
        </div>
        <p className="footer-copy">© {CURRENT_YEAR} Wizhy Studio. All rights reserved.</p>
      </div>
    </footer>
  );
}
