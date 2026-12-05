import type { Metadata } from 'next';
import Script from 'next/script';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'ProofWork — Skills deserve more than claims',
    template: '%s | ProofWork',
  },
  description:
    'A professional ecosystem where demonstrated skills become recognised qualifications and meaningful opportunities.',
  keywords: ['skills verification', 'assessment', 'web development', 'portfolio', 'proof of work'],
  authors: [{ name: 'ProofWork' }],
  openGraph: {
    type: 'website',
    locale: 'en_US',
    siteName: 'ProofWork',
    title: 'ProofWork — Skills deserve more than claims',
    description:
      'Build. Verify. Advance. Turn demonstrated ability into recognised opportunity.',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen font-sans antialiased">
        {children}
        <Script id="proofwork-appearance" strategy="beforeInteractive">
          {`(function(){var r=document.documentElement,p="system";try{var v=localStorage.getItem("proofwork-appearance");if(v==="light"||v==="dark"||v==="system")p=v}catch(_){}var d=p==="dark"||(p==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);r.dataset.theme=d?"dark":"light";r.dataset.appearance=p;r.style.colorScheme=d?"dark":"light"})();`}
        </Script>
      </body>
    </html>
  );
}
