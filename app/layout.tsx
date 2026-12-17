import type { ReactNode } from 'react';
import './globals.css';

export const metadata = {
  title: 'Meterline LLM Cost Optimizer',
  description: 'Find out how much your LLM API bill could drop, with the model, caching, batch and routing options that would save it.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
