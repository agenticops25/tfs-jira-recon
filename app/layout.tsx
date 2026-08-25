import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Reconcile — TFS to Jira migration control room',
  description: 'Local-first, explainable TFS to Jira reconciliation and cleanup review.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
