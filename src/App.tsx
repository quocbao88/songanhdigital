import {Header} from './components/Header';
import {About, Contact, Footer, Pricing, Services} from './components/Sections';
import {Stage} from './components/Stage';
import {useCopy} from './lib/i18n';

export default function App() {
  const {ui} = useCopy();
  return (
    <>
      <a href="#main" className="skip">
        {ui.skip}
      </a>
      <Header />
      <main id="main">
        <Stage />
        <Services />
        <Pricing />
        <About />
        <Contact />
      </main>
      <Footer />
    </>
  );
}
