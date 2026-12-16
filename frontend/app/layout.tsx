import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { GeistSans } from 'geist/font/sans'
import { GeistMono } from 'geist/font/mono'
import './globals.css'
import WelcomePopup from '@/components/WelcomePopup'
import InstallButton from '@/components/InstallButton'
import { CookieConsentProvider } from '@/components/cookies/cookieConsent'
export const metadata: Metadata = {
  title: {
    default: 'RazeStore — Buy Phones, TVs, Laptops Online',
    template: '%s | RazeStore',
  },
  description:
    'Shop phones, TVs, laptops, and more. Fast delivery, secure payments, easy returns.',
  metadataBase: new URL('https://razestore.com'),
  openGraph: {
    type: 'website',
    siteName: 'RazeStore',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
  },
  robots: {
    index: true,
    follow: true,
  },
}

type RootLayoutProps = {
  children: ReactNode
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html
      lang="en"
      className={`${GeistSans.variable} ${GeistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col overflow-x-clip">
        <CookieConsentProvider>
          {children}
          <WelcomePopup />
          <InstallButton />
        </CookieConsentProvider>
      </body>
    </html>
  )
}