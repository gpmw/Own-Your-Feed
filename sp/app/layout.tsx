import type { LayoutProps } from "spacepress/app";
import "./app.css";

export const template = "blank";

export const metadata = {
  title: "Own Your Feed",
  viewport: "width=device-width, initial-scale=1",
  description: "A community feed made from email submissions.",
};

export default function Layout({ children, user }: LayoutProps) {
  const canManage = user?.role === "admin";
  return (
    <div className="shell">
      <a className="skip" href="#main">Skip to content</a>
      <header className="bar">
        <div className="wrap masthead">
          <a className="brand" href="/" aria-label="Own Your Feed home">
            Own Your Feed
          </a>
          <nav aria-label="Main navigation">
            <a href="/">Dispatches</a>
            {canManage && <a href="/manage/">Manage feed <span aria-hidden="true">↗</span></a>}
          </nav>
        </div>
      </header>
      {children}
      <footer className="footer">
        <div className="wrap footer-inner">
          <span>Own Your Feed</span>
          {canManage && <a href="/manage/">Manage submissions</a>}
        </div>
      </footer>
    </div>
  );
}
