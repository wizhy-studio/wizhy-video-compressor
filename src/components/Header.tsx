import { ShieldCheck } from 'lucide-react';

export function Header() {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <a href="/" className="brand" aria-label="Wizhy Video Compressor home">
          <img
            src="/logo.svg"
            alt="Wizhy Video Compressor logo"
            width={36}
            height={36}
            className="brand-logo"
          />
          <div className="brand-text">
            <span className="brand-name">Wizhy</span>
            <span className="brand-product">Video Compressor</span>
          </div>
        </a>

        <div className="privacy-badge" title="Videos are processed locally in your browser">
          <ShieldCheck size={16} aria-hidden="true" />
          <span>100% Local Processing</span>
        </div>
      </div>
    </header>
  );
}
