import type { Metadata } from 'next';
import '@fontsource/ibm-plex-sans-arabic/400.css';
import '@fontsource/ibm-plex-sans-arabic/500.css';
import '@fontsource/ibm-plex-sans-arabic/600.css';
import '@fontsource/ibm-plex-sans-arabic/700.css';
import './globals.css';
import './controls.css';
import './layout-clarity.css';
import './strategy-workbench.css';
export const metadata: Metadata = {title:'بصير | إدارة الأداء المؤسسي', description:'مساحة موحدة للاستراتيجية ومؤشرات الأداء والمبادرات. نسخة تجريبية تفاعلية.', icons:{icon:'/icon.svg'}};
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="ar" dir="rtl"><body>{children}</body></html>; }
