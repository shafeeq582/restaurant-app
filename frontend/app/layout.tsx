import type { Metadata } from 'next'
import './globals.css'
import { Toaster } from 'sonner'

export const metadata: Metadata = {
  title: 'TableFlow — Restaurant Management',
  description: 'Modern restaurant management platform',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>
        {children}
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: '#1C1C1C',
              border: '1px solid #262626',
              color: '#F2EDE6',
              borderRadius: '8px',
            },
          }}
        />
      </body>
    </html>
  )
}
