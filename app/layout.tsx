import './globals.css';
import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'NFA — Liga + Copa', description: 'Campeonato de HaxBall NFA: liga, copa, classificação, jogos, times, jogadores e estatísticas.' };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="pt-BR"><body>{children}</body></html>;
}
