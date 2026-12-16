import '@fontsource/manrope/latin-500.css'
import '@fontsource/manrope/latin-600.css'
import '@fontsource/cormorant-garamond/latin-500.css'
import './style.css'
import './experience.css'
import './discover.css'
import './customer.css'
import './explore.css'
import {LocaleProvider} from './locale'

export const metadata = { title: 'Union Tower — Dubai Marina', description: 'Explore Union Tower residences, rooms and rooftop amenities in Dubai Marina.' }

export default function Layout({children}: {children: React.ReactNode}) {
  return <html lang="en"><body><LocaleProvider>{children}</LocaleProvider></body></html>
}
