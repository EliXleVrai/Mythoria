import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'Chroniques — JDR', description: 'Espace de jeu de rôle partagé' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="fr"><body>{children}</body></html>; }
