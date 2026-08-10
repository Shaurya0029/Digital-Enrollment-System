import React from 'react'
import Sidebar from './Sidebar'
import { SidebarProvider, useSidebar } from '../context/SidebarContext'

const EXPANDED_WIDTH = 256
const COLLAPSED_WIDTH = 80

function LayoutInner({ children }: { children: React.ReactNode }) {
  const { collapsed } = useSidebar()
  return (
    <div className="page-wrap">
      <Sidebar />
      {/* Inline style (not a CSS class) so this always stays in sync with the
          sidebar's actual collapsed width, regardless of any legacy .main-area
          class rules elsewhere in styles.css. */}
      <main
        className="main-area"
        style={{
          marginLeft: collapsed ? COLLAPSED_WIDTH : EXPANDED_WIDTH,
          transition: 'margin-left 0.3s ease-out',
          padding: '28px 36px',
          flex: 1,
          minWidth: 0,
        }}
      >
        {children}
      </main>
    </div>
  )
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider>
      <LayoutInner>{children}</LayoutInner>
    </SidebarProvider>
  )
}
